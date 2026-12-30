"""Run with Python. Pass --cuda to exercise the same checks on cuFFT."""
import math
import sys
import tempfile
import unittest
from pathlib import Path
import numpy as np

from plasma import (Compute, Physics, Sheet, encode, frequencies, lowpass, measure,
                    resume, save_checkpoint, webp)

GPU = "--cuda" in sys.argv
if GPU:
    sys.argv.remove("--cuda")


class PlasmaChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.backend = Compute(GPU)

    def custom(self, omega, potential, tracer, physics):
        data = np.stack((omega, potential, tracer, np.zeros_like(tracer)))
        modes = np.fft.rfft2(data).astype(np.complex64)
        return Sheet(self.backend, data.shape[1], physics, state=modes)

    def scalar(self, sheet, index):
        return self.backend.host(self.backend.transform(sheet.state[index], inverse=True))

    def test_alfven_speed_phase_and_order(self):
        # psi=A=cos(k(x+B0 t))/k gives an exact travelling wave in ideal
        # MHD. The Lorentz sign and induction sign must both be right.
        x = np.broadcast_to(np.arange(96)*math.tau/96, (96,96))
        k = 11
        a = np.cos(k*x)/k
        physics = Physics(guide=.87, viscosity=0)
        errors = []
        for dt in (.012, .006):
            s = self.custom(k*k*a, a, x*0, physics)
            for _ in range(round(.48/dt)):
                s.step(dt)
            expected = np.cos(k*(x+physics.guide*s.t))
            error = np.max(np.abs(self.scalar(s,0)/k-expected))
            errors.append(error)
            np.testing.assert_allclose(k*self.scalar(s,1), expected, atol=.0006)
        self.assertLess(errors[1], 6e-5)
        self.assertGreater(errors[0]/errors[1], 5.6)

    def test_viscous_and_ohmic_work(self):
        # An aligned jet diffuses without nonlinear transport. With zero
        # cooling, all lost kinetic and magnetic energy appears as heat.
        y = np.broadcast_to(np.arange(96)[:,None]*math.tau/96, (96,96))
        k = 4
        a = np.sin(k*y)
        s = self.custom(.73*k*a, .42*a/k, a, Physics(cooling=0))
        start = s.diagnostics()["total"]
        for _ in range(26):
            s.step(.017)
        nu, eta, kappa = s.rates[:3]
        for index, scale, rate in [(0,.73*k,nu),(1,.42/k,eta),(2,1,kappa)]:
            exact = a*scale*math.exp(-k*k*float(rate)*s.t)
            np.testing.assert_allclose(self.scalar(s,index), exact, atol=3e-5)
        end = s.diagnostics()
        self.assertGreater(end["heat"], .01)
        self.assertAlmostEqual(start, end["total"], delta=4e-6)

    def test_ideal_nonlinear_invariants(self):
        s = Sheet(self.backend, 128, Physics(viscosity=0))
        kx, ky = frequencies(np, s.n)
        k2 = kx*kx+ky*ky
        omega, flux, q, _ = self.backend.host(s.state)
        fx, fy, da, dq, _ = self.backend.host(s.nonlinear(s.state))
        dw = -1j*(kx*fx+ky*fy)
        psi = omega/np.maximum(1, k2)
        # Conservation is a statement about the Galerkin vector field,
        # before the additional, timestep-dependent RK truncation error.
        def inner(x,y):
            w = np.where(kx==0,1.,2.)
            return np.sum((x.conj()*y).real*w)/s.n**4
        self.assertAlmostEqual(inner(psi,dw)+inner(k2*flux, da), 0, delta=3e-6)
        self.assertAlmostEqual(inner(q,dq), 0, delta=4e-6)

    def test_divergence_and_dealiasing(self):
        s = Sheet(self.backend, 96)
        for _ in range(12):
            s.step()
        u,v,b,c = self.backend.host(s.physical()[:4])
        kx,ky = frequencies(np, s.n)
        for x,y in [(u,v),(b,c)]:
            divergence = np.fft.irfft2(1j*(kx*np.fft.rfft2(x)+ky*np.fft.rfft2(y)))
            self.assertLess(np.std(divergence), 8e-6)
        clipped = 9*(kx*kx+ky*ky) >= s.n*s.n
        self.assertEqual(np.max(np.abs(self.backend.host(s.state)[:,clipped])), 0)

    def test_shear_cascade(self):
        # Run through several nonlinear turnovers of the finest resolved
        # eddies. A growing tail at the Galerkin edge signals a problem.
        s = Sheet(self.backend,128)
        start = s.diagnostics()
        last = start
        for stop in (.25,.5,.75,1.,1.25):
            while s.t < stop:
                s.step(stop-s.t)
            end = s.diagnostics()
            self.assertLess(end["total"], last["total"])
            self.assertLess(end["variance"], last["variance"])
            self.assertGreater(end["heat"], 0.)
            self.assertLess(end["tail"], .05)
            last = end
        self.assertGreater(end["magnetic"], start["magnetic"])

    def test_periodic_reduction(self):
        # The output should be independent of the choice of periodic cut.
        # A mode beyond output Nyquist must disappear instead of aliasing.
        y,x = np.arange(192)[:,None], np.arange(192)[None,:]
        a = np.cos((3*x-7*y)*math.tau/192)
        high = np.sin((40*x+8*y)*math.tau/192)
        fields = np.stack((a+high, np.roll(a, (21,-54), axis=(0,1)), high))
        reduced = lowpass(self.backend.xp.asarray(fields, dtype=np.float32), 64, self.backend)
        f,g,h = self.backend.host(reduced)
        self.assertGreater(f.max(), .95)
        np.testing.assert_allclose(g, np.roll(f, (7,-18), axis=(0,1)), atol=2e-6)
        self.assertLess(np.max(np.abs(h)), 1e-6)

    def test_checkpoint_refinement_and_export(self):
        s = Sheet(self.backend, 96)
        for _ in range(8):
            s.step()
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/"fields.npz"
            save_checkpoint(s, path)
            other = resume(self.backend, path)
        self.assertEqual(s.steps, other.steps)
        self.assertEqual(s.t, other.t)
        for _ in range(3):
            s.step()
            other.step()
        np.testing.assert_allclose(self.backend.host(s.state), self.backend.host(other.state),
                                   rtol=1e-6, atol=1e-5)
        s.refine(192)
        self.assertAlmostEqual(s.diagnostics()["total"], other.diagnostics()["total"], delta=1e-6)
        s.step()
        rgb = encode(measure(s,128))
        self.assertEqual(rgb.shape, (128,128,3))
        self.assertTrue(np.isfinite(rgb).all())
        for axis in (0,1):
            d = np.abs(np.roll(rgb, 1, axis=axis)-rgb)
            np.testing.assert_array_less(np.take(d,0,axis=axis).mean(axis=0),
                                         4*d.mean(axis=(0,1)))
        content, report = webp(rgb, 0)
        self.assertEqual(report["levels"],256)
        self.assertLess(max(report["rmse"]),.002)
        self.assertEqual(content[8:12],b"WEBP")
        compact, report = webp(rgb, len(content)-1)
        self.assertLess(len(compact), len(content))
        self.assertLess(report["levels"], 256)
        self.assertLess(max(report["rmse"]), .01)

    @unittest.skipUnless(GPU, "CUDA comparison requested separately")
    def test_cpu_gpu_agreement(self):
        cpu, gpu = Sheet(Compute(), 128), Sheet(self.backend, 128)
        for _ in range(18):
            cpu.step(.004)
            gpu.step(.004)
        np.testing.assert_allclose(measure(cpu,96),measure(gpu,96),rtol=.002,atol=.00008)


if __name__=="__main__":
    unittest.main()
