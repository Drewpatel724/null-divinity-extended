"""Periodic, finite-depth random sea and refracted light footprint for Pelagic.

Run on a CPU with NumPy/Pillow for iteration or with CuPy on the leased GPU.
All arbitrary units in the wave calculation are metres, seconds or radians.
No input image, stock textures, network or learned weights are required.
"""
import argparse, time, hashlib, json, math
import numpy as np
from PIL import Image

def run(args):
    t0 = time.monotonic()
    xp = np
    if args.cuda:
        import cupy as cp
        xp = cp
    size = args.size
    n = args.samples * size
    f = xp.float32
    k = xp.fft.fftfreq(n, d=60/n).astype(f)*f(2*math.pi)
    kx, kz = k[None, :], k[:, None]
    length = xp.maximum(xp.sqrt(kx*kx+kz*kz), f(.0001))
    # Two crossing swells. JONSWAP-type low frequency suppression, short
    # capillary tail and direction-dependent amplitude in the wind direction.
    kd = (.94*kx-.342*kz)/length
    direction = (.15 + .85*kd**4 + .38*((-.56*kx-.828*kz)/length)**8)
    amp = xp.exp(-.5*(.84/length)**4 - .53*(length/5.72)**2)*xp.sqrt(direction)/length**2.05
    # Same low-frequency phases at every supersampling factor and on both
    # backends. Conjugate symmetry is supplied by the real seed height field.
    rng = np.random.default_rng(742913)
    grid = min(512, n)
    base = xp.fft.fft2(xp.asarray(rng.standard_normal((grid, grid), dtype=np.float32)))
    spectrum = xp.zeros((n,n), dtype=xp.complex64)
    a = grid//2
    for y in [slice(0,a),slice(-a,None)]:
        for x in [slice(0,a),slice(-a,None)]:
            spectrum[y,x] = base[y,x]
    spectrum *= amp
    del amp, direction, kd, base
    def ifft(v):
        return xp.fft.ifft2(v).real.astype(f)
    def average(v):
        return v.reshape(size,args.samples,size,args.samples).mean(axis=(1,3))
    def norm(v):
        return v/xp.maximum(f(1e-9),v.std())
    def smooth(q):
        q = xp.clip(q,0,1)
        return q*q*(3-2*q)
    # Mean total slope is ~0.18. This sets the physical scale independently
    # of the FFT normalization convention.
    sx,sz = ifft(spectrum*(1j*kx)), ifft(spectrum*(1j*kz))
    scale = f(.18)/xp.sqrt((sx*sx+sz*sz).mean())
    sx *= scale
    sz *= scale
    height = ifft(spectrum)*scale
    curvature = ifft(spectrum*length**2)*scale
    # Wave concentration and height correlate with whitecap formation.
    foam = .07+.87*smooth(.358*norm(height)+.305*norm(curvature)+.205)
    foam = average(foam)
    del spectrum, length, curvature
    gradx,gradz = average(sx), average(sz)
    # Refract sunlight via Snell's law. Sample a finite solar disc, with
    # stratified depths to integrate interference from multiple focal planes.
    inv = 1/xp.sqrt(1+sx*sx+sz*sz)
    eta = f(1/1.333)
    q = xp.arange(n,dtype=f)/args.samples
    counts = xp.zeros(size*size,dtype=f)
    def splat(u,v):
        i,j = xp.floor(u),xp.floor(v)
        dx,dz = u-i,v-j
        i,j = i.astype(xp.int32),j.astype(xp.int32)
        for x in range(2):
            for z in range(2):
                inds = (i+x)%size+size*((j+z)%size)
                w = (dx if x else (1-dx))*(dz if z else (1-dz))
                if args.cuda:
                    xp.add.at(counts,inds.ravel(),w.ravel())
                else:
                    counts[:] += np.bincount(inds.ravel(),w.ravel(),minlength=size*size)
    for ray in range(args.rays):
        alpha = math.tau*(ray+.5)*.618033989
        radius = .0037*math.sqrt((ray+.5)/args.rays)
        x,z = -.46+math.cos(alpha)*radius,-.30+math.sin(alpha)*radius
        y = math.sqrt(1-x*x-z*z)
        dot = inv*(y-x*sx-z*sz)
        coeff = inv*(eta*dot-xp.sqrt(1-eta*eta*(1-dot*dot)))
        depth = (f(8.3+.39*math.sin(alpha))+height)*f(size/60)/(eta*y-coeff)
        u = q[None,:] + (-coeff*sx-eta*x)*depth
        v = q[:,None] + (-coeff*sz-eta*z)*depth
        splat(u,v)
        del u,v,coeff,depth,dot
    # The projected photon count is energy-normalized, then square-root
    # encoded to retain dark intervals in an 8 bit browser texture.
    intensity = counts.reshape((size,size))/(args.samples**2*args.rays)
    uv = 2*math.pi*xp.fft.fftfreq(size).astype(f)
    transfer = xp.exp(-.5*(uv[None,:]**2+uv[:,None]**2)*(.054*size/60)**2)
    flux = xp.maximum(0,ifft(xp.fft.fft2(intensity)*transfer))
    out = xp.stack([.32*xp.sqrt(flux),.5+1.25*gradx,.5+1.25*gradz,foam],axis=2)
    image = (xp.clip(out,0,1)*255+.5).astype(xp.uint8)
    if args.cuda:
        image = xp.asnumpy(image)
    Image.fromarray(image,'RGBA').save(args.out,lossless=True,method=6,exact=True)
    report = dict(backend=xp.__name__, resolution=n, asset=size, rays=n*n*args.rays,
        energy=float(flux.mean()),intensity_max=float(flux.max()),
        rms_slope=float(xp.sqrt((sx**2+sz**2).mean())),
        channel_sd=image.std(axis=(0,1)).round(2).tolist(), seconds=round(time.monotonic()-t0,3),
        sha256=hashlib.sha256(open(args.out,'rb').read()).hexdigest())
    print(json.dumps(report))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--cuda',action='store_true')
    p.add_argument('--size',type=int,default=768)
    p.add_argument('--samples',type=int,default=2)
    p.add_argument('--rays',type=int,default=1)
    p.add_argument('--out',default='assets/tide.webp')
    run(p.parse_args())
