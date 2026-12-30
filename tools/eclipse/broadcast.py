"""Pack and validate event-to-world light travel at the Far Shore.

Run with python3 broadcast.py output.mesh full.raw [comparison.raw].
Use --proof for a CPU preview only. The shipping check accepts no repairs.
"""
import argparse, hashlib, json, math, struct
from pathlib import Path
import numpy as np

N,W,H=11,320,48
MASS=300.
LIGHT=395.
tau=2.*math.pi
a=.998
latitude=.53
radii=np.r_[np.linspace(1.54,1.562,3),np.linspace(1.77,1.94,8)]
def load(path):
    meta=struct.unpack('<5id',path.read_bytes()[:28])
    w,h,n,res,reach,pitch=meta
    assert (w,h,n)==(W,H,N)
    data=np.fromfile(path,offset=28,dtype='<f4').reshape(N,H,W).astype(float)
    assert np.isfinite(data).all() and data.min()>31.5
    return data,dict(size=res,splat=reach,pitch=pitch,rays=res**2*N)

def quadrature(r):
    # An independent, outgoing-only solution of the equatorial first
    # integrals. No time stepping or C++ path is reused.
    q,w=np.polynomial.legendre.leggauss(112)
    t=(25.6-r)*.5*(q+1.)+r
    w=w*(25.6-r)*.5
    d=t*t-2*t+a*a
    floor=np.sum(np.sqrt((t*t+a*a)**2-a*a*d)/d*w)
    J=np.linspace(-5.7,2.39,154)[:,None]
    U=(t*t+a*a)-a*J
    disc=U*U-d*(J-a)**2
    keep=disc.min(axis=1)>1e-6
    w=w[None,:]/np.sqrt(disc[keep])
    phi=(w*((J[keep]-a)+a*U[keep]/d)).sum(axis=1)
    tm=(w*(a*(J[keep]-a)+(t*t+a*a)*U[keep]/d)).sum(axis=1)
    return float(floor),phi,tm

def sample(raw,n,az):
    x=(az/tau*W-.5)%W
    k=np.floor(x).astype(int);f=x-k
    return raw[n,0,k]*(1-f)+raw[n,0,(k+1)%W]*f

def check(data):
    floors=[];err=[]
    for i,r in enumerate(radii):
        lower,phi,time=quadrature(r)
        floors.append(lower)
        error=sample(data,i,phi)-time
        # Direct radial launches from either side of J=0 on the
        # unobstructed primary sheet agree in both directions.
        center=(time-lower)<.76
        err.extend(abs(error[center]).tolist())
        assert error.max()<.041,(i,error.max())
    lower=np.array(floors)
    # A point-source pulse cannot arrive with a smaller delay than the
    # stationary zero-angular-momentum equatorial radial path. Cap only
    # quadrature and half-float roundoff. Dispatch includes a small
    # positive receiver latency, explicit in the shader.
    delta=data.min((1,2))-lower
    assert np.max(np.abs(delta))<.015
    assert max(err)<.02,(max(err),np.median(err))
    Dphi=abs(data-np.roll(data,1,axis=-1))
    Dy=abs(np.diff(data,axis=1))
    assert Dphi.max()<.16 and Dy.max()<.089,(Dphi.max(),Dy.max())
    assert data.min()>31.99 and data.max()<44.
    return dict(samples=len(err),equatorial_max_error_M=max(err),equatorial_mean_error_M=float(np.mean(err)),
                onset_error_M=delta.tolist(),radial_minima_M=floors,peak_dphi=float(Dphi.max()),peak_dy=float(Dy.max()))

def pack(path,tmp,comparison=None):
    field,report=load(path)
    if tmp:
        # Suppress isolated sky sampling holes for low-density CPU tests.
        # The final GPU bake must instead pass all continuity tests raw.
        med=np.median(np.array([np.roll(np.roll(field,i,1),j,2)
                               for i in [-1,0,1] for j in [-1,0,1]]),axis=0)
        bad=field-med>.19
        report['proof_repaired']=int(np.count_nonzero(bad))
        field=np.where(bad,.5*(np.roll(field,1,2)+np.roll(field,-1,2)),field)
    report['before_quantization']=check(field)
    # Subtract 32 M before half quantization to keep the wave front sharp.
    packed=(field-32.).astype('<f2')
    result=packed.astype(float)+32.
    report.update(sha256=hashlib.sha256(packed.tobytes()).hexdigest(),storage_bytes=packed.nbytes,
                  min_M=result.min((1,2)).tolist(),max_M=result.max((1,2)).tolist(),
                  max_quantization_M=float(np.max(abs(field-result))),validation=check(result))
    if comparison:
        ref,coarse=load(comparison)
        diff=abs(ref-field)
        coarse.update(percentiles_M=np.percentile(diff,[50,90,99,99.99,100]).tolist(),
                      more_than_20ms=int(np.count_nonzero(diff*MASS/LIGHT>.020)))
        report['independent_grid']=coarse
    return packed,report

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('output',type=Path)
    p.add_argument('data',type=Path)
    p.add_argument('comparison',type=Path,nargs='?')
    p.add_argument('--proof',action='store_true')
    args=p.parse_args()
    out,report=pack(args.data,args.proof,args.comparison)
    args.output.write_bytes(out.tobytes())
    print(json.dumps(report,indent=2))
