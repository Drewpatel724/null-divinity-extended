// Render one uninterrupted Penumbra reading with the game's own stereo effects.
// From the repository root, after node tools/build.mjs --test:
//   PICK=$(node -p "Array.from({length:672},(_,i)=>(i+1)/60).join(',')")
//   OUT=artifacts/read WIDTH=1280 TAKE=eclipse/sounding PILOT=openGate PICK="$PICK" node tools/eclipse/scout.mjs
//   node tools/eclipse/light-age.mjs artifacts/read artifacts/Light-Age.mp4
// For a sound-only rehearsal: node tools/eclipse/light-age.mjs --audio-only artifacts/Light-Age.wav
// Requires Chromium, FFmpeg (libx264), FFprobe and a new destination filename.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {constants} from 'node:fs'
import {copyFile,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {build} from 'esbuild'
import {launch} from '../browser.mjs'

const fps=60,n=672,rate=48000,samples=n*rate/fps
const [input,output]=process.argv.slice(2)
assert(input&&output,'Use a scout directory and a new output movie, or --audio-only and a WAV path')
const root=dirname(dirname(import.meta.dirname))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const ff=['-hide_banner','-nostdin','-xerror','-threads','2','-filter_threads','1']
const raw=['-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0']

async function replay(){
  // Preserve the game's reel indices without embedding or decoding score/voices.
  // Unused slots carry one silent PCM quantum. The score bus is also disconnected.
  const quiet=Buffer.alloc(44+256)
  quiet.write('RIFF');quiet.writeUInt32LE(quiet.length-8,4);quiet.write('WAVEfmt ',8)
  quiet.writeUInt32LE(16,16);quiet.writeUInt16LE(1,20);quiet.writeUInt16LE(1,22)
  quiet.writeUInt32LE(rate,24);quiet.writeUInt32LE(rate*2,28)
  quiet.writeUInt16LE(2,32);quiet.writeUInt16LE(16,34)
  quiet.write('data',36);quiet.writeUInt32LE(quiet.length-44,40)
  const bundle=await build({
    stdin:{resolveDir:root,contents:`
      import {Game} from './src/game'
      import {Soundscape} from './src/audio'
      import {preview,scoreEntry} from './src/chapters'
      import {createMission} from './src/voyage/penumbra/sim'
      import {openGate} from './tools/eclipse/sounding'
      window.flight={Game,Soundscape,preview,scoreEntry,createMission,openGate}
    `},loader:{'.mesh':'binary'},bundle:true,platform:'browser',write:false,
    plugins:[{name:'effects',setup(b){
      b.onLoad({filter:/\.mp3$/},async({path})=>{
        const keep=/[\\/](suit|resonance|alloy)\.mp3$/.test(path)
        const bytes=keep?await readFile(path):quiet
        return {loader:'js',contents:`export default 'data:audio/${keep?'mpeg':'wav'};base64,${bytes.toString('base64')}'`}
      })
    }}]
  })
  const browser=await launch()
  try{
    const page=await browser.newPage()
    await page.context().setOffline(true)
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    const {trace,events,age}=await page.evaluate(async({fps,n,rate,samples})=>{
      const {Game,Soundscape,preview,scoreEntry,createMission,openGate}=window.flight
      const g=new Game({penumbra:createMission})
      if(!preview(g,'penumbra'))throw Error('Preview unavailable')
      const pilot=openGate(),sound=new Soundscape(),trace=[],events=[]
      const ctx=new OfflineAudioContext(2,samples,rate)
      await sound.connect(ctx)
      sound.music.disconnect()
      sound.entry=scoreEntry(g)
      sound.launch(0)
      for(let i=0;i<n;i++){
        pilot.tick(g,1/fps)
        g.advance(1/fps)
        const time=i/fps
        for(const c of g.cues){
          if(c.kind==='awaken'||c.kind==='voice')continue
          sound.signal(c,c.pan??0,time)
          if(c.kind==='sonar'||c.kind==='watch')events.push({frame:i,kind:c.kind,value:c.value})
        }
        g.cues.length=0
        sound.penumbra(g,time)
        trace.push({j:i+1,x:g.pos.toArray().map(v=>v.toFixed(1)),
          dir:g.forward.toArray().map(v=>v.toFixed(3)),phase:g.mission.phase})
      }
      const audio=await ctx.startRendering(),l=audio.getChannelData(0),r=audio.getChannelData(1)
      window.chunk=(offset,length)=>{
        const block=new DataView(new ArrayBuffer(length*8))
        for(let i=0;i<length;i++){
          const j=offset+i
          // 12 ms in / 28 ms out. Preserve the first struck sound at 50 ms.
          const f=Math.min(1,j/(.012*rate),(samples-1-j)/(.028*rate))
          const level=.5-.5*Math.cos(f*Math.PI)
          block.setFloat32(i*8,l[j]*level,true)
          block.setFloat32(i*8+4,r[j]*level,true)
        }
        const bytes=new Uint8Array(block.buffer)
        let binary=''
        for(let j=0;j<bytes.length;j+=16384)binary+=String.fromCharCode(...bytes.subarray(j,j+16384))
        return btoa(binary)
      }
      return {trace,events,age:g.mission.sounding.target}
    },{fps,n,rate,samples})
    assert.equal(events.find(c=>c.kind==='sonar')?.frame,3)
    assert(Math.abs(age-13.47)<.03)
    assert(events.some(c=>c.kind==='watch'&&c.value===1&&Math.abs(c.frame-3-age*fps/4)<=1))
    const parts=[]
    for(let i=0;i<samples;i+=96000){
      const data=await page.evaluate(([j,k])=>window.chunk(j,k),[i,Math.min(96000,samples-i)])
      parts.push(Buffer.from(data,'base64'))
    }
    const pcm=Buffer.concat(parts)
    assert.equal(pcm.length,samples*8)
    console.log({age,events,samples,pcmSHA256:hash(pcm)})
    return {trace,pcm}
  }finally{await browser.close()}
}

function loudness(args,input){
  const p=spawn('ffmpeg',[...ff,...args,'-vn','-af','ebur128=peak=true:framelog=verbose','-f','null','-'])
  let log=''
  p.stderr.setEncoding('utf8').on('data',s=>log+=s)
  p.stdin.end(input)
  return once(p,'close').then(([code])=>{
    assert.equal(code,0,log.slice(-800))
    const summary=log.split('Summary:').at(-1)
    const integrated=Number(summary.match(/I:\s+([-\d.]+) LUFS/)?.[1])
    const peak=Number(summary.match(/Peak:\s+([-\d.]+) dBFS/)?.[1])
    assert(Number.isFinite(integrated)&&integrated>-65&&Number.isFinite(peak),summary)
    return {integrated,peak}
  })
}

await mkdir(dirname(resolve(output)),{recursive:true})
const {trace,pcm}=await replay()
const meter=await loudness(raw,pcm)
// One static gain for all cues, no dynamics processing beyond the suit's own graph.
const gain=Math.min(-17-meter.integrated,-2-meter.peak)
const level='volume='+gain.toFixed(2)+'dB'
console.log({meter,level})
if(input==='--audio-only'){
  execFileSync('ffmpeg',[...ff,'-v','error','-n',...raw,'-af',level,'-c:a','pcm_f32le',output],{input:pcm})
  console.log(await loudness(['-i',output]))
}else{
  await encode()
}

// Decimal names from scout.mjs must be read in simulation order. Never let a
// lexicographic file listing or a wall clock choose presentation timestamps.
async function encode(){
  const manifest=JSON.parse(await readFile(join(input,'penumbra-frames.json'),'utf8'))
  assert.equal(manifest.length,n)
  const folder=await mkdtemp(join(tmpdir(),'light-age-'))
  try{
    const tmp=join(folder,'movie.mp4')
    const source=new Set()
    async function* frames(){
      for(const [i,frame] of manifest.entries()){
        const {t,j,x,dir,phase}=frame
        assert.equal(t,(i+1)/fps)
        assert.deepEqual({j,x,dir,phase},trace[i],'Different flight at frame '+j)
        const bytes=await readFile(join(input,String(t)+'.jpg'))
        assert.equal(bytes.readUInt16BE(0),0xffd8)
        assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9)
        const key=hash(bytes)
        assert(!source.has(key),'Duplicate JPEG at frame '+j)
        source.add(key)
        yield bytes
      }
    }
    // The browser's JPEG is full-range JFIF. Only convert its YUV matrix
    // and range for standard BT.709 video. No retiming or picture effects.
    await writeFile(join(folder,'sound.f32'),pcm)
    const p=spawn('ffmpeg',[...ff,'-v','error','-n',
      '-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
      ...raw.slice(0,-1),'sound.f32','-map','0:v','-map','1:a',
      '-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,'+
        'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709',
      '-c:v','libx264','-threads:v','2','-preset','medium','-crf','15','-profile:v','high',
      '-fps_mode','passthrough','-colorspace','bt709','-color_primaries','bt709',
      '-color_trc','bt709','-color_range','tv','-movie_timescale','60000','-video_track_timescale','60000',
      '-c:a','aac','-threads:a','1','-b:a','256k','-af',level,
      '-metadata','title=NULL//DIVINITY · Light Age',
      '-metadata','comment=Penumbra | E to read light | Continuous WebGL 2 gameplay with in-game stereo effects',
      '-movflags','+faststart',tmp],{cwd:folder,stdio:['pipe','ignore','inherit']})
    const [[code]]=await Promise.all([once(p,'close'),pipeline(frames(),p.stdin)])
    assert.equal(code,0,'Video encoder failed')
    assert.equal(source.size,n)
    await verify(tmp,folder)
    await copyFile(tmp,output,constants.COPYFILE_EXCL)
    console.log(output,'SHA-256',hash(await readFile(output)))
  }finally{await rm(folder,{recursive:true,force:true})}
}

async function verify(path,folder){
  const streams=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',path])).streams
  assert.equal(streams.length,2)
  const [v,a]=streams
  assert.deepEqual([v.codec_name,v.pix_fmt,v.width,v.height,v.avg_frame_rate,v.r_frame_rate],
    ['h264','yuv420p',1280,720,'60/1','60/1'])
  assert.deepEqual([v.time_base,v.duration_ts,v.start_pts,+v.nb_frames],['1/60000',n*1000,0,n])
  assert.deepEqual([v.color_range,v.color_space,v.color_primaries,v.color_transfer],['tv','bt709','bt709','bt709'])
  assert.deepEqual([a.codec_name,a.channels,a.time_base,a.duration_ts,a.start_pts],['aac',2,'1/48000',samples,0])
  const rows=execFileSync('ffmpeg',[...ff,'-v','error','-i',path,'-an',
    '-vf','signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG:file=luma.txt',
    '-threads:v','1','-fps_mode','passthrough','-f','framehash','-hash','sha256','-'],
    {cwd:folder,encoding:'utf8'}).trim().split('\n')
  assert(rows.includes('#tb 0: 1/60'))
  const pictures=rows.filter(x=>!x.startsWith('#')).map(x=>x.split(',').map(t=>t.trim()))
  assert.equal(pictures.length,n)
  for(const [i,row] of pictures.entries()){
    assert.equal(+row[2],i,'Timing gap at frame '+i)
    assert.equal(+row[3],1)
  }
  const distinct=new Set(pictures.map(p=>p[5])).size
  assert.equal(distinct,n,'Duplicate encoded frames')
  const values=await readFile(join(folder,'luma.txt'),'utf8')
  const luma=Array.from(values.matchAll(/YAVG=([\d.]+)/g),m=>Number(m[1]))
  assert.equal(luma.length,n)
  const minY=Math.min(...luma),maxY=Math.max(...luma)
  assert(minY>18&&maxY<234,'Blank frame detected')
  const meter=await loudness(['-i',path])
  assert(meter.peak<0,'Check audio headroom')
  console.log({distinct,minY,maxY,meter})
}
