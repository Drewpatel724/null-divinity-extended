"""Conform one cut from the original 60 Hz negative. No retiming.
Run beside render.py in the stage folder. All end indices are exclusive.
The 90 s and 192 s edits share the same unbroken source takes.
"""
from __future__ import annotations
import argparse, hashlib, json, subprocess as sp, tempfile, time
from pathlib import Path

titles = {
    'reveal':'Penumbra • Gameplay reveal',
    'cuts':'Penumbra • Twenty chapters',
    'alcyone':'Alcyone • One continuous flight',
}
def timeline(path: Path):
    shots=json.loads(path.read_text())
    offset=0
    for i,c in enumerate(shots,1):
        assert c['offset']==offset and c['start']<=c['still']<c['end']
        assert c['shot']==i
        offset+=c['end']-c['start']
    assert offset
    return shots,offset

def digest(path):
    h=hashlib.sha256()
    with open(path,'rb') as stream:
        for block in iter(lambda:stream.read(2**20),b''):
            h.update(block)
    return h.hexdigest()

def probe(path):
    info=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-show_format',
                                    '-of','json',str(path)]))
    return {k:next((s for s in info['streams'] if s['codec_type']==k),{}) for k in ['audio','video']}

def check(video):
    assert video['codec_name']=='h264' and video['pix_fmt']=='yuv420p'
    assert video['r_frame_rate']==video['avg_frame_rate']=='60/1'
    assert video['time_base']=='1/60000' and video['start_pts']==0
    assert video['color_space']==video['color_primaries']==video['color_transfer']=='bt709'
    assert video['color_range']=='tv'
    assert int(video['duration_ts'])==int(video['nb_frames'])*1000

def prepare(folder, negative, edit):
    # There is no nearest-take fallback. A missing handle, a duplicated
    # source range or an incorrect media rate is a failed conform.
    concat=['ffconcat version 1.0']
    positions=[]
    step=0
    dims=None
    report=[]
    for c in edit:
        options=[s for s in negative if s['id']==c['id'] and s['start']<=c['start'] and s['end']>=c['end']]
        if len(options)!=1:raise ValueError(('Ambiguous or absent source',c))
        s=options[0]
        take=folder/('take-%02d.mp4'%s['shot'])
        video=probe(take)['video']
        check(video)
        d=(video['width'],video['height'])
        if dims is not None and d!=dims: raise ValueError('Take resolution mismatch')
        dims=d
        n=s['end']-s['start']
        assert int(video['nb_frames'])==n,(take,video.get('nb_frames'),n)
        start=step+c['start']-s['start']
        end=start+c['end']-c['start']
        assert step<=start<end<=step+n
        if positions and positions[-1][1]==start:positions[-1][1]=end
        else:positions.append([start,end])
        # Timestamps are regenerated from integer presentation order.
        # The high precision duration prevents demuxer rounding at edits.
        concat+=["file '"+take.name+"'","duration %.9f"%(n/60)]
        report.append(dict(shot=c['shot'],file=take.name,sha256=digest(take),first=start-step,
                           exclusiveEnd=end-step,at=c['offset']))
        step+=n
    return dims,positions,'\n'.join(concat)+'\n',report

def main():
    p=argparse.ArgumentParser()
    p.add_argument('edit',help='Name without .json extension')
    p.add_argument('folder',type=Path,help='Directory of take-XX.mp4 files')
    p.add_argument('out',type=Path,help='Final .mp4 file')
    p.add_argument('--source',default=None,help='Source cut name, defaults to cuts for reveal')
    p.add_argument('--score',type=Path)
    p.add_argument('--picture-only',action='store_true',help='Leave audio on the editing computer. Mux with marry.py.')
    p.add_argument('--width',type=int,default=0)
    p.add_argument('--threads',type=int,default=8)
    p.add_argument('--crf',type=float,default=15)
    p.add_argument('--rate',type=int,default=0,help='Video peak rate in decimal Mbit/s')
    p.add_argument('--preset',default='fast')
    p.add_argument('--title')
    p.add_argument('--nvenc',action='store_true',help='NVIDIA full-resolution two-pass VBR for H.264')
    p.add_argument('--checks',action='store_true')
    a=p.parse_args()
    a.score=a.score or Path(a.edit+'.m4a')
    source=a.source or ('cuts' if a.edit=='reveal' else a.edit)
    edit,n=timeline(Path(a.edit+'.json'))
    negative,_=timeline(Path(source+'.json'))
    if not a.picture_only:
        audio=probe(a.score)['audio']
        assert audio['codec_name']=='aac' and audio['sample_rate']=='48000' and audio['channels']==2
        assert abs(float(audio['duration'])-n/60)<.002,(a.score,audio['duration'],n/60)
    (w,h),windows,playlist,report=prepare(a.folder,negative,edit)
    width=a.width or w
    height=round(h*width/w)
    assert width<=w and width%2==height%2==0
    rate=a.rate or (68 if width>1920 else 19 if width>1280 else 9)
    assert rate>0
    assert (rate*(n/60+2)+.4*n/60)/8000<2.1,'Choose a lower bitrate for a single Voyager transfer'
    title=a.title or titles.get(a.edit,a.edit)
    out=a.out
    out.parent.mkdir(exist_ok=True,parents=True)
    partial=out.with_suffix('.partial.mp4')
    # Use frame numbers on decoded, ordered input. Every output frame
    # corresponds to one exposure in one source file. No time interpolation.
    select='+'.join('between(n,%d,%d)'%(i,j-1) for i,j in windows)
    ops=["select='"+select+"'",'settb=expr=1/60','setpts=N']
    if width!=w:ops+=['scale=%d:%d:flags=lanczos+accurate_rnd+full_chroma_int:in_range=tv:out_range=tv'%(width,height)]
    ops+=['setsar=1','format=yuv420p','setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709']
    keyframes=','.join('%.9f'%(c['offset']/60) for c in edit)
    print('Conforming',len(edit),'shots from',len(negative),'sources',width,height,n,'pictures',rate,'Mbit/s peak',flush=True)
    start=time.monotonic()
    with tempfile.NamedTemporaryFile(dir=a.folder,prefix='takes-',suffix='.txt',mode='w') as f:
        f.write(playlist)
        f.flush()
        sound_in=[] if a.picture_only else ['-i',str(a.score)]
        sound_map=['-an'] if a.picture_only else ['-map','1:a:0']
        encoder=['-c:v','libx264','-preset',a.preset,'-crf',str(a.crf)]
        if a.nvenc:
            # Keep the same integer edit and BT.709 conversion. Full-resolution
            # multipass is internal to each NVENC picture, with a 32-frame lookahead.
            encoder=['-c:v','h264_nvenc','-preset','p7','-tune','hq','-rc','vbr','-cq',str(a.crf),
                '-b:v',str(int(rate*850000)),'-multipass','fullres','-rc-lookahead','32',
                '-spatial-aq','1','-aq-strength','7','-temporal-aq','1','-forced-idr','1']
        cmd=['ffmpeg','-y','-v','error','-nostdin','-xerror','-filter_threads',str(min(6,a.threads)),
             '-threads',str(min(4,a.threads)),'-f','concat','-safe','1','-i',f.name,*sound_in,
             '-map','0:v:0',*sound_map,'-map_metadata','-1','-vf',','.join(ops),
             *encoder,'-threads',str(a.threads),
             '-g','120','-keyint_min','1','-maxrate',str(rate)+'M','-bufsize',str(rate*2)+'M',
             '-force_key_frames',keyframes,'-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709',
             '-color_trc','bt709','-color_primaries','bt709','-video_track_timescale','60000',
             '-r:v','60','-vsync','cfr','-c:a','copy','-movflags','+faststart','-metadata','title=NULL//DIVINITY · '+title,
             '-metadata','comment=In-engine first-person gameplay at 60 fps • WebGL 2',
             '-progress','pipe:1','-nostats',str(partial)]
        proc=sp.Popen(cmd,stdout=sp.PIPE,text=True)
        last=-1
        for line in proc.stdout:
            if line.startswith('frame='):
                k=int(line.split('=')[1])
                if k-last>=240 or k==n:
                    print('Frames',k,'/',n,'elapsed',round(time.monotonic()-start,2),'seconds',flush=True)
                    last=k
        if proc.wait():raise RuntimeError('Encoder failed')
    v=probe(partial)
    check(v['video'])
    assert int(v['video']['nb_frames'])==n and (v['video']['width'],v['video']['height'])==(width,height)
    if not a.picture_only:assert abs(float(v['audio']['duration'])-n/60)<.002
    assert partial.stat().st_size<2**31
    # Check every PTS and the keyframes independently of the frame counter.
    packets=json.loads(sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_packets',
        '-show_entries','packet=pts,flags','-of','json',str(partial)]))['packets']
    assert sorted(s['pts'] for s in packets)==list(range(0,n*1000,1000))
    keys={s['pts'] for s in packets if 'K' in s['flags']}
    assert all(c['offset']*1000 in keys for c in edit)
    summary=dict(name=out.name,frames=n,duration=n/60,sources=report,scoreSHA256=None if a.picture_only else digest(a.score),
        sha256=digest(partial),bytes=partial.stat().st_size,width=width,height=height,peakRate=rate,
        encoder=encoder[1],quality=a.crf,preset=encoder[3],encodeTimeSeconds=round(time.monotonic()-start,3))
    partial.replace(out)
    out.with_suffix('.conform.json').write_text(json.dumps(summary,indent=2)+'\n')
    if a.checks:
        for label,index in [('open',0),('middle',n//2),('end',n-1)]:
            sp.run(['ffmpeg','-v','error','-y','-ss','%.9f'%(index/60),'-i',str(out),
                '-frames:v','1','-vf','scale=min(1920\\,iw):-2:flags=lanczos','-q:v','1',
                str(out.with_name(out.stem+'-'+label+'.jpg'))],check=True)
    print('FINISHED',out,n,summary['bytes'],summary['sha256'],flush=True)
if __name__=='__main__':main()
