"""Bake a doubly periodic MHD plasma to a linear RGB WebP for Penumbra.

The sheet models local turbulent structure, independent of the shader's
global relativistic rotation and light travel time. No source pixels.
CPU: NumPy, Pillow, C++14 and preferably SciPy. GPU: NumPy, Pillow, CuPy.
"""
from __future__ import annotations
import argparse
import ctypes
from dataclasses import asdict, dataclass
import hashlib
import io
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile
from time import monotonic

import numpy as np
from PIL import Image

F = np.float32
C = np.complex64
I = np.int32
SOURCE = Path(__file__).with_name("plasma.h")
REVISION = 1


@dataclass(frozen=True)
class Physics:
    seed: int = 21793
    guide: float = .093
    viscosity: float = .27
    magnetic_prandtl: float = 1.21
    cooling: float = 3.9

    def rates(self, n):
        # As finer scales become available, put the dissipative cutoff
        # farther into the cascade. Report the actual coefficients.
        nu = self.viscosity / (n/3)**1.10
        return nu, nu/self.magnetic_prandtl, .67*nu, 1.33*nu, self.cooling


class Compute:
    def __init__(self, cuda=False, threads=2):
        self.cuda = cuda
        self.threads = threads
        if cuda:
            import cupy as cp
            self.xp = cp
            self.fft = cp.fft
            module = cp.RawModule(code=SOURCE.read_text(), options=("--std=c++14",))
            self.kernels = {k: module.get_function(k) for k in ("expand", "products", "advance")}
        else:
            self.xp = np
            try:
                import scipy.fft
                self.fft = scipy.fft
            except ImportError:
                self.fft = np.fft
            os.environ["OMP_NUM_THREADS"] = str(threads)
            with tempfile.TemporaryDirectory() as tmp:
                lib = Path(tmp)/"plasma.so"
                subprocess.run([os.environ.get("CXX", "c++"), "-x", "c++", "-std=c++14",
                                "-O3", "-fno-math-errno", "-fopenmp", "-fPIC", "-shared",
                                str(SOURCE), "-o", str(lib)], check=True)
                self.lib = ctypes.CDLL(str(lib))
            types = dict(p=ctypes.c_void_p, i=ctypes.c_int, f=ctypes.c_float)
            self.kernels = {}
            for name, signature in (("expand", "ppi"), ("products", "pifffi"),
                                    ("advance", "ppppiiffffff")):
                func = getattr(self.lib, name)
                func.argtypes = [types[c] for c in signature]
                func.restype = None
                self.kernels[name] = func

    def call(self, kernel, count, *args):
        if self.cuda:
            self.kernels[kernel](((count+255)//256,), (256,), args)
        else:
            self.kernels[kernel](*(a.ctypes.data if isinstance(a, np.ndarray) else a for a in args))

    def transform(self, a, inverse=False):
        fn = self.fft.irfft2 if inverse else self.fft.rfft2
        if self.cuda:
            return fn(a)
        # SciPy pocketfft keeps single precision even with older NumPy.
        options = {} if self.fft is np.fft else dict(workers=self.threads)
        return fn(a, **options).astype(F if inverse else C, copy=False)

    def host(self, a):
        return self.xp.asnumpy(a) if self.cuda else a

    def sync(self):
        if self.cuda:
            self.xp.cuda.get_current_stream().synchronize()


def frequencies(xp, n):
    x = xp.arange(n//2+1, dtype=F)[None, :]
    y = xp.arange(n, dtype=F)[:, None]
    return x, xp.where(y >= n//2, y-n, y)


def transfer(modes, n, xp):
    # Copy positive and negative rows separately. Strict truncation leaves
    # both Nyquist lines empty. Account for the FFT's backward normalization.
    m = modes.shape[-2]
    out = xp.zeros((*modes.shape[:-2], n, n//2+1), dtype=C)
    a = min(n, m)//2
    out[..., :a, :a] = modes[..., :a, :a]
    out[..., 1-a:, :a] = modes[..., 1-a:, :a]
    out *= F((n/m)**2)
    return out


def initial(n, params):
    """Shared low modes. The instability grows from resolved velocity
    perturbations and magnetic islands, with no per-step random forcing."""
    m = 256
    random = np.random.default_rng(params.seed)
    kx, ky = frequencies(np, m)
    k2 = kx*kx+ky*ky
    y = np.arange(m, dtype=F)[:, None]*F(math.tau/m)
    fft = lambda a: np.fft.rfft2(a).astype(C)
    field = lambda a: np.fft.irfft2(a).astype(F)

    def rms(a):
        return np.sqrt(np.mean(a*a))

    def roll(peak, strength, scalar=False):
        # Band-limited Gaussian field. For the stream and flux potentials,
        # the normalization fixes the vector field's RMS amplitude.
        q = k2/(peak*peak)
        v = fft(random.standard_normal((m, m), dtype=F)) * (q*np.exp(-q))
        scale = rms(field(v if scalar else v*np.sqrt(k2)))
        return v*F(strength/scale)

    # Irregular pairs of counter-flowing jets. Their periodic shear layers
    # are Kelvin-Helmholtz unstable. A weaker set of reversing current
    # sheets and a mean guide thread the layers in the azimuthal direction.
    phase = 4*y+.42*np.sin(2*y-.59)
    jet = np.tanh((np.sin(phase)+.237*np.sin(9*y+.64)+.119*np.sin(13*y-.9))/.143)
    ux = .688*jet+.093*np.sin(7*y+1.9)+.056*np.cos(11*y-.48)
    bx = .123*np.tanh((np.sin(6*y+1.57)+.47*np.sin(3*y+.17))/.316)
    rows = lambda a: fft(np.broadcast_to(a, (m, m)))
    psi = roll(3.63,.154)+roll(9.56,.212)+roll(19.7,.089)+roll(37,.023)
    psi -= 1j*ky*rows(ux)/np.maximum(1,k2)
    flux = roll(4.11,.071)+roll(12.2,.057)+roll(32.5,.019)
    flux -= 1j*ky*rows(bx)/np.maximum(1,k2)
    loading = rows(.324*jet+.945*(1-jet*jet)+.241*np.cos(5*y+.8))
    loading += roll(3.8,.45,True)+roll(10.1,.43,True)+roll(26,.217,True)+roll(51,.113,True)
    loading[0, 0] = 0
    loading /= rms(field(loading))
    start = np.stack([k2*psi, flux, loading, np.zeros_like(flux)])
    start *= (9*k2 < min(n, m)**2)
    start[:, 0, 0] = 0
    return transfer(start, n, np)


class Sheet:
    """Four prognostic fields on [0,2 pi)^2, in Alfven speed units."""
    def __init__(self, backend, n, params=Physics(), cfl=1.06, state=None, t=0., steps=0):
        self.backend = backend
        self.params = params
        self.cfl = cfl
        self.t = float(t)
        self.steps = int(steps)
        if state is None:
            seed = backend.xp.asarray(initial(min(256, n), params))
            state = seed if n <= 256 else transfer(seed, n, backend.xp)
        self.state = backend.xp.ascontiguousarray(backend.xp.asarray(state, dtype=C))
        self.allocate(n)
        self.peak = 0.

    def allocate(self, n):
        xp = self.backend.xp
        if n < 48 or n > 8192 or n % 2 or self.state.shape != (4, n, n//2+1):
            raise ValueError("Expected an even 48–8192 grid and four real-FFT fields")
        self.n = n
        self.count = n*(n//2+1)
        self.stage = xp.empty_like(self.state)
        self.total = xp.empty_like(self.state)
        self.modes = xp.empty((12, n, n//2+1), dtype=C)
        self.rates = tuple(map(F, self.params.rates(n)))

    def refine(self, n):
        if n <= self.n:
            raise ValueError("Refinement must increase the grid")
        del self.modes, self.total, self.stage
        self.state = transfer(self.state, n, self.backend.xp)
        if self.backend.cuda:
            self.backend.xp.fft.config.get_plan_cache().clear()
            self.backend.xp.get_default_memory_pool().free_all_blocks()
        self.allocate(n)

    def physical(self, source=None):
        self.backend.call("expand", self.count, self.state if source is None else source,
                          self.modes, I(self.n))
        return self.backend.transform(self.modes, inverse=True)

    def nonlinear(self, source, measure=False):
        values = self.physical(source)
        nu, eta = self.rates[:2]
        self.backend.call("products", self.n**2, values, I(self.n**2),
                          F(self.params.guide), nu, eta, I(measure))
        if measure:
            squared = float(values[5].max())
            if not math.isfinite(squared) or squared > 1e5:
                raise FloatingPointError(f"Unstable characteristic speed squared {squared} at t={self.t}")
            self.peak = math.sqrt(max(1e-8, squared))
        return self.backend.transform(values[:5])

    def step(self, limit=math.inf):
        for stage in range(3):
            rhs = self.nonlinear(self.state if stage == 0 else self.stage, stage == 0)
            if stage == 0:
                # The explicit RK3 imaginary-axis limit is sqrt(3). The
                # actual fastest Elsasser characteristic sets every step.
                dt = min(limit, 3*self.cfl/(self.n*self.peak))
            self.backend.call("advance", self.count, self.state, self.stage, self.total, rhs,
                              I(self.n), I(stage), F(dt), *self.rates)
            del rhs
        self.steps += 1
        self.t += dt
        return dt

    def diagnostics(self):
        xp = self.backend.xp
        s = self.state
        kx, ky = frequencies(xp, self.n)
        k2 = kx*kx+ky*ky
        # Parseval integral for real R2C packing. No Nyquist mode survives.
        weight = xp.where(kx == 0, F(1.), F(2.))*F(self.n**-4)
        def energy(v):
            return (weight*(v.real*v.real+v.imag*v.imag)).sum(dtype=xp.float64)
        kinetic = .5*energy(s[0]/xp.sqrt(xp.maximum(F(1), k2)))
        magnetic = .5*energy(s[1]*xp.sqrt(k2))
        enstrophy = energy(s[0])
        current = energy(k2*s[1])
        tip = (k2 > (.8*self.n/3)**2)
        edge = (energy(s[0]*tip)+energy(s[1]*k2*tip))/(enstrophy+current+1e-20)
        heat = s[3,0,0].real*F(self.n**-2)
        total = kinetic+magnetic+heat
        values = dict(kinetic=kinetic, magnetic=magnetic, heat=heat, total=total,
                      variance=energy(s[2]), tail=edge, vorticity2=enstrophy, current2=current)
        result = {key:float(v) for key,v in values.items()}
        if not all(map(math.isfinite, result.values())):
            raise FloatingPointError("Nonfinite state")
        return result


def lowpass(values, size, backend):
    """Band-limit a periodic field before reducing it. A smooth Fourier
    skirt avoids the ringing a hard crop would leave around current sheets."""
    n = values.shape[-1]
    xp = backend.xp
    if size > n or size % 2:
        raise ValueError("Use an even output no larger than the simulation grid")
    spectrum = backend.transform(values)
    if n != size:
        spectrum = transfer(spectrum, size, xp)
    x, y = frequencies(xp, size)
    r = (x*x+y*y)*F((2/size)**2)
    blend = xp.clip((r-F(.32))*F(1/.68), 0, 1)
    spectrum *= (1-blend*blend*(3-2*blend))*xp.exp(-.39*r)
    return backend.transform(spectrum, inverse=True)


def measure(sheet, size):
    """Area-resolve physical fields before mapping to display precision.
    rho is a positive, passive loading field in the incompressible sheet."""
    backend, state = sheet.backend, sheet.state
    xp = backend.xp
    fields = sheet.physical()
    nu, eta = sheet.rates[:2]
    magnetic = (fields[2]+F(sheet.params.guide))**2+fields[3]**2
    power = eta*fields[5]**2+nu*(fields[10]**2+fields[11]**2)
    del fields
    loading, heat = backend.transform(state[2:4], inverse=True)
    rho = xp.exp(xp.clip(F(.804)*loading, -6., 6.))
    # A finite exposure contains the cooling reservoir and a smaller
    # contribution from thin reconnection sites active at this instant.
    emission = F(sheet.params.cooling)*heat+F(.244)*power
    data = xp.stack((rho, emission, magnetic))
    del magnetic, emission, power, rho, heat, loading
    image = lowpass(data, size, backend)
    return np.maximum(0., backend.host(image))


def encode(data):
    rho, power, magnetic = data
    def unit(q):
        return q/max(1e-20, float(q.mean(dtype=np.float64)))
    red = 1-np.exp(-.642*unit(rho))
    green = 1-np.exp(-.884*np.sqrt(unit(power)))
    blue = 1-np.exp(-.991*unit(magnetic)**.655)
    return np.stack((red, green, blue), -1)


def diagnostic(rgb):
    # An independent look at gas loading, local emission and hot magnetic
    # strands. The shader performs its own transport and spectral mapping.
    rho, hot, flux = np.moveaxis(rgb, -1, 0)
    output = np.stack((.935*rho+.29*hot, .461*rho+.42*hot, .152*rho+.229*hot+.331*flux), -1)
    glow = (rho*hot)**2
    output += glow[...,None]*np.array([1.13,1.03,1.49], dtype=F)
    return np.uint8(np.clip(output, 0, 1)*255+.5)


def save_checkpoint(sheet, path):
    # Cropping known zeros makes even a 6144 restart roughly 256 MiB.
    # Write a complete replacement before rotating the previous file out.
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    k = (sheet.n-1)//3
    modes = sheet.state[..., :k+1]
    packed = sheet.backend.xp.concatenate((modes[:, :k+1, :], modes[:, -k:, :]), axis=1)
    meta = dict(revision=REVISION, n=sheet.n, t=sheet.t, steps=sheet.steps,
                cfl=sheet.cfl, physics=asdict(sheet.params))
    tmp = path.with_suffix(path.suffix+".tmp")
    with tmp.open("wb") as f:
        np.savez(f, metadata=json.dumps(meta), modes=sheet.backend.host(packed))
    os.replace(tmp, path)


def resume(backend, path, cfl=None):
    with np.load(path, allow_pickle=False) as stored:
        meta = json.loads(str(stored["metadata"]))
        if meta["revision"] != REVISION:
            raise ValueError("Incompatible plasma checkpoint version")
        n = meta["n"]
        k = (n-1)//3
        data = stored["modes"]
        if data.shape != (4, 2*k+1, k+1) or not np.isfinite(data).all():
            raise ValueError("Invalid plasma modes")
        modes = backend.xp.asarray(data)
        state = backend.xp.zeros((4, n, n//2+1), dtype=C)
        state[:, :k+1, :k+1] = modes[:, :k+1]
        state[:, -k:, :k+1] = modes[:, k+1:]
    return Sheet(backend, n, Physics(**meta["physics"]), meta["cfl"] if cfl is None else cfl,
                 state=state, t=meta["t"], steps=meta["steps"])


def webp(rgb, max_bytes):
    """Keep exact, independent RGB planes. Lossy WebP's 4:2:0 conversion
    would fold magnetic substructure into the gas and temperature fields.
    Use an explicit scalar quantizer only when needed to fit the budget."""
    for levels in (256, 112, 80, 64, 52, 44, 36, 30, 24, 20, 16):
        raw = np.uint8(np.rint(np.rint(rgb*(levels-1))*(255/(levels-1))))
        output = io.BytesIO()
        Image.fromarray(raw).save(output, format="WEBP", method=4, lossless=True, exact=True)
        content = output.getvalue()
        if not max_bytes or len(content) <= max_bytes:
            break
    else:
        raise ValueError("Requested WebP budget would require fewer than 16 levels")
    decoded = np.asarray(Image.open(io.BytesIO(content)))
    if not np.array_equal(raw, decoded):
        raise ValueError("Data texture changed in RGB WebP round trip")
    sample = decoded.astype(F)/255
    report = dict(size=sample.shape[0], levels=levels, bytes=len(content),
                  sha256=hashlib.sha256(content).hexdigest(),
                  mean=sample.mean(axis=(0,1), dtype=np.float64).round(5).tolist(),
                  sd=sample.std(axis=(0,1), dtype=np.float64).round(5).tolist(),
                  rmse=np.sqrt(((rgb-sample)**2).mean(axis=(0,1))).round(6).tolist())
    return content, report


def schedule(args, first=0):
    levels = []
    if args.warmup:
        for pair in args.warmup.split(","):
            n, when = pair.split(":")
            levels.append((int(n), float(when)))
    levels.append((args.grid, args.until))
    prev_n, prev_time = 0, -1.
    for n, when in levels:
        if (n <= prev_n or n%2 or n < 48 or n > 8192 or not math.isfinite(when)
                or not prev_time < when or when < 0):
            raise ValueError("Warm-up and final grids and times must increase, even grids 48–8192")
        prev_n, prev_time = n, when
    return [(n, t) for n, t in levels if n >= first]


def log(**values):
    print(json.dumps(values, sort_keys=True, allow_nan=False), flush=True)


def run(args):
    start = monotonic()
    plan = schedule(args)
    if args.threads < 1 or (args.steps is not None and args.steps < 1):
        raise ValueError("Use positive --threads and --steps")
    if args.size is not None and (args.size <= 0 or args.size%2 or args.size > args.grid):
        raise ValueError("Use a positive even export size up to --grid")
    if args.max_bytes < 0 or args.progress < 0 or args.save_every < 0:
        raise ValueError("Use non-negative byte and interval limits")
    if args.cfl is not None and not 0 < args.cfl <= 1.4:
        raise ValueError("Use CFL in (0,1.4]")
    if not math.isfinite(args.guide) or not 0 <= args.viscosity < math.inf:
        raise ValueError("Use a finite guide and finite non-negative viscosity")
    backend = Compute(args.cuda, args.threads)
    if args.resume:
        sheet = resume(backend, args.resume, args.cfl)
        plan = schedule(args, sheet.n)
        if not plan or sheet.t > args.until:
            raise ValueError("A checkpoint may only advance to an equal or finer grid and later time")
    else:
        sheet = Sheet(backend, plan[0][0],
                      Physics(args.seed, args.guide, args.viscosity), args.cfl or 1.06)
    initial = dict(grid=sheet.n, time=sheet.t, steps=sheet.steps, integrals=sheet.diagnostics())
    log(event="start", backend=backend.xp.__name__, physics=asdict(sheet.params),
        stage_targets=plan, initial=initial, cfl=sheet.cfl)
    deadline = sheet.steps+args.steps if args.steps else math.inf
    marks = []
    last_checkpoint = monotonic()
    for n, goal in plan:
        if sheet.steps >= deadline:
            break
        if goal < sheet.t:
            continue
        if n > sheet.n:
            sheet.refine(n)
        backend.sync()
        stamp = then = monotonic()
        steps = sheet.steps
        t0 = sheet.t
        maximum = 0.
        while sheet.t < goal and sheet.steps < deadline:
            dt = sheet.step(goal-sheet.t)
            maximum = max(maximum, sheet.peak)
            now = monotonic()
            if now-then > args.progress and args.progress > 0:
                rate = (now-stamp)/max(1e-20, sheet.t-t0)
                log(event="progress", grid=n, steps=sheet.steps, time=round(sheet.t,6),
                    dt=dt, peak=round(sheet.peak,5), stage_eta=round((goal-sheet.t)*rate,1),
                    step_ms=round((now-stamp)*1000/(sheet.steps-steps),3))
                then = now
            if args.checkpoint and args.save_every and now-last_checkpoint > args.save_every:
                save_checkpoint(sheet, args.checkpoint)
                last_checkpoint = monotonic()
                log(event="checkpoint", path=str(args.checkpoint), time=sheet.t)
        backend.sync()
        mark = dict(grid=n, steps=sheet.steps-steps, time=sheet.t, max_speed=maximum,
                    seconds=round(monotonic()-stamp,3), rates=list(map(float, sheet.rates)),
                    integrals=sheet.diagnostics())
        marks.append(mark)
        log(event="stage", **mark)
        if args.checkpoint:
            save_checkpoint(sheet, args.checkpoint)
            last_checkpoint = monotonic()
    report = dict(backend=backend.xp.__name__, resolution=sheet.n, steps=sheet.steps, initial=initial,
                  time=sheet.t, physics=asdict(sheet.params), cfl=sheet.cfl, stages=marks,
                  source_hash=hashlib.sha256(SOURCE.read_bytes()+Path(__file__).read_bytes()).hexdigest())
    if args.out or args.preview:
        size = args.size or min(2048, sheet.n)
        rgb = encode(measure(sheet, size))
        if args.out:
            content, report["texture"] = webp(rgb, args.max_bytes)
            args.out.parent.mkdir(parents=True, exist_ok=True)
            args.out.write_bytes(content)
        if args.preview:
            args.preview.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(diagnostic(rgb)).save(args.preview)
    if backend.cuda:
        _, capacity = backend.xp.cuda.runtime.memGetInfo()
        report["cuda_reserved_mib"] = round(backend.xp.get_default_memory_pool().total_bytes()/2**20,2)
        report["device_mib"] = round(capacity/2**20,2)
    report["seconds"] = round(monotonic()-start,3)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, allow_nan=False, indent=2)+"\n")
    log(event="done", **report)
    return report


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cuda", action="store_true", help="Use CuPy, cuFFT and NVRTC")
    p.add_argument("--threads", type=int, default=2, help="CPU pocketfft/OpenMP threads")
    p.add_argument("--grid", type=int, default=384, help="Final simulation grid width")
    p.add_argument("--size", type=int, help="Export width, default min(grid,2048)")
    p.add_argument("--warmup", help="Optional Fourier refinements, e.g. 1024:0.3,2048:0.55")
    p.add_argument("--until", type=float, default=1.1, help="Absolute eddy time")
    p.add_argument("--steps", type=int, help="Cap additional steps for timing or staged runs")
    p.add_argument("--seed", type=int, default=Physics.seed)
    p.add_argument("--guide", type=float, default=Physics.guide)
    p.add_argument("--viscosity", type=float, default=Physics.viscosity)
    p.add_argument("--cfl", type=float, help="RK3 wave CFL, default 1.06")
    p.add_argument("--progress", type=float, default=15, help="Seconds between step reports")
    p.add_argument("--checkpoint", type=Path, help="Portable solver state, saved at each stage")
    p.add_argument("--save-every", type=float, default=90., help="Checkpoint period in wall seconds")
    p.add_argument("--resume", type=Path, help="Resume checkpoint including physics")
    p.add_argument("--out", type=Path, help="Linear RGB data texture, lossless WebP")
    p.add_argument("--max-bytes", type=int, default=3750000, help="Set 0 for full 8-bit precision")
    p.add_argument("--preview", type=Path, help="Optional diagnostic rendering of raw fields")
    p.add_argument("--report", type=Path, help="Save machine-readable provenance and field statistics")
    return p


if __name__ == "__main__":
    run(parser().parse_args())
