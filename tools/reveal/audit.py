"""Validate the delivered movie against the source flight and browser readbacks.
Needs Python, NumPy, FFmpeg and ffprobe. No source frames are modified.
"""
from pathlib import Path
from fractions import Fraction
import argparse, json, subprocess, hashlib, re
import numpy as np

args=argparse.ArgumentParser()
args.add_argument('movie',type=Path)
args.add_argument('--flight',type=Path,default=Path('artifacts/edition/flight.json'))
args.add_argument('--captures',nargs='*',type=Path,help='Recorder logs in editorial order')
args.add_argument('--stills',type=Path,help='Recorder PNG directory')
args.add_argument('--out',type=Path,default=Path('artifacts/edition/integrity.json'))
a=args.parse_args()
reel=json.loads(a.flight.read_text())
video=str(a.movie)
probe=['ffprobe','-loglevel','error']
v,sound=json.loads(subprocess.check_output([*probe,'-show_streams','-of','json',video]))['streams']
assert v['codec_name']=='h264' and v['pix_fmt']=='yuv420p'
assert v['color_space']==v['color_transfer']==v['color_primaries']=='bt709'
assert sound['channels']==2 and sound['sample_rate']=='48000' and sound['codec_name']=='aac'
assert v['r_frame_rate']==v['avg_frame_rate']=='60/1'
clock=Fraction(v['time_base'])
total=reel['frames']
assert int(v['nb_frames'])==total
assert abs(float(v['duration'])-float(sound['duration']))<1/60
assert float(v['duration'])==reel['duration']==total/60
pts=sorted(map(int,subprocess.check_output([*probe,'-select_streams','v:0','-show_entries','packet=pts','-of','csv=p=0',video]).splitlines()))
assert len(pts)==total and all(p*clock==Fraction(i,60) for i,p in enumerate(pts))
report=dict(file=a.movie.name,frames=total,seconds=total/60,dimensions=[v['width'],v['height']],fps=60,
            ptsErrors=0,bitRate=int(v['bit_rate']),audioRate=int(sound['bit_rate']),cues=len(reel['events']))
digest=hashlib.sha256()
with open(video,'rb') as f:
    for b in iter(lambda:f.read(2**20),b''): digest.update(b)
report['sha256']=digest.hexdigest()
takes=reel['shots']
sources=[]
if a.captures:
    chunks=[json.loads(path.read_text()) for path in a.captures]
    assert len({c['hash']['movie.js'] for c in chunks})==1
    sources=[d for c in chunks for d in c['data']]
    assert len(sources)==len(takes)
    refs=[]
    for i,(c,r) in enumerate(zip(takes,sources)):
        assert r['first']==c['start'] and r['end']==c['end']
        assert r['wrote']==len(r['values'])==c['end']-c['start']
        assert [v['frame'] for v in r['values']]==list(range(c['start'],c['end']))
        assert c['offset']==len(refs) and c['shot']==i+1==r['c']['shot']
        assert [t['frame'] for t in r['traces']]==[c['start'],c['still'],c['end']-1]
        assert [{k:v for k,v in t.items() if k!='frame'} for t in r['traces']]==c['keys']
        refs.extend(x['luma'] for x in r['values'])
    assert len(refs)==total
    report.update(gameBuild=chunks[0]['hash']['movie.js'],sampledPoses=len(takes)*3,sourceFrames=len(refs))

# Use one downsampled luminance plane per frame. This is a conservative
# duplicate check, independent of the encoder's compressed packet sizes.
ff=['ffmpeg','-nostdin','-v','error','-xerror','-threads','2','-filter_threads','1']
def decode(path):
    raw=subprocess.check_output([*ff,'-i',str(path),'-an','-vf','scale=256:144:flags=area:out_color_matrix=bt709,format=gray',
       '-pix_fmt','gray','-f','rawvideo','-'])
    return np.frombuffer(raw,'uint8').reshape(-1,144,256)
frames=decode(video)
assert len(frames)==total
unique=len({hashlib.sha256(f).digest() for f in frames})
assert unique==total,unique
sigma=np.array([f.std() for f in frames])
assert sigma.min()>4
diffs=np.array([np.abs(x.astype('int16')-y).mean() for x,y in zip(frames[1:],frames[:-1])])
report.update(uniqueLumaSignatures=unique,minAdjacentDelta=round(float(diffs.min()),4),
    minSpatialDeviation=round(float(sigma.min()),3),minSpatialFrame=int(sigma.argmin()))
if sources:
    cross=np.corrcoef(frames.mean(axis=(1,2)),refs)[0,1]
    assert cross>.985,cross
    report['encodedToRawLumaCorrelation']=round(float(cross),6)

report['cuts']=[]
for c in takes:
    f0=c['offset']
    f1=f0+c['end']-c['start']
    at=f0+c['still']-c['start']
    slope=diffs[f0:f1-1]
    peak=int(slope.argmax()+f0+1)
    near=min(c['at'],key=lambda event:abs(peak-f0+c['start']-event[0]),default=None)
    entry=dict(shot=c['shot'],title=c['title'],start=f0,last=f1-1,still=at,peakDeltaFrame=peak,
         peakDelta=round(float(slope.max()),3),nearestEvent=near,meanLuma=round(float(frames[f0:f1].mean()),3))
    if a.stills:
        name=f"{c['shot']:02}-{c['still']}.png"
        ref=decode(a.stills/name)[0]
        corr=np.corrcoef(ref.ravel(),frames[at].ravel())[0,1]
        assert corr>.988,(c['shot'],corr)
        entry.update(stillSource=name,stillCorrelation=round(float(corr),6))
    report['cuts'].append(entry)
assert report['cuts'][-1]['last']==total-1
levels=subprocess.run([*ff,'-i',video,'-vn','-af','ebur128=peak=true:framelog=verbose','-loglevel','info','-f','null','-'],
    capture_output=True,check=True,text=True).stderr.split('Summary:')[-1]
report['audio']={k:float(re.search(r'\b'+k+r':\s+([-\d.]+)',levels).group(1)) for k in ['I','LRA','Peak']}
assert report['audio']['Peak']<0
a.out.parent.mkdir(parents=True,exist_ok=True)
a.out.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='cuts'}))
