"""Stereo edit of the five new in-game recordings and the browser Foley mix.
Run from the repository root with the directory containing suit.wav and
flight.json. There are no image assets, film sounds or external music.
"""
import argparse, json, math, subprocess as sp
from pathlib import Path
import numpy as np
from scipy import ndimage,signal

p=argparse.ArgumentParser()
p.add_argument('directory',type=Path)
p.add_argument('--foley',type=Path)
arg=p.parse_args()
root=arg.directory
cut=json.loads((root/'flight.json').read_text())
hz=48000
n=int(cut['frames']*hz/60)
def read(path):
    return np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','2','-ar',str(hz),'-f','f32le','-']),'<f4').reshape((-1,2))
def db(x):
    return 20*np.log10(np.maximum(x,1.e-8))
def gain(x):
    return np.power(10.,np.asarray(x)*.05)
def meter(data):
    res=sp.run(['ffmpeg','-hide_banner','-f','f32le','-ac','2','-ar',str(hz),'-i','pipe:0',
        '-af','ebur128=peak=true','-f','null','-'],input=data.astype('<f4').tobytes(),check=True,stderr=sp.PIPE)
    report=res.stderr.decode().split('Summary:')[-1].split()
    return {field:float(report[report.index(field)+1]) for field in ('I:','LRA:','Peak:')}
def curve(keys,frames=n):
    t=[item[0]*hz for item in keys]
    return gain(np.interp(np.arange(frames),t,[item[1] for item in keys]))[:,None].astype(np.float32)

fx=read(arg.foley or root/'suit.wav')
assert len(fx)==n
music=np.zeros_like(fx)
def piece(name,where,until,offset,level,up,down):
    lo=round(hz*where)
    hi=round(hz*until)
    start=round(hz*offset)
    a,b=round(hz*up),round(hz*down)
    s=read(Path('assets')/(name+'.mp3'))[start:start+hi-lo].copy()
    assert len(s)==hi-lo
    s[:a]*=np.sin(np.linspace(0,math.pi/2,a))[:,None]
    s[-b:]*=np.cos(np.linspace(0,math.pi/2,b))[:,None]
    s*=gain(level)
    music[lo:hi]+=s

# Let the first clock strike, then take the high notes through the hand's
# reply. A darker organ note overlaps the fall of the sea. The sealed eye
# supplies an unusually long intake of breath for the downbeat of the star.
piece('spring',0.,11.86,5.88,2.5,.36,1.87)
piece('strata',9.15,34.03,12.55,-2.5,2.12,1.78)
piece('ledger',32.48,53.21,5.91,1.37,.52,2.07)
piece('heart',51.96,61.87,0.,-3.85,.27,1.47)
piece('heart',60.16,76.97,74.27,-2.47,1.44,.96)
# Leave air for the child before the reeds and string harmonics return.
piece('east',76.38,89.5,38.76,1.74,1.62,2.61)
music*=curve([(0,-2.6),(.61,-3),(3.66,-1),(5.4,0),(10.42,-2.4),(13,0),(21.7,0),(22,-4),(23.6,-2),
    (27,.5),(31.03,-3.1),(33.37,0),(42.87,1.35),(44.3,0),(48,-2),(51.7,-1),(52,0),(58.7,0),(59.75,-2.7),
    (61,-1.03),(65,0),(67,.5),(70,-2.1),(71,0),(74.78,1),(76.8,-4),(81.4,.2),(85.86,.85),(88,0)])
fx=fx*curve([(0,-1.5),(.6,-2.1),(2,2.8),(4.79,3.26),(5.12,0),(8.2,.5),(11,1),(17,1.43),
    (22.25,1.16),(27,2.67),(30.14,-.32),(34.4,1),(38.3,1.56),(47,0),(53,1),(57,2.47),(60,1.1),
    (62.66,1),(66,-2.62),(67.7,-1),(71.05,-1.5),(72.6,1),(75,1),(76.1,-1.2),(78.64,.26),
    (81.71,1.77),(84.13,2.5),(86.2,1.24),(88.07,0),(89.12,-11),(89.49,-74)])
fx[:700]*=np.linspace(0,1,700)[:,None]
# Continuous side-chain, same gain both channels. Leave attack detail intact.
power=np.mean(fx**2,axis=1)
level=db(np.sqrt(np.maximum(ndimage.uniform_filter1d(power,hz//9),0.)))
duck=gain(-np.clip((level+27.)*.255,0,2.37))
premix=fx+music*duck[:,None]
hp=signal.butter(2,27,'highpass',fs=hz,output='sos')
premix=signal.sosfilt(hp,premix,axis=0)
input_level=meter(premix)
def limit(boost):
    mixed=premix*gain(boost)
    # 6.5 ms lookahead and a smooth 96 ms release, keyed to the louder ear.
    peak=ndimage.maximum_filter1d(abs(mixed).max(axis=1),size=493,origin=-86)
    required=np.minimum(1.,gain(-1.75)/np.maximum(1e-8,peak))
    knee=ndimage.minimum_filter1d(required,241)
    release=signal.lfilter([.000222],[1,-.999778],1-knee)
    trim=ndimage.uniform_filter1d(np.minimum(knee,1-release),211)
    return mixed*trim[:,None],float(db(trim.min()))

boost=-15.72-input_level['I:']
master,drop=limit(boost)
level=meter(master)
master,drop=limit(boost+(-15.72-level['I:']))
level=meter(master)
data=dict(duration=n/hz,samples=n,pre=input_level,master=level,limit_db=round(drop,2),rms=[float(db(np.sqrt(np.mean(master[:,ch]**2)))) for ch in [0,1]])
print(json.dumps(data))
assert level['Peak:']<=-.9 and -16.9<level['I:']<-14.8 and np.isfinite(master).all()
(root/'sound.json').write_text(json.dumps(data,indent=1)+'\n')
sp.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(hz),'-ac','2','-i','pipe:0',
    '-c:a','pcm_s24le',str(root/'release.wav')],input=master.astype('<f4').tobytes(),check=True)
