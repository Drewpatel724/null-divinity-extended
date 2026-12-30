"""Periodic free-surface photon transport for The Ocean Above.

One lossless gray WebP packs a 3D volume for WebGL2. NumPy and Pillow are
required. The CPU path uses a C++14 compiler and the GPU path uses CuPy.
See swell.md for convergence checks, data layout and production commands.
"""
from __future__ import annotations

import argparse
import ctypes
from dataclasses import asdict, dataclass
import hashlib
from io import BytesIO
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile
import time

import numpy as np
from PIL import Image

SOURCE = Path(__file__).with_suffix(".h")
WIDTH, TILES, PERIOD = 256, 8, 12.
F, C, I, U = np.float32, np.complex64, np.int32, np.uint32


@dataclass(frozen=True)
class Sea:
    seed: int = 181693
    length: float = 64.
    depth: float = 8.30
    gravity: float = 8.24
    slope: float = .139
    cutoff: float = 2.64
    opacity: float = .022
    refractive_index: float = 1.333
    disc: float = .00465
    jitter: float = 1.
    sun: tuple[float, float, float] = (-.56753, .53233, -.62812)

    def illumination(self):
        sx, sy, sz = self.sun / np.linalg.norm(self.sun)
        eta = 1/self.refractive_index
        ct = math.sqrt(1-eta**2*(1-sy*sy))
        rs = (eta*sy-ct)/(eta*sy+ct)
        rp = (sy-eta*ct)/(sy+eta*ct)
        base = sy*(1-.5*(rs*rs+rp*rp))*math.exp(-self.opacity*self.depth/ct)
        return (self.length, self.depth, eta, self.opacity, math.sin(.5*self.disc)**2,
                self.jitter, sx, sy, sz, base)


class Compute:
    def __init__(self, cuda=False, chunk=1 << 22):
        self.cuda = cuda
        self.chunk = chunk
        if cuda:
            import cupy as xp
            self.kernel = xp.RawModule(code=SOURCE.read_text(), options=("--std=c++14",)).get_function("illuminate")
        else:
            xp = np
            # The CPU proof runs one worker. Use the exact same photon
            # routine as CUDA and compile it in a disposable directory.
            with tempfile.TemporaryDirectory() as tmp:
                out = Path(tmp)/"swell.so"
                subprocess.run([os.getenv("CXX", "g++"), "-std=c++14", "-O3", "-fPIC",
                                "-shared", "-x", "c++", str(SOURCE), "-o", str(out)], check=True)
                self.kernel = ctypes.CDLL(str(out)).illuminate
                self.kernel.restype = None
                self.kernel.argtypes = ([ctypes.c_void_p]*2 + [ctypes.c_int]*3 + [ctypes.c_float]*6 +
                                        [ctypes.c_uint] + [ctypes.c_float]*4 + [ctypes.c_int]*2)
        self.xp = xp

    def host(self, arr):
        return self.xp.asnumpy(arr) if self.cuda else np.asarray(arr)

    def trace(self, field, sea, side, seed):
        xp = self.xp
        n = field.shape[1]
        assert field.flags.c_contiguous and field.shape == (3,n,n) and field.dtype == F
        out = xp.zeros((WIDTH, WIDTH), F)
        geo = tuple(F(v) for v in sea.illumination())
        args = (I(n), I(WIDTH), I(side), *geo[:6], U(seed & 0xffffffff), *geo[6:])
        if self.cuda:
            for start in range(0, side*side, self.chunk):
                count = min(self.chunk, side*side-start)
                self.kernel(((count+255)//256,), (256,), (field, out, *args, I(start), I(count)))
        else:
            self.kernel(field.ctypes.data, out.ctypes.data, *args, 0, side*side)
        return out * F((WIDTH/side)**2)


def spectrum(sea):
    # Independent travelling modes on a square periodic patch. Draw one
    # realization at a fixed spectral bandwidth for all resolution levels.
    m = 256
    k = (math.tau/sea.length)*np.fft.fftfreq(m, d=1/m)
    x, z = np.meshgrid(k,k)
    wave = np.hypot(x,z)
    wave[0,0] = 1.
    kh = wave*sea.depth
    q = np.tanh(kh)
    omega = np.sqrt(sea.gravity*wave*q)
    group = sea.gravity*(q+kh*(1-q*q))/(2*omega)
    # Transform S(ω) dω dθ to density in the Cartesian k-plane.
    def train(seconds, bearing, spread, gamma):
        peak = math.tau/seconds
        sigma = np.where(omega<=peak, .07, .09)
        enhancement = np.exp(-.5*((omega-peak)/(sigma*peak))**2)
        s = (sea.gravity**2/omega**5)*np.exp(-1.25*(peak/omega)**4)*gamma**enhancement
        heading = (x*math.cos(bearing)+z*math.sin(bearing))/wave
        energy = s*(group/wave)*np.maximum(0.,heading)**spread
        energy[0,0] = 0.
        energy[m//2,:] = energy[:,m//2] = 0.
        return energy/energy.sum()
    spec = .74*train(3.25, -.42, 8., 3.3) + .26*train(2.61, -2.26, 5., 2.2)
    spec *= np.exp(-(wave/sea.cutoff)**6)
    rng = np.random.default_rng(sea.seed)
    amplitudes = (rng.normal(size=spec.shape)+1j*rng.normal(size=spec.shape))*np.sqrt(spec)
    # For a full period and area average the independent travelling
    # modes contribute k² |A_k|²/2 to the mean squared surface slope.
    amplitudes *= sea.slope/math.sqrt(.5*np.sum(wave**2*abs(amplitudes)**2))
    harmonic = np.maximum(1.,np.rint(omega*PERIOD/math.tau))
    harmonic[0,0] = 0.
    return amplitudes, harmonic, x, z, omega


class Surface:
    def __init__(self, device, sea, grid):
        self.xp = xp = device.xp
        amp, harmonic, x, z, _ = spectrum(sea)
        q = amp.shape[0]//2
        self.half = q
        mirror = (-np.arange(2*q)) % (2*q)
        conjugate = amp[mirror][:,mirror].conj()
        def upload(a, dtype):
            return xp.asarray(a[:,:q], dtype=dtype, order="C")
        self.positive = upload(.5*amp*grid**2, C)
        self.negative = upload(.5*conjugate*grid**2, C)
        self.frequency = upload(harmonic, F)
        self.gradients = xp.stack([xp.ones_like(self.positive),upload(1j*x, C),upload(1j*z, C)])
        self.grid = xp.zeros((3,grid,grid//2+1), C)

    def at(self, seconds):
        xp = self.xp
        phase = xp.exp(self.frequency*C(-1j*math.tau*((seconds/PERIOD)%1.)))
        freq = self.gradients*(self.positive*phase + self.negative*phase.conj())
        q = self.half
        self.grid[:,:q,:q] = freq[:,:q,:]
        self.grid[:,-q:,:q] = freq[:,-q:,:]
        # Real inverse transforms of height, ∂h/∂x and ∂h/∂z.
        return xp.ascontiguousarray(xp.fft.irfft2(self.grid), dtype=F)


def frame(device, surface, sea, number, frames, side, shutter):
    xp = device.xp
    flux = xp.zeros((WIDTH,WIDTH), F)
    for j in range(shutter):
        instant = (number + (j+.5)/shutter - .5)*PERIOD/frames
        field = surface.at(instant)
        # Use common subcell/disc strata from frame to frame. This avoids
        # injecting uncorrelated animation into an otherwise smooth loop.
        flux += device.trace(field, sea, side, sea.seed+0x9e3779b9*j)
    return device.host(flux)/F(shutter)

def image_bytes(pixels):
    strips = pixels.reshape(-1,TILES,WIDTH,WIDTH).transpose(0,2,1,3)
    atlas = strips.reshape(-1,TILES*WIDTH)
    stream = BytesIO()
    Image.fromarray(atlas).save(stream,"WEBP",lossless=True,method=3,quality=85)
    data = stream.getvalue()
    # Colour conversion, channel coalescing or a lossy encoder must
    # never silently change the field consumed by the runtime.
    with Image.open(BytesIO(data)) as im:
        rgb = np.asarray(im.convert("RGB"))
    assert all(np.array_equal(rgb[...,i],atlas) for i in range(3))
    return data


def encode(signal, budget):
    assert np.isfinite(signal).all() and np.min(signal)>=0
    energy = signal.mean((1,2),dtype=float)
    assert np.max(abs(energy-1.))<.04, "photon throughput outside range"
    # Irradiance is filtered before the square root. Add a cyclic
    # three-tap shutter to the temporally stratified physical exposures.
    filtered = .62*signal+.19*(np.roll(signal,1,0)+np.roll(signal,-1,0))
    root = np.sqrt(np.minimum(filtered/9.,1.))
    for step in (4,5,6,7,8,9,10,12):
        pixels = np.minimum(255,step*np.rint(root*F(255/step))).astype(np.uint8)
        data = image_bytes(pixels)
        if len(data)<=budget:
            break
    else:
        raise ValueError("Swell cannot fit the byte budget")
    decoded = pixels.astype(F)/255
    received = 9*decoded**2
    mse = np.mean((received-np.minimum(filtered,9))**2)
    # Compare the wrap cell to the same one-step change everywhere else.
    # The first frame is never duplicated at the end.
    def rms(axis):
        return np.sqrt(np.mean((decoded-np.roll(decoded,1,axis))**2,
                               axis=tuple(j for j in range(3) if j!=axis)))
    seams = [float(rms(k)[0]/np.mean(rms(k))) for k in range(3)]
    assert .65<seams[0]<1.35 and all(.4<ratio<1.6 for ratio in seams)
    assert .97<received.mean()<1.02
    stats = dict(energy=[float(np.min(energy)),float(np.max(energy))],
                 decoded_energy=float(received.mean()),clip_fraction=float(np.mean(filtered>9)),
                 quantization_step=step,irradiance_rms_quantization_error=float(np.sqrt(mse)),
                 decoded_temporal_rms=float(np.mean(rms(0))),seam_ratios_time_z_x=seams,
                 frames=len(signal),shape=[TILES*WIDTH,WIDTH*(len(signal)//TILES)],
                 bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
    return data,stats


def store(path, completed, setup):
    with path.with_name(path.name+".tmp").open("wb") as f:
        np.savez(f, setup=np.asarray(json.dumps(setup)), frames=completed)
    path.with_name(path.name+".tmp").replace(path)


def read(path):
    with np.load(path,allow_pickle=False) as f:
        setup = json.loads(str(f["setup"]))
        frames = f["frames"]
    assert frames.shape[1:]==(WIDTH,WIDTH) and len(frames)<=setup["frames"]
    return setup,frames


def bake(args):
    t0 = time.monotonic()
    sea = Sea()
    side = args.grid*args.subdiv
    setup = dict(model=asdict(sea),frames=args.frames,period=PERIOD,
                 grid=args.grid,subdiv=args.subdiv,shutter=args.shutter,
                 photons_per_frame=side*side*args.shutter,
                 backend="cuda" if args.cuda else "cpu",
                 source=hashlib.sha256(SOURCE.read_bytes()+Path(__file__).read_bytes()).hexdigest())
    if args.pack_only:
        setup,raw = read(args.checkpoint)
        assert len(raw)==setup["frames"]
    else:
        dev = Compute(args.cuda,args.chunk)
        surface = Surface(dev,sea,args.grid)
        raw = np.empty((args.frames,WIDTH,WIDTH),F)
        begin = 0
        if args.resume:
            old,saved = read(args.checkpoint)
            if old!=json.loads(json.dumps(setup)):
                raise ValueError("checkpoint configuration differs")
            begin = len(saved)
            raw[:begin] = saved
        stop = min(args.frames,args.stop_after or args.frames)
        for i in range(begin,stop):
            raw[i] = frame(dev,surface,sea,i,args.frames,side,args.shutter)
            if i==begin or (i+1)%args.progress==0 or i+1==stop:
                elapsed = time.monotonic()-t0
                completed = i+1-begin
                rate = completed*setup["photons_per_frame"]/elapsed
                print(f"{i+1:3}/{args.frames} frames   {rate/1e6:.2f} M photons/s   "
                      f"{elapsed:.2f} s   mean {raw[i].mean():.6f}", flush=True)
                if args.checkpoint:
                    store(args.checkpoint,raw[:i+1],setup)
        if stop<args.frames:
            print("Partial run complete. Resume the same configuration to finish the atlas.")
            return
    setup["total_photons"] = len(raw)*setup["photons_per_frame"]
    if args.compare:
        metadata,other = read(args.compare)
        assert metadata["model"]==json.loads(json.dumps(setup["model"]))
        assert metadata["frames"]==setup["frames"] and metadata["period"]==PERIOD
        assert 0<len(other)<=len(raw)
        reference = raw[:len(other)]
        diff = np.abs(other-reference)
        setup["comparison"] = dict(frames=len(other),reference_photons=metadata["photons_per_frame"],
                          relative_rms=float(np.linalg.norm(diff)/np.linalg.norm(reference)),
                          absolute_p50_p95_p99_max=np.percentile(diff,[50,95,99,100]).tolist())
    data,report = encode(raw,args.max_bytes)
    report.update(setup)
    report.update(seconds=time.monotonic()-t0)
    text = json.dumps(report,indent=2)
    args.out.write_bytes(data)
    if args.report:
        args.report.write_text(text+"\n")
    print(text)

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cuda",action="store_true")
    p.add_argument("--grid",type=int,default=512,help="surface FFT side")
    p.add_argument("--subdiv",type=int,default=1,help="photon strata per side of a surface cell")
    p.add_argument("--shutter",type=int,default=4,help="wave evaluations per output frame")
    p.add_argument("--frames",type=int,default=128)
    p.add_argument("--chunk",type=int,default=1<<22,help="maximum photons per CUDA launch")
    p.add_argument("--progress",type=int,default=8)
    p.add_argument("--out",type=Path,default=Path("swell.webp"))
    p.add_argument("--max-bytes",type=int,default=3950000)
    p.add_argument("--checkpoint",type=Path,help="store completed linear frames for resumption")
    p.add_argument("--resume",action="store_true")
    p.add_argument("--stop-after",type=int,help="stop after this many total frames for a timing probe")
    p.add_argument("--pack-only",action="store_true",help="encode a complete saved run")
    p.add_argument("--compare",type=Path,help="compare overlapping frames of a second checkpoint")
    p.add_argument("--report",type=Path)
    a = p.parse_args()
    if not (256<=a.grid<=8192 and a.grid%2==0 and a.subdiv>=1 and a.grid*a.subdiv<=32768):
        p.error("expect an even grid ≥ 256 and at most 32768 launch strata along each axis")
    if not (32<=a.frames<=256 and a.frames%TILES==0 and 1<=a.shutter<=128):
        p.error("use 32 to 256 frames in multiples of eight, and 1 to 128 shutter samples")
    if not (a.progress>=1 and 0<a.chunk<=1<<30):
        p.error("invalid progress interval or chunk")
    if (a.pack_only or a.resume or a.stop_after is not None) and not a.checkpoint:
        p.error("pass --checkpoint for a partial run, resumption or encoding")
    if a.stop_after is not None and not 1<=a.stop_after<=a.frames:
        p.error("stop-after outside frame range")
    if a.pack_only and (a.resume or a.stop_after):
        p.error("cannot combine pack-only with resuming or timing")
    bake(a)


if __name__ == "__main__":
    main()
