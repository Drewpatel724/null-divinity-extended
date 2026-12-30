"""Deterministic offscreen flight, with a separate uncaptured timing mode.

Run from the stage.mjs output folder. Requires Python Playwright, Chromium
and FFmpeg with libx264. Only localhost requests are allowed. A software
renderer is accepted only with --software. No game server is exposed.
"""
import tempfile
import argparse, base64, hashlib, io, json, math, os, re, shutil, subprocess as sp, threading, time, sys
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright

def arguments():
    p=argparse.ArgumentParser()
    p.add_argument('plan',choices=['probe','bench','film','sheet','test','stills'])
    p.add_argument('--software',action='store_true')
    p.add_argument('--browser',default=None)
    p.add_argument('--angle',default=os.getenv('ANGLE','gl-egl'))
    p.add_argument('--width',type=int,default=1920)
    p.add_argument('--height',type=int)
    p.add_argument('--out',default='out')
    p.add_argument('--shots')
    p.add_argument('--edit',default='cuts')
    p.add_argument('--threads',type=int,default=6)
    p.add_argument('--double',action='store_true')
    p.add_argument('--msaa',action='store_true')
    p.add_argument('--steps',type=int,default=120)
    p.add_argument('--warmup',type=int,default=30)
    p.add_argument('--prime',type=int,default=24)
    p.add_argument('--samples',type=int,default=4)
    p.add_argument('--direct',action='store_true',help='Drive headless Chromium from the page without DevTools')
    p.add_argument('--begin',type=int,default=0)
    p.add_argument('--limit',type=int,default=0)
    p.add_argument('--peak-mbps',type=int,default=0,help='Optional two-second encoder buffer cap in megabits per second')
    p.add_argument('--crf',type=int,default=12)
    p.add_argument('--preset',default='veryfast')
    p.add_argument('--extra',default='')
    p.add_argument('--no-sandbox',action='store_true')
    p.add_argument('--native',action='store_true')
    p.add_argument('--quality',default='cinematic')
    return p.parse_args()

a=arguments()
a.height=a.height or round(a.width*9/16)
a.browser=a.browser or shutil.which('chromium') or shutil.which('google-chrome') or shutil.which('chromium-browser')
out=Path(a.out)
out.mkdir(exist_ok=True,parents=True)
print('Recording',a.plan,a.width,a.height,a.quality,'in',out,flush=True)
cuts=json.loads(Path(a.edit+'.json').read_text())
marks=json.loads(Path(a.edit+'-marks.json').read_text())
if not a.shots:a.shots='1-'+str(len(cuts))
qt='&msaa' if a.msaa else ''
pictures=sorted(set(k for item in a.shots.split(',') for k in range(int(item.split('-')[0]),int(item.split('-')[-1])+1)))
assert all(0<i<=len(cuts) for i in pictures)
selected=[c for c in cuts if c['shot'] in pictures]
paths=['index.html','main.css','firmament.webp','drops.webp','air.webp','tide.webp','plasma.webp','swell.webp','shore.webp','shore-lights.webp','recorder.js','movie.js']
files={k:Path(k).read_bytes() for k in paths}
assert hashlib.sha256(files['firmament.webp']).hexdigest()=='c2a3b382f46d4d1b5a44cc40dad80d62cfeeb1d77581a276b33da2e627cf79c5'
fingerprints={k:hashlib.sha256(v).hexdigest() for k,v in files.items()}
encoder=None
expect=[0,0]
progress=0
epoch=time.monotonic()
failures=[]
result=[]
done=threading.Event()
def start_encoder(number,first):
    global encoder,expect
    assert encoder is None
    expect=[number,first]
    part=out/('take-%02d.partial.mp4'%number)
    # GLSL writes the display-referred image bottom up. One vertical row
    # flip, BT.709 matrix and chroma conversion. No grade or optical flow.
    encoder=sp.Popen(['ffmpeg','-y','-hide_banner','-loglevel','error','-nostdin',
        '-f','rawvideo','-pix_fmt','rgba','-video_size',f'{a.width}x{a.height}','-framerate','60',
        '-i','pipe:0','-vf','vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
        '-an','-pix_fmt','yuv420p','-c:v','libx264','-crf',str(a.crf),'-preset',a.preset,
        *(['-maxrate',f'{a.peak_mbps}M','-bufsize',f'{2*a.peak_mbps}M'] if a.peak_mbps else []),
        '-threads',str(a.threads),'-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-color_range','tv',
        '-video_track_timescale','60000','-g','120','-movflags','+faststart',str(part)],stdin=sp.PIPE)

def finish_encoder(number,count):
    global encoder
    if encoder is None:return
    encoder.stdin.close()
    assert encoder.wait(timeout=100)==0
    encoder=None
    part=out/('take-%02d.partial.mp4'%number)
    n=int(sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',str(part)]))
    assert n==count,(n,count)
    part.replace(out/('take-%02d.mp4'%number))

class Server(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*args):pass
    def send_bytes(self,b,content='text/plain'):
        self.send_response(200)
        self.send_header('Content-Type',content)
        self.send_header('Content-Length',str(len(b)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-eval'; connect-src 'self'")
        self.end_headers()
        if b:self.wfile.write(b)
    def do_GET(self):
        k=urlsplit(self.path).path[1:] or 'index.html'
        if k=='favicon.ico':return self.send_bytes(b'', 'image/x-icon')
        if k.endswith('.mp3'):return self.send_bytes(b'','audio/mpeg')
        if k not in files:
            print('Missing',k,flush=True)
            return self.send_error(404)
        return self.send_bytes(files[k],{'html':'text/html; charset=utf-8','css':'text/css','js':'text/javascript; charset=utf-8','webp':'image/webp'}[k.split('.')[-1]])
    def do_POST(self):
        global progress
        size=int(self.headers['Content-length'])
        if size<1 or size>32*1024**2:return self.send_error(400)
        b=self.rfile.read(size)
        if len(b)!=size:return self.send_error(400)
        if a.direct and self.path=='/finished':
            result.append(json.loads(b))
            self.send_bytes(b'')
            done.set()
            return
        if re.fullmatch(r'/picture/[0-9]{2}-[0-9]+\.png',self.path) and b[:4]==b'\x89PNG':
            image=out/self.path.split('/')[-1]
            image.write_bytes(b)
            print('Photograph',image,flush=True)
        elif re.fullmatch(r'/raw/\d+/\d+',self.path):
            shot,frame=map(int,self.path.split('/')[-2:])
            if len(b)!=a.width*a.height*4 or [shot,frame]!=expect or encoder is None:
                print('Bad frame',len(b),shot,frame,expect,flush=True)
                return self.send_error(409)
            encoder.stdin.write(b)
            expect[1]+=1
            progress+=1
            if progress%50==0 or progress==5:print('Frames',progress,'shot',shot,'elapsed',round(time.monotonic()-epoch,1),flush=True)
        else:return self.send_error(400)
        self.send_bytes(b'')

def report(name,data):
    f=out/(name+'.json')
    temp=f.with_suffix('.tmp')
    temp.write_text(json.dumps(data,indent=1)+'\n')
    temp.replace(f)

def candidate(pw):
    flags=['--disable-dev-shm-usage','--disable-features=Translate,MediaRouter,OptimizationHints','--disable-gpu-watchdog','--ignore-gpu-blocklist',
           '--disable-background-timer-throttling','--disable-backgrounding-occluded-windows',
           '--disable-renderer-backgrounding','--enable-webgl','--enable-gpu','--enable-precise-memory-info']
    env=dict(os.environ)
    if a.software:
        flags+=['--enable-unsafe-swiftshader']
        env.update(LIBGL_ALWAYS_SOFTWARE='1',EGL_PLATFORM='surfaceless')
    else:
        env.pop('LIBGL_ALWAYS_SOFTWARE',None)
        if a.angle not in ('gl','default'):env.update(EGL_PLATFORM='surfaceless')
        if a.angle=='vulkan':flags+=['--enable-features=Vulkan','--disable-vulkan-surface','--use-vulkan=native']
        flags+=['--disable-software-rasterizer']
    if not a.native:flags+=['--use-gl=angle','--use-angle='+a.angle]
    if a.no_sandbox:flags+=['--no-sandbox']
    if a.direct:
        locations=Path(os.environ.get('PLAYWRIGHT_BROWSERS_PATH','browser-cache')).glob('chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell')
        exe=a.browser or next(locations,None)
        if not exe:raise RuntimeError('Pass --browser or set PLAYWRIGHT_BROWSERS_PATH')
        return [str(exe),'--headless','--js-flags=--expose-gc','--disable-background-networking','--disk-cache-size=1','--no-first-run','--no-default-browser-check','--no-zygote','--disable-component-update',
            '--disable-sync','--mute-audio','--hide-scrollbars',f'--window-size={a.width},{a.height}','--force-device-scale-factor=1',*flags],env
    browser=pw.chromium.launch(executable_path=a.browser,headless=True,args=flags,env=env,timeout=60000)
    b=browser.new_context(viewport={'width':a.width,'height':a.height},device_scale_factor=1)
    return browser,b

def opening(context,id,mode):
    p=context.new_page()
    p.on('pageerror',lambda error:failures.append(str(error)[:1350]))
    p.on('console',lambda m:failures.append(m.text[:1450]) if m.type=='error' else None)
    p.set_default_timeout(122000)
    p.goto(origin+'/?fixed&take='+id+qt,wait_until='domcontentloaded')
    p.wait_for_function('!!window.lab || !!document.querySelector("#boot")?.textContent?.trim()')
    assert p.evaluate('!!window.lab'),failures
    p.add_script_tag(url=origin+'/recorder.js')
    device=p.evaluate('q=>window.board(q)',mode)
    assert device['id']==id
    if a.plan in ('film','test','stills'):assert (device['w'],device['h'])==(a.width,a.height),device
    print(json.dumps(device),flush=True)
    if not a.software and (not re.search('NVIDIA|AMD|Radeon|Intel|Apple',device['card'],re.I) or re.search('swiftshader|software|llvmpipe',device['card'],re.I)):
        raise RuntimeError('No hardware rendering. '+device['card'])
    if failures:raise RuntimeError(failures)
    return p,device
def automated():
    with sync_playwright() as pw:
        browser,context=candidate(pw)
        try:run(context)
        finally:browser.close()

def direct(ctx,chapter,config):
    args,env=ctx
    done.clear()
    result.clear()
    # A fresh, private process per shot. DevTools otherwise buffers network
    # request data and can exhaust the browser's blob quota after ~2 GiB.
    files['operate.js']=('const mode='+json.dumps(a.quality)+', opts='+json.dumps(config)+r""";
    (async()=>{
      let payload
      try {
        for(let i=0;!window.lab&&i<1200;i++)await new Promise(r=>setTimeout(r,50))
        const device=window.board(mode)
        const data=await window.cameraFlight.take(opts)
        payload={data,device}
      }catch(e){payload={error:String(e),stack:e.stack}}
      await fetch('/finished',{method:'POST',body:JSON.stringify(payload)})
    })()
    """).encode()
    # The platform's window decoration must not become part of the lens.
    files['surface.html']=(f'<!doctype html><style>*{{margin:0;border:0;overflow:hidden}}</style><iframe width="{a.width}" height="{a.height}" src="/?fixed&amp;take={chapter}{qt}"></iframe>').encode()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp, (out/('chromium-%02d.log'%config['shot'])).open('w') as log:
        proc=sp.Popen([*args,'--user-data-dir='+temp,origin+'/surface.html'],env=env,stdout=log,stderr=sp.STDOUT)
        try:
            start=time.monotonic()
            while not done.wait(.5):
                if proc.poll() is not None:raise RuntimeError('Chromium exited before final frame')
                frames=cuts[config['shot']-1]['end']-cuts[config['shot']-1]['start']
                # The recorder also draws the three seconds that will be
                # projected in the two mirrors before the first output frame.
                history=200 if chapter=='mirrors' else 0
                if time.monotonic()-start>max(180,(frames+history)*(12 if a.software else 8)):raise TimeoutError(chapter)
            response=result[0]
            if 'error' in response:raise RuntimeError(response)
            dev=response['device']
            print(json.dumps(dev),flush=True)
            assert dev['id']==chapter and (dev['w'],dev['h'])==(a.width,a.height),dev
            assert a.software or re.search('NVIDIA|AMD|Radeon|Intel|Apple',dev['card'],re.I),dev
            return response['data'],dev
        finally:
            proc.terminate()
            try:proc.wait(timeout=10)
            except sp.TimeoutExpired:
                proc.kill()
                proc.wait()

def run(ctx):
    if a.plan=='probe':
        p=ctx.new_page()
        data=p.evaluate("""()=>{const gl=document.createElement('canvas').getContext('webgl2');
        if(!gl)return {reason:'No WebGL 2'};
        const debug=gl.getExtension('WEBGL_debug_renderer_info');
        return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'hidden',
        api:gl.getParameter(gl.VERSION),extensions:gl.getSupportedExtensions()}}""")
        print(json.dumps(data),flush=True)
        report('probe-'+a.angle,data)
        if not a.software:assert 'NVIDIA' in data.get('renderer','')
        return
    stats={'hash':fingerprints,'plan':a.plan,'width':a.width,'height':a.height,'edit':a.edit,'double':a.double,'data':[]}
    name=a.plan+'-'+str(pictures[0])+'-'+str(pictures[-1])+'-'+a.quality
    for chapter in dict.fromkeys(c['id'] for c in selected):
        for c in [x for x in selected if x['id']==chapter]:
            if not a.direct:p,device=opening(ctx,chapter,a.quality)
            number=c['shot']
            if a.plan=='bench':
                rec=p.evaluate('x=>window.cameraFlight.run(x)',dict(at=c['start'],steps=a.steps,warmup=a.warmup,adapt=a.quality=='auto'))
                print('Timing',chapter,number,'fps',round(rec['fps'],2),'p95 ms',rec['ms']['p95'],'gpu',rec['gpu'],'end',rec['points'][-1],flush=True)
            else:
                step=1 if a.plan!='sheet' else max(1,(c['end']-c['start']-1)//max(1,a.samples-1))
                extra=[int(v) for v in a.extra.split(',') if v]
                config=dict(shot=number,cut=c,double=a.double,plan=a.plan,prime=a.prime,stride=step,begin=a.begin,limit=a.limit,extra=extra)
                if a.plan in ('film','test'):start_encoder(number,max(c['start'],a.begin))
                if a.direct:rec,device=direct(ctx,chapter,config)
                else:rec=p.evaluate('x=>window.cameraFlight.take(x)',config)
                if encoder is not None:finish_encoder(number,rec['end']-rec['first'])
                assert not failures,failures
                for sample in rec['traces']:
                    idx=0 if sample['frame']==c['start'] else 1 if sample['frame']==c['still'] else 2
                    if idx==2 and sample['frame']!=c['end']-1:continue
                    ref=marks[number-1][idx]
                    assert sample['chapter']==ref['chapter'] and sample['phase']==ref['phase'] and sample['mode']==ref['mode'] and sample['age']==ref['age'],(sample,ref)
                    assert sample['owner']==ref['owner'] and abs(sample['world']-ref['world'])<.001,(sample,ref)
                    assert math.dist(sample['xyz'],ref['xyz'])<.035 and math.dist(sample['aim'],ref['aim'])<.004,(sample,ref)
                print('Shot',number,c['title'],'frames',rec['wrote'],'seconds',round(rec['seconds'],2),'ms',rec['statistics']['mean'],flush=True)
                rec['device']=device
            stats['data'].append(rec)
            report(name,stats)
            if not a.direct:p.close()
    assert not failures,failures

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),Server)
    server.daemon_threads=True
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin='http://127.0.0.1:'+str(server.server_port)
    try:
        if a.direct:
            assert a.plan in ('test','film')
            files['index.html']=files['index.html'].replace(b'</body>', b'<script defer src="./recorder.js"></script><script defer src="./operate.js"></script></body>')
            run(candidate(None))
        else:
            automated()
    except Exception:
        print('Browser errors:',failures[:5],flush=True)
        raise
    finally:
        if encoder is not None:
            encoder.stdin.close()
            encoder.wait(timeout=50)
        server.shutdown()
    print('FINISHED',a.plan,progress,'frames',round(time.monotonic()-epoch,2),'s',flush=True)
