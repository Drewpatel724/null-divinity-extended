"""Small, deterministic checks for the ocean caustic baker. See swell.md."""
import argparse
from dataclasses import replace
import json
import math
from pathlib import Path
import numpy as np
from swell import Compute, Sea, Surface, WIDTH, PERIOD, frame, spectrum


def rms(array):
    return float(np.sqrt(np.mean(array.astype(float)**2)))


def validate_surface(device):
    sea = Sea()
    amp,harmonic,kx,kz,omega = spectrum(sea)
    grid = 512
    surface = Surface(device,sea,grid)
    # Direct sums over travelling modes at a few arbitrary grid locations.
    # This bypasses conjugate pairing, spectral padding and the inverse FFT.
    residuals = []
    for t in [0.,.375,3.176,8.211,11.999]:
        q = device.host(surface.at(t))
        for x,z in [(0,0),(41,308),(511,195)]:
            phase = (x*kx+z*kz)*sea.length/grid-math.tau*t/PERIOD*harmonic
            wave = amp*np.exp(1j*phase)
            analytic = np.array([wave.sum(),(1j*kx*wave).sum(),(1j*kz*wave).sum()]).real
            residuals.extend(abs(analytic-q[:,z,x]))
    assert max(residuals)<1e-5
    active = abs(amp)>0
    assert np.max(abs(harmonic[active]-omega[active]*PERIOD/math.tau))<=.5
    strength = abs(amp)**2
    # Sample a complete cycle, including harmonics that travel in
    # opposite directions. The time mean agrees with Parseval's identity.
    energy = []
    for t in np.arange(64)*PERIOD/64:
        height,x,z = device.host(surface.at(t))
        energy.append(np.mean(x*x+z*z,dtype=float))
    slope = math.sqrt(float(np.mean(energy)))
    assert abs(slope-sea.slope)<1.e-6
    return dict(max_point_error=float(max(residuals)),rms_slope=slope,
                rms_height_m=math.sqrt(.5*float(strength.sum())),
                frequency_quantization_rms_rad_s=math.sqrt(float(np.average(
                    (harmonic*math.tau/PERIOD-omega)**2, weights=strength))))


def analytic(scene,field):
    # Independent float64 construction. A single central ray for
    # each launch cell. Project its tangential component by Snell's
    # law, reconstruct the normal component, then bin the footprints.
    n = WIDTH
    assert field.shape==(3,n,n)
    a = field.astype(float)
    a = .5*(a+np.roll(a,-1,1))
    h,x,z = .5*(a+np.roll(a,-1,2))
    N = np.stack([-x,np.ones_like(x),-z])
    N /= np.linalg.norm(N,axis=0)
    S = np.array(scene.sun)/np.linalg.norm(scene.sun)
    mu = np.einsum("ijk,i->jk",N,S)
    tangent = (mu*N-S[:,None,None])/scene.refractive_index
    cos_t = np.sqrt(1-np.sum(tangent*tangent,axis=0))
    direction = tangent-cos_t*N
    assert np.max(abs(np.linalg.norm(direction,axis=0)-1.))<1e-12
    path = -(scene.depth+h)/direction[1]
    def trans(cos_in,cos_out):
        a,b = cos_in,cos_out*scene.refractive_index
        c,d = cos_out,cos_in*scene.refractive_index
        return 1-.5*(((a-b)/(a+b))**2+((c-d)/(c+d))**2)
    central = math.sqrt(1-(1-S[1]**2)/scene.refractive_index**2)
    flat = S[1]*trans(S[1],central)*math.exp(-scene.opacity*scene.depth/central)
    weights = mu/N[1]*np.exp(-scene.opacity*path)*trans(mu,cos_t)/flat
    receiver = np.zeros(n*n)
    j,i = np.indices(h.shape)
    u,v = i+direction[0]*path*n/scene.length,j+direction[2]*path*n/scene.length
    for du in [0,1]:
        for dv in [0,1]:
            X,Z = np.floor(u).astype(int)+du,np.floor(v).astype(int)+dv
            w = weights*(1-abs(X-u))*(1-abs(Z-v))
            idx = (Z%n)*n+X%n
            receiver += np.bincount(idx.ravel(),w.ravel(),minlength=n*n)
    assert abs(receiver.sum()-weights.sum())<1.e-8
    return receiver.reshape(n,n)


def validate_light(device):
    sea = replace(Sea(), disc=0., jitter=0.)
    xp = device.xp
    flat = device.host(device.trace(xp.zeros((3,WIDTH,WIDTH),np.float32),sea,WIDTH*2,7))
    assert abs(flat.mean()-1.)<1.e-5 and flat.std()<1.e-5
    field = Surface(device,sea,WIDTH).at(1.408)
    ref = analytic(sea,device.host(field))
    shot = device.host(device.trace(field,sea,WIDTH,7))
    residual = rms(shot-ref)/rms(ref)
    assert residual<.0002
    sea = Sea()
    surface = Surface(device,sea,512)
    light = surface.at(.78125)
    sides = [256,512,1024,2048,4096]
    flux = [device.host(device.trace(light,sea,side,sea.seed)) for side in sides]
    errors = [rms(v-flux[-1])/rms(flux[-1]) for v in flux[:-1]]
    assert all(a>b for a,b in zip(errors,errors[1:])) and errors[-1]<.08
    # Compare the same physical instant across the shutter wrap. This
    # includes subframes on both sides of zero and a reversed index.
    def exposure(n):
        return frame(device,surface,sea,n,128,512,4)
    wrap = max(rms(exposure(i)-exposure(i+128)) for i in [-1,0])
    assert wrap<.0005
    stats = dict(flat_mean=float(flat.mean()),flat_deviation=float(flat.std()),
                 normalized_transmitted_flux=float(ref.mean()),snell_relative_rms=residual,
                 photon_grid_sides=sides,relative_difference_from_finest=errors,periodic_exposure_rms=wrap)
    if device.cuda:
        cpu = Compute()
        cpu_surface = Surface(cpu,sea,512)
        check = frame(cpu,cpu_surface,sea,33,128,512,4)
        stats["gpu_cpu_relative_rms"] = rms(check-exposure(33))/rms(check)
        assert stats["gpu_cpu_relative_rms"]<.001
    return stats


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cuda",action="store_true")
    p.add_argument("--report",type=Path)
    args = p.parse_args()
    device = Compute(args.cuda)
    report = dict(backend="cuda" if args.cuda else "cpu",waves=validate_surface(device),
                  transport=validate_light(device))
    text = json.dumps(report,indent=2)
    print(text)
    if args.report:
        args.report.write_text(text+"\n")
