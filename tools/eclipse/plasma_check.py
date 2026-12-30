"""Independent convergence check for the plasma bake. Only NumPy does the
reference integration. Pass --cuda to compare the production CUDA solver.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from plasma import Compute, Physics, Sheet


def fft(x):
    return np.fft.fft2(x, norm="forward")


def inverse(x):
    return np.fft.ifft2(x, norm="forward").real


class Reference:
    """Pressure-projected primitive variables, full complex128 Fourier
    coefficients, 2x oversampling in each axis, explicit classical RK4.
    Uses neither production kernels nor the production initial field.
    """
    def __init__(self, n, p):
        m = 2*n
        k = np.fft.fftfreq(m, d=1/m)
        self.x, self.y = k[None, :], k[:, None]
        r = self.x**2+self.y**2
        self.keep = 9*r < n*n
        self.nu = p.viscosity / (n/3)**1.10
        self.eta = self.nu/p.magnetic_prandtl
        diffusivity = np.array([self.nu]*2+[self.eta]*2+[.67*self.nu, 1.33*self.nu])
        self.loss = r*(diffusivity[:, None, None]+10*self.nu*(9*r/n**2)**6)
        self.loss[5] += p.cooling
        self.inv_r = 1/np.maximum(r, 1.)

        rng = np.random.default_rng(4321)

        def modes(amplitude, vector=False):
            a = fft(rng.standard_normal((m,m)))*((r >= 9) & (r <= 81))
            norm = np.sqrt(np.sum(np.abs(a)**2*(r if vector else 1.)))
            return amplitude*a/norm

        psi, a = modes(.46, True), modes(.29, True)
        q, heat = modes(1.), modes(.013)
        heat[0,0] = .08
        self.fields = np.stack((1j*self.y*psi, -1j*self.x*psi, 1j*self.y*a, -1j*self.x*a, q, heat))
        self.fields[2,0,0] = p.guide
        self.start = inverse(np.stack((r*psi, a, q, heat)))[:, ::2, ::2]

    def rhs(self, fields):
        u, v, b, c = inverse(fields[:4])
        dx = inverse(1j*self.x*fields)
        dy = inverse(1j*self.y*fields)
        # Momentum and induction in advective form. Project the velocity
        # derivative below to remove the total pressure gradient.
        d = -u*dx-v*dy
        d[:2] += b*dx[2:4]+c*dy[2:4]
        d[2:4] += b*dx[:2]+c*dy[:2]
        strain = 2*(dx[0]**2+dy[1]**2)+(dy[0]+dx[1])**2
        d[5] += self.eta*(dx[3]-dy[2])**2 + self.nu*strain
        f = fft(d)
        gradient = (self.x*f[0]+self.y*f[1])*self.inv_r
        f[0] -= self.x*gradient
        f[1] -= self.y*gradient
        return (f-self.loss*fields)*self.keep

    def evolve(self, end, steps):
        h = end/steps
        f = self.fields.copy()
        for _ in range(steps):
            k1 = self.rhs(f)
            k2 = self.rhs(f+.5*h*k1)
            k3 = self.rhs(f+.5*h*k2)
            k4 = self.rhs(f+h*k3)
            f += (h/6)*(k1+2*k2+2*k3+k4)
        return inverse(f)[:, ::2, ::2]


def relative(a, b):
    return float(np.sqrt(np.sum((a-b)**2)/np.sum(b*b)))


def check(cuda):
    n, end = 48, .24
    physics = Physics(guide=.24)
    backend = Compute(cuda)
    oracle = Reference(n, physics)
    expected = oracle.evolve(end, 96)
    uncertainty = relative(expected, oracle.evolve(end, 48))
    modes = np.fft.rfft2(oracle.start).astype(np.complex64)

    def production(count=None):
        sheet = Sheet(backend, n, physics, state=modes.copy())
        initial = sheet.diagnostics()["total"]
        if count:
            dt = end/count
            for _ in range(count):
                if sheet.step(dt) != dt:
                    raise AssertionError("CFL clipped fixed step")
        else:
            while sheet.t < end:
                sheet.step(end-sheet.t)
        answer = np.empty_like(expected)
        answer[:4] = backend.host(sheet.physical()[:4])
        answer[2] += physics.guide
        answer[4:] = np.fft.irfft2(backend.host(sheet.state[2:]).astype(np.complex128))
        fields = {"velocity":slice(2), "magnetic":slice(2,4), "tracer":4, "heat":5}
        error = {k:relative(answer[i], expected[i]) for k,i in fields.items()}
        error["all"] = relative(answer, expected)
        return dict(steps=sheet.steps, relative_l2=error,
                    energy_fraction=sheet.diagnostics()["total"]/initial)

    samples = [production(s) for s in (7,14,28)]
    errors = [s["relative_l2"]["all"] for s in samples]
    order = [math.log2(a/b) for a,b in zip(errors,errors[1:])]
    adaptive = production()
    result = dict(backend=backend.xp.__name__, grid=n, reference_grid=2*n, time=end,
                  reference_step_halving=uncertainty, samples=samples, order=order, adaptive=adaptive)
    print(json.dumps(result, indent=2, allow_nan=False))
    if not uncertainty < errors[-1]/20 or not min(order) > 2.35:
        raise AssertionError("Convergence order or reference resolution failed")
    if not max(samples[-1]["relative_l2"].values()) < 1e-4:
        raise AssertionError("Fixed-step fields disagree with primitive-variable RK4")
    if not adaptive["relative_l2"]["all"] < .005 or not 0 < adaptive["energy_fraction"] < 1:
        raise AssertionError("Adaptive CFL run lost accuracy or gained energy")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cuda", action="store_true")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    results = check(args.cuda)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(results, indent=2, allow_nan=False)+"\n")
