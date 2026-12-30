"""Assemble verified fixed-rate takes and mix the game's original music."""
import json, hashlib, re, subprocess as sp, sys, argparse
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--directory',default='negative',type=Path)
p.add_argument('--score',default='reveal.m4a',type=Path)
p.add_argument('--out',default='NULL-DIVINITY-The-Second-Hand.mp4',type=Path)
p.add_argument('--cut',default='cuts.json',type=Path)
a=p.parse_args()
def probe(name):
    return json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(name)]))
cuts=json.loads(a.cut.read_text())
directory=a.directory
a.out.parent.mkdir(parents=True,exist_ok=True)
takes=[]
sum_frames=0
width=height=0
for c in cuts:
    item=directory/('take-%02d.mp4'%c['shot'])
    media=probe(item)
    video=media['streams'][0]
    assert video['r_frame_rate']=='60/1' and video['codec_name']=='h264' and video['pix_fmt']=='yuv420p'
    dims=(video['width'],video['height'])
    if not width:width,height=dims
    assert dims==(width,height)
    assert int(video['nb_frames'])==c['end']-c['start'] and sum_frames==c['offset']
    sum_frames+=int(video['nb_frames'])
    takes.append("file '"+item.name+"'")
    # MP4 container durations often round up to milliseconds. Force exact
    # boundaries instead of letting the concat demuxer accumulate that bias.
    takes.append('duration %.9f' % (int(video['nb_frames'])/60))
# Keep each compressed sample on a 1/60000 timebase and check the
# cumulative presentation timestamps below, including B-frame reordering.
(directory/'takes.txt').write_text('\n'.join(takes)+'\n')
assert abs(float(probe(a.score)['format']['duration'])-sum_frames/60)<.04
sp.run(['ffmpeg','-loglevel','error','-y','-nostdin','-f','concat','-safe','1','-i',str(directory/'takes.txt'),
    '-i',str(a.score),'-map','0:v:0','-map','1:a:0','-c','copy',
    '-video_track_timescale','60000','-movflags','+faststart','-metadata','title=NULL//DIVINITY · The Second Hand',
    '-metadata','comment=First-person gameplay • 60 Hz • WebGL 2',
    str(a.out)],check=True)
out=probe(a.out)
v,b=out['streams']
assert v['codec_name']=='h264' and b['codec_name']=='aac'
assert int(v['nb_frames'])==sum_frames
assert abs(float(v['duration'])-sum_frames/60)<.0001 and abs(float(b['duration'])-sum_frames/60)<.025
stamps=sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','packet=pts','-of','csv=p=0',str(a.out)])
timeline=sorted(int(t) for t in stamps.splitlines() if t.strip())
assert len(timeline)==sum_frames
err=max(abs(t-i*1000) for i,t in enumerate(timeline))
assert err<=1,err
for t,role in [(0,'opening'),(sum_frames//2,'middle'),(sum_frames-1,'last')]:
    sp.run(['ffmpeg','-loglevel','error','-y','-ss',f'{t/60:.6f}','-i',str(a.out),
        '-frames:v','1','-q:v','1',str(a.out.parent/(role+'.jpg'))],check=True)
    assert (a.out.parent/(role+'.jpg')).stat().st_size>2000
digest=hashlib.sha256()
with a.out.open('rb') as file:
    for buf in iter(lambda:file.read(2**20),b''):digest.update(buf)
report=dict(duration=sum_frames/60,frames=sum_frames,native_fps=60,rate=v['avg_frame_rate'],clock_error_ticks=err,
    video=v['codec_name'],audio=b['codec_name'],resolution=[width,height],bitrate=int(v['bit_rate']),hz=int(b['sample_rate']),
    bytes=a.out.stat().st_size,sha256=digest.hexdigest())
print(json.dumps(report))
(a.out.parent/'film.json').write_text(json.dumps(report,indent=1)+'\n')
