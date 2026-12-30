"""Check complete shots against the edit decision list. No frame processing on the final movie."""
from pathlib import Path
import argparse,json,subprocess as sp,math
from PIL import Image,ImageDraw

p=argparse.ArgumentParser()
p.add_argument('folder',type=Path)
p.add_argument('--edit',default='cuts')
p.add_argument('--first',type=int,default=1)
p.add_argument('--last',type=int,default=54)
p.add_argument('--still',action='store_true',help='Use the original engine PNG, one per shot, rather than three decodes')
p.add_argument('--output',type=Path,default=Path('review'))
p.add_argument('--columns',type=int,default=3)
p.add_argument('--width',type=int,default=448)
p.add_argument('--gallery',action='store_true')
args=p.parse_args()
edit=json.loads(Path(args.edit+'.json').read_text())[args.first-1:args.last]
assert edit and args.width%16==0
out=args.output
out.mkdir(exist_ok=True)
w=args.width
h=w*9//16
cols=args.columns
rows=math.ceil(len(edit)*(1 if args.still else 3)/cols)
full=Image.new('RGB',(w*cols,(h+20)*rows),'#11141A')
draw=ImageDraw.Draw(full)
i=0
for c in edit:
    n=c['shot']
    k=c['still']-c['start']
    if args.still:
        src=args.folder/('%02d-%d.png'%(n,c['still']))
        frame=Image.open(src).convert('RGB')
        if args.gallery:
            frame.save(out/('%02d.jpg'%n),'JPEG',subsampling=0,quality=97)
        frames=[(k,frame.resize((w,h),Image.Resampling.LANCZOS))]
    else:
        src=args.folder/('take-%02d.mp4'%n)
        frames=[]
        for at in [0,k,c['end']-c['start']-1]:
            raw=sp.check_output(['ffmpeg','-v','error','-nostdin','-threads','2','-filter_threads','1','-ss','%.9f'%(at/60),
                 '-i',str(src),'-vf',f'scale={w}:{h}:flags=lanczos','-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'])
            frames.append((at,Image.frombytes('RGB',(w,h),raw)))
    for no,small in frames:
        x=(i%cols)*w
        y=(i//cols)*(h+20)
        full.paste(small,(x,y))
        draw.text((x+5,y+h+2),'%02d   /   %d     %s'%(n,no,c['title']),fill='#C1D5ED')
        i+=1
name=f"{args.first:02d}-{args.last:02d}"+('-still' if args.still else '')+'.jpg'
full.save(out/name,'JPEG',subsampling=0,quality=95)
print('Complete',out/name,i,full.size)
