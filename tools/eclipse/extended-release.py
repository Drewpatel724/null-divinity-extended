#!/usr/bin/env python3
"""Conform native 60 fps takes, short edits and a web upload from the actual game.
Run from the repository root. See TRAILER.md for dependencies and capture steps.
"""
from fractions import Fraction
from pathlib import Path
import argparse, hashlib, json, subprocess as sp, tempfile, os

fps = 60
source = Path(__file__).resolve().parent
def load(name):
    shots = json.loads((source / (name + '.json')).read_text('utf8'))
    at = 0
    for i, c in enumerate(shots, 1):
        assert c['shot'] == i and c['start'] <= c['still'] < c['end'] and c['offset'] == at
        at += c['end'] - c['start']
    return shots, at

def digest(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1048576), b''):
            h.update(b)
    return h.hexdigest()

def probe(path):
    return json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)]))

def stream(info, kind='video'):
    s = [i for i in info['streams'] if i['codec_type'] == kind]
    assert len(s) == 1
    return s[0]

def check_video(s, frames, width, rate):
    assert s['codec_name']=='h264' and s['pix_fmt']=='yuv420p'
    assert s['color_primaries']==s['color_transfer']==s['color_space']=='bt709'
    assert s['field_order']=='progressive' and s['color_range']=='tv'
    assert s['width']==width and s['height']==width*9//16
    assert int(s['nb_frames'])==frames
    assert Fraction(s['avg_frame_rate'])==Fraction(s['r_frame_rate'])==rate
    assert s['start_pts']==0 and Fraction(s['time_base'])*int(s['duration_ts'])==Fraction(frames,rate)

def check_audio(s, frames):
    assert s['channels']==2 and s['sample_rate']=='48000'
    assert abs(Fraction(s['time_base'])*int(s['duration_ts'])-Fraction(frames,fps))<.002

def final(path,frames,width,rate,sound):
    info = probe(path)
    assert len(info['streams'])==1+int(sound)
    v = stream(info)
    check_video(v,frames*rate//fps,width,rate)
    if sound:
        a = stream(info,'audio')
        assert a['codec_name']=='aac' and a['profile']=='LC' and a['start_pts']==0
        check_audio(a,frames)
    pts = [int(p) for p in sp.check_output(['ffprobe','-v','error','-select_streams','v',
        '-show_entries','packet=pts','-of','csv=p=0',str(path)]).splitlines()]
    assert sorted(pts)==list(range(0,frames*1000,60000//rate))
    with path.open('rb') as f:
        header = f.read(256)
        assert b'moov' in header and (b'mdat' not in header or header.index(b'moov')<header.index(b'mdat'))
    return dict(file=path.name,frames=len(pts),width=width,height=width*9//16,fps=rate,
                seconds=frames/fps,bytes=path.stat().st_size,sha256=digest(path),audio=sound,
                videoBitrate=int(v['bit_rate']),profile=v['profile'],level=v['level'])

names = {'master':'EXTENDED-4K60','web':'EXTENDED-1080p60','x':'EXTENDED-X-1080p30',
         'highlights':'EXTENDED-Highlights-30s','teaser':'EXTENDED-Teaser-15s'}
# One uninterrupted action each. Every loop wraps with a cut, with no time stretch.
loops = {1:'01-Second-arc',2:'02-The-wave',10:'03-Reversing-the-sea',
         16:'04-Moon-assisted-shot',22:'05-Penrose-split'}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('job',choices=list(names)+['loops','audit'])
    parser.add_argument('--negative',type=Path,default=Path('artifacts/negative'))
    parser.add_argument('--mixes',type=Path,default=Path('artifacts/eclipse'))
    parser.add_argument('--out',type=Path,default=Path('artifacts/movies'))
    parser.add_argument('--threads',type=int,default=4)
    parser.add_argument('--subset',help='Comma separated take numbers, for audit or loops')
    a=parser.parse_args()
    assert 1<=a.threads<=64
    job=a.job
    original,full=load('extended')
    assert len(original)==26 and full==5160
    short=job in ['teaser','highlights']
    title='extended-'+job if short else 'extended'
    selected,frames=load(title)
    assert frames==dict(teaser=900,highlights=1800).get(job,full)
    used=set(loops) if job=='loops' else {s.get('negative',s['shot']) for s in selected}
    if a.subset:
        assert job in ['loops','audit']
        bits=set(int(i) for i in a.subset.split(','))
        assert bits and bits<=used
        used=bits
    a.out.mkdir(parents=True,exist_ok=True)
    index,parts,edits,outputs={},[],[],[]
    steps=0
    for n in sorted(used):
        c=original[n-1]
        path=a.negative/('take-%02d.mp4'%n)
        f=c['end']-c['start']
        info=probe(path)
        assert len(info['streams'])==1
        check_video(stream(info),f,3840,60)
        index[n]=dict(file=path.name,frames=f,sha256=digest(path),base=steps)
        parts.extend(["file '"+path.name+"'","duration %.9f"%(f/fps)])
        steps+=f
    if job=='audit':
        print(json.dumps(index,indent=2))
        return
    for c in selected:
        n=c.get('negative',c['shot'])
        if n not in index:continue
        parent=original[n-1]
        assert parent['id']==c['id'] and parent['start']<=c['start']<c['end']<=parent['end']
        assert parent['offset']+c['start']-parent['start']==c.get('sourceFrame',c['offset'])
        begin=index[n]['base']+c['start']-parent['start']
        end=begin+c['end']-c['start']
        edits.append((begin,end,n,c['offset']))
    assert edits==sorted(edits)
    base=['ffmpeg','-nostdin','-v','error','-hide_banner','-y','-xerror','-threads',str(min(a.threads,4)),
          '-filter_threads',str(min(a.threads,4))]
    def write(dst,cmd,n,w,rate,sound=True):
        # A failed export can never replace a previously checked master.
        with tempfile.TemporaryDirectory(dir=dst.parent) as temp:
            tmp=Path(temp)/dst.name
            cmd+=['-map_metadata','-1','-map_chapters','-1','-video_track_timescale','60000',
                  '-movflags','+faststart','-metadata','title=NULL//DIVINITY — EXTENDED',str(tmp)]
            sp.run(cmd,check=True)
            report=final(tmp,n,w,rate,sound)
            if job=='x':
                assert report['bytes']<512000000 and report['seconds']<=140 and report['level']<=41
                # Largest sliding one-second sum of media packet payloads.
                packets=json.loads(sp.check_output(['ffprobe','-v','error','-show_packets',
                    '-show_entries','packet=pts_time,size','-of','json',str(tmp)]))['packets']
                ordered=sorted((float(d['pts_time']),int(d['size'])) for d in packets)
                amount=left=peak=0
                for time,size in ordered:
                    amount+=size
                    while ordered[left][0]<=time-1:
                        amount-=ordered[left][1]
                        left+=1
                    peak=max(peak,amount)
                report['maxSlidingSecondBits']=peak*8
                assert peak*8<25000000
            os.replace(tmp,dst)
            outputs.append(report)
            print(json.dumps(report),flush=True)
    def encode(filters,rate,level,crf,ceiling,buffer):
        filters+=['scale=1920:1080:in_color_matrix=bt709:out_color_matrix=bt709:flags=lanczos+accurate_rnd',
                  'setsar=1','format=yuv420p']
        return ['-vf',','.join(filters),'-c:v','libx264','-threads',str(a.threads),'-preset','slow','-crf',str(crf),
            '-maxrate',str(ceiling)+'M','-bufsize',str(buffer)+'M','-profile:v','high','-level:v',str(level),
            '-pix_fmt','yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
            '-color_range','tv','-g',str(rate*2),'-r:v',str(rate),'-fps_mode','cfr']
    if job=='loops':
        for n,t in index.items():
            cmd=base+['-i',str(a.negative/t['file']),'-map','0:v:0','-an']+encode([],60,'4.2',16,18,24)
            write(a.out/(loops[n]+'.mp4'),cmd,t['frames'],1920,60,False)
    else:
        score=a.mixes/title/'release.wav'
        check_audio(stream(probe(score),'audio'),frames)
        rate=30 if job=='x' else 60
        with tempfile.TemporaryDirectory(dir=a.negative) as tmp:
            timeline=Path(tmp)/'playlist.ffconcat'
            # Paths are relative to the playlist. Only numeric take names are emitted.
            timeline.write_text("ffconcat version 1.0\n"+'\n'.join(parts).replace("file 'take-","file '../take-")+'\n')
            cmd=base+['-f','concat','-safe','0','-i',str(timeline),'-i',str(score),'-map','0:v:0','-map','1:a:0']
            if job=='master':
                cmd+=['-c:v','copy']
            else:
                filters=[]
                if short:
                    expressions=['between(n,%d,%d)'%(start,end-1) for start,end,_,_ in edits]
                    filters.append("select='"+'+'.join(expressions)+"'")
                elif job=='x':filters.append("select='not(mod(n,2))'")
                filters.append('setpts=N/('+str(rate)+'*TB)')
                cmd+=encode(filters,rate,'4.1' if rate==30 else '4.2',16 if rate==60 else 17,
                            22 if rate==60 else 15,28 if rate==60 else 12)
                cmd+=['-force_key_frames',','.join(str(c['offset']/60) for c in selected)]
            cmd+=['-c:a','aac','-ar','48000','-b:a','192k' if job=='x' else '320k']
            write(a.out/(names[job]+'.mp4'),cmd,frames,3840 if job=='master' else 1920,rate)
    result=dict(job=job,source=index,edits=edits,outputs=outputs)
    (a.out/(job+'-measurements.json')).write_text(json.dumps(result,indent=2)+'\n')

if __name__=='__main__':
    main()
