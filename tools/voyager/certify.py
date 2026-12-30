"""Verify each transfer texture, convolution and compressed mesh."""
import json, struct, hashlib, sys
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(sys.argv[1] if len(sys.argv)>1 else '.')
result={}
def sha(file):
    q=root/file
    return dict(sha256=hashlib.sha256(q.read_bytes()).hexdigest(),bytes=q.stat().st_size)
for code in ['air','drops','tide']:
    file=code+'.webp'
    if (root/(code+'.ppm')).exists():
        raw=Image.open(root/(code+'.ppm'))
        raw.save(root/file,lossless=True,method=6,exact=True)
        assert np.array_equal(np.asarray(raw),np.asarray(Image.open(root/file)))
    pixels=np.asarray(Image.open(root/file))
    entry=result[file]=dict(**sha(file),shape=list(pixels.shape),rms=pixels.std(axis=(0,1)).round(3).tolist())
    assert pixels.shape[-1]==(4 if code=='tide' else 3)
    assert min(entry['rms'])>2
    if code=='air':
        h,w=pixels.shape[:2]
        assert w%8==0 and h%6==0 and w//8==h//3
        frames=pixels.reshape(6,h//6,8,w//8,3).transpose(0,2,1,3,4).reshape(48,h//6,w//8,3)
        assert frames[-1].mean()>frames[0].mean()
        assert min(frames[i].std() for i in range(48))>1
        entry.update(directions=h*w,firstMean=round(float(frames[0].mean()),3),lastMean=round(float(frames[-1].mean()),3))
    if code=='drops':
        assert tuple(pixels.shape)==(128,1024,3)
        tracks=pixels.reshape(4096,32,3)
        assert np.array_equal(tracks[0,0],np.array([128,150,33]))
        assert np.all(tracks[:,0]==tracks[0,0])
        assert np.unique(tracks[:,-1],axis=0).shape[0]>3600
        step=np.abs(np.diff(tracks.astype(np.int16),axis=1))
        assert step.max()<27
        entry.update(paths=4096,largestByteStep=int(step.max()))
    if code=='tide':
        assert tuple(pixels.shape)==(768,768,4)
        slopes=(pixels[:,:,1:3]/255.-.5)/1.25
        entry.update(energy=round(float(np.mean(np.square(pixels[:,:,0]/(255*.32)))),6),
                     slopeRms=round(float(np.sqrt((slopes**2).sum(axis=2).mean())),6))
        assert .91<entry['energy']<1.01 and .165<entry['slopeRms']<.181
raw=(root/'nautilus.mesh').read_bytes()
assert raw[:4]==b'ND01' and len(raw)<800000
entry=result['nautilus.mesh']=dict(**sha('nautilus.mesh'),meshes=[])
at=4
for part in ['near','far']:
    n,t=struct.unpack_from('<II',raw,at)
    at+=8
    body=np.frombuffer(raw,dtype='u1',offset=at,count=10*n).reshape(n,10)
    assert body[:,8].max()<=7 and 0<n<65536 and .36<body[:,9].mean()/255<.94
    at+=10*n
    index=np.frombuffer(raw,dtype='<u2',offset=at,count=t*3)
    assert index.max()<n
    at+=6*t
    entry['meshes'].append(dict(name=part,vertices=n,triangles=t,visibility=round(float(body[:,9].mean()/255),6)))
assert at==len(raw)
print(json.dumps(result))
if root==Path('.'):Path('assets.json').write_text(json.dumps(result,indent=1)+'\n')
