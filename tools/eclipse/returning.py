"""Collapse the azimuthally averaged energy and delay operators.
Usage: python returning.py asset.mesh input.raw [input2.raw ...]
No ray buffer or simulation code required by the player.
"""
import numpy as np
import hashlib,sys,pathlib,json
def read(path):
 with open(path,'rb') as f:
  n,t,m,k=map(int,np.fromfile(f,'<i4',4))
  window,span,isco,pitch=map(float,np.fromfile(f,'<f8',4))
  transfer=np.fromfile(f,'<f8',n*n*3).reshape(n,n,3)/(m*k)
  response=np.fromfile(f,'<f8',n*t).reshape(n,t)/(m*k)
  counts=np.fromfile(f,'<f8',n*6).reshape(n,6)
  assert not f.read(1) and n>=64 and t==512 and span==2.96 and window==96.
 assert np.all(counts[:,:4].sum(1)==m*k) and counts[:,3].sum()<=1e-6*n*m*k
 assert (transfer>=0).all() and (response>=0).all() and (transfer[:,:,1]<=transfer[:,:,0]+1e-9).all()
 info=dict(name=pathlib.Path(path).name,radii=n,polar=m,azimuth=k,pitch=pitch,rays=n*m*k,
    returned=int(counts[:,0].sum()),captured=int(counts[:,1].sum()),escaped=int(counts[:,2].sum()),
    overbudget=int(counts[:,3].sum()),integration_steps=int(counts[:,5].sum()))
 return transfer,response,info,(window,span,isco)

def smooth(x,w):
 size=int(w*3.5)
 if size<1:return x
 k=np.exp(-.5*(np.arange(-size,size+1)/w)**2)
 return np.convolve(np.pad(x,(size,size),'edge'),k/k.sum(),'valid')

def collapse(paths):
 runs=[];sumRays=0
 for path in paths:
  T,D,meta,(window,span,isco)=read(path)
  n=meta['radii'];rays=meta['rays']
  if sumRays:
   assert n==runs[0]['radii']
   error=np.average(abs(T.sum(1)[:,0]-op.sum(1)[:,0]))
   meta['row_norm_mean_change']=float(error)
   op+=(T-op)*(rays/(sumRays+rays));impulse+=(D-impulse)*(rays/(sumRays+rays))
  else:op=T;impulse=D
  runs.append(meta)
  sumRays+=rays
 radii=isco*np.exp((np.arange(n)+.5)*span/n)
 # Unit peak thin disk profile, dimensionless. For successive encounters
 # Lambertian albedo .28, with bolometric gain g^4. The last scatter uses
 # the angular moments: 3/4*(1+mu^2 nu^2 + (1-mu^2)(1-nu^2)/2).
 disk=(1.-np.sqrt(isco/radii))/radii**3
 disk/=disk.max()
 src=disk.copy();bounce=src.copy();history=[]
 for i in range(6):
  bounce=.28*(op[:,:,0]@bounce)
  src+=bounce;history.append(float(bounce.sum()/disk.sum()))
 assert history[-1]<1e-4 and all(b<a for a,b in zip(history,history[1:]))
 I=op[:,:,0]@src; K=op[:,:,1]@src
 W=op[:,:,2]@np.power(src,1.25)
 # The same rest-frame disk model in arbitrary intensity units. Store
 # flux relative to local emission, spectral moment and total irradiance.
 filt=lambda x:smooth(x,max(.45,.0039*n))
 src=filt(src);I=filt(I);K=filt(K);W=filt(W)
 sky=filt(disk)
 F=.75*(1.5*I-.5*K);G=.75*(1.5*K-.5*I)
 blackbody=W/np.maximum(I,1e-9)
 rows=[F/(src+.008),G/(src+.008),blackbody,src/np.maximum(.007,sky)]
 # Resample the causal response to a flash, with a finite Gaussian pulse
 # of width 0.55 M. Store the response separately from the steady light.
 ntime=impulse.shape[1]
 light=np.stack([smooth(row,ntime*.55/window) for row in impulse])
 light=light.reshape(n,256,2).sum(2)
 rows.extend(filt(x) for x in light.T)
 def scale(x):
  return np.interp((np.arange(512)+.5)/512,(np.arange(n)+.5)/n,x)
 out=np.stack([scale(x) for x in rows]).astype('<f2')
 assert out.shape==(260,512) and np.isfinite(out).all() and (out[0]>=0.).all()
 assert ((out[0]+out[1])>=0).all() and np.max(out[4:])<1.
 assert np.all(out[4:24]==0.) and np.count_nonzero(out[4:])>512
 data=out.tobytes()
 report=dict(runs=runs,radial_samples=512,time_bins=256,time_window_M=window,
  total_rays=sumRays,reflected_power_ratios_per_pass=history,irradiance=[float(I.min()),float(I.max())],
  peak_delay_M=window*(np.unravel_index(out[4:].argmax(),out[4:].shape)[0]+.5)/256,
  sha256=hashlib.sha256(data).hexdigest(),bytes=len(data))
 return data,report
if __name__=='__main__':
 data,report=collapse(sys.argv[2:])
 pathlib.Path(sys.argv[1]).write_bytes(data)
 print(json.dumps(report,indent=2))
