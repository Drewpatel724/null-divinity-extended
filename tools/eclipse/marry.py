"""Conform exactly timed stereo locally to the locked, signed-off picture."""
from pathlib import Path
from fractions import Fraction
import argparse
import subprocess as sp
import hashlib
import json

def media(path):
    return json.loads(sp.check_output(['ffprobe','-v','error','-of','json','-show_streams',str(path)]))['streams']

def verify(stream,frames):
    duration = Fraction(stream['duration_ts']) * Fraction(stream['time_base'])
    if stream['codec_type']=='video':
        assert stream['codec_name']=='h264' and stream['pix_fmt']=='yuv420p'
        assert int(stream['nb_frames'])==frames and duration==Fraction(frames,60)
        assert stream['r_frame_rate']==stream['avg_frame_rate']=='60/1'
        assert stream['time_base']=='1/60000' and stream['start_pts']==0
        assert stream['color_space']==stream['color_primaries']==stream['color_transfer']=='bt709'
        assert stream['color_range']=='tv'
    else:
        assert stream['codec_name']=='aac' and stream['channels']==2 and int(stream['sample_rate'])==48000
        assert abs(duration*48000-800*frames)<64, duration

def fingerprint(src):
    h=hashlib.sha256()
    with open(src,'rb') as fs:
        for data in iter(lambda:fs.read(1024*1024),b''):
            h.update(data)
    return h.hexdigest()

def main():
    p=argparse.ArgumentParser()
    p.add_argument('edit',choices=['reveal','cuts','alcyone','campaign'])
    p.add_argument('picture',type=Path)
    p.add_argument('score',type=Path)
    p.add_argument('movie',type=Path)
    p.add_argument('--report',type=Path)
    a=p.parse_args()
    assert a.movie.resolve() not in [a.picture.resolve(),a.score.resolve()]
    es=json.loads(Path(__file__).with_name(a.edit+'.json').read_text())
    frames=0
    for s in es:
        assert s['offset']==frames
        frames+=s['end']-s['start']
    v,=media(a.picture)
    sound,=media(a.score)
    for stream in [v,sound]:verify(stream,frames)
    name={'reveal':'Penumbra • Gameplay reveal','cuts':'Twenty chapters','alcyone':'Alcyone • One continuous flight','campaign':'Passage • A journey to morning'}[a.edit]
    a.movie.parent.mkdir(parents=True,exist_ok=True)
    part=a.movie.with_suffix('.partial.mp4')
    sp.run(['ffmpeg','-nostdin','-v','error','-xerror','-y','-i',str(a.picture),'-i',str(a.score),
            '-map','0:v:0','-map','1:a:0','-map_chapters','-1','-c','copy','-movflags','+faststart',
            '-movie_timescale','60000','-video_track_timescale','60000','-metadata','title=NULL//DIVINITY · '+name,
            '-metadata','comment=In-engine first-person gameplay at 60 fps • WebGL 2',str(part)],check=True)
    visible,audible=media(part)
    verify(visible,frames)
    verify(audible,frames)
    assert v['width']==visible['width'] and v['height']==visible['height']
    part.replace(a.movie)
    d=dict(file=a.movie.name,width=v['width'],height=v['height'],frames=frames,fps=60,
           pictureSHA256=fingerprint(a.picture),soundSHA256=fingerprint(a.score),
           bytes=a.movie.stat().st_size,sha256=fingerprint(a.movie))
    if a.report:
        a.report.parent.mkdir(parents=True,exist_ok=True)
        a.report.write_text(json.dumps(d,indent=2)+'\n')
    print(json.dumps(d))

if __name__=='__main__':main()
