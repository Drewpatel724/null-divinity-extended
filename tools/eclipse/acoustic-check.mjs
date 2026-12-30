// Offline level check in the game's actual Web Audio graph. Run from the
// repository root. The test bundle contains only the three dry effect reels
// and a short silent placeholder for every unrelated track.
import {build} from 'esbuild'
import {launch} from '../browser.mjs'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const silence=Buffer.alloc(44+512)
silence.write('RIFF');silence.writeUInt32LE(silence.length-8,4);silence.write('WAVEfmt ',8)
silence.writeUInt32LE(16,16);silence.writeUInt16LE(1,20);silence.writeUInt16LE(1,22)
silence.writeUInt32LE(48000,24);silence.writeUInt32LE(96000,28)
silence.writeUInt16LE(2,32);silence.writeUInt16LE(16,34)
silence.write('data',36);silence.writeUInt32LE(silence.length-44,40)
const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import {Game} from './src/game'
    import {Soundscape} from './src/audio'
    import {preview} from './src/chapters'
    import {createMission} from './src/voyage/penumbra/sim'
    import {createPilot} from './tools/penumbra-pilot'
    globalThis.lab={Game,Soundscape,preview,createMission,createPilot}
  `},
  loader:{'.mesh':'binary'},write:false,bundle:true,platform:'browser',
  plugins:[{name:'foley',setup(b){
    b.onLoad({filter:/\.mp3$/},async ({path})=>{
      const keep=/\/(suit|resonance|alloy)\.mp3$/.test(path)
      const bytes=keep?await readFile(path):silence
      return {loader:'js',contents:`export default 'data:audio/${keep?'mpeg':'wav'};base64,${bytes.toString('base64')}'`}
    })
  }}]
})
const browser=await launch()
try{
  const p=await browser.newPage()
  await p.context().setOffline(true)
  await p.addScriptTag({content:bundle.outputFiles[0].text})
  await p.evaluate(()=>{
    const button=document.createElement('button')
    button.textContent='Connect suit'
    document.body.append(button)
    button.onclick=()=>{
      const s=window.suit=new lab.Soundscape()
      s.entry={area:12,movement:0,opening:false}
      window.ready=s.begin()
    }
  })
  await p.click('button')
  const live=await p.evaluate(async()=>{
    await window.ready
    const s=window.suit,c=s.context
    const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
    const until=async condition=>{
      for(let i=0;i<250;i++){
        if(condition())return
        await delay(16)
      }
      throw Error('Audio transition timed out')
    }
    const {Game,preview,createMission}=lab
    const g=new Game({penumbra:createMission})
    preview(g,'penumbra')
    const m=g.mission
    m.phase=2;m.plunge=4;m.watchTime=m.approach.sample(4).proper*300/395
    s.penumbra(g)
    const source=s.transducer.source
    const meter=c.createAnalyser(),samples=new Float32Array(2048)
    s.master.connect(meter)
    const peak=()=>{
      meter.getFloatTimeDomainData(samples)
      return samples.reduce((r,x)=>Math.max(r,Math.abs(x)),0)
    }
    await until(()=>c.state==='running'&&peak()>.0001)
    s.suspend()
    await until(()=>c.state==='suspended')
    const stopped=c.currentTime
    await delay(60)
    const lag=c.currentTime-stopped
    s.resume()
    await until(()=>c.state==='running')
    s.toggle()
    await delay(310)
    const muted=peak()
    s.toggle()
    await until(()=>peak()>.0001)
    const restored=peak()
    s.telemetry(null)
    await until(()=>!s.sources.has(source))
    s.penumbra(g)
    const newSource=s.transducer.source
    s.stop()
    await until(()=>!s.sources.has(newSource))
    await c.close()
    return {lag,muted,restored,replaced:newSource!==source}
  })

  assert.ok(live.lag<.01&&live.muted<1e-5&&live.restored>.0001&&live.replaced)
  const report=await p.evaluate(async()=>{
    const {Game,Soundscape,preview,createMission,createPilot}=lab
    const g=new Game({penumbra:createMission})
    preview(g,'penumbra')
    const m=g.mission,pilot=createPilot(m)
    const fps=60,rate=48000,sensor=new Soundscape()
    const frames=[],events=[],phases=[],frozen=[]
    const peaks={call:[0,0],answer:[0,0],reply:[0,0],departure:[0,0],echo:[0,0]}
    for(let i=0;i<fps*140&&!m.complete;i++){
      pilot.tick(g,1/fps)
      g.advance(1/fps)
      const t=i/fps
      if(phases[m.phase]===undefined)phases[m.phase]=t
      if(m.phase>1&&g.mode===1)frozen.push(t)
      for(const cue of g.cues)if(cue.kind!=='voice'&&cue.kind!=='awaken')events.push([cue,t])
      g.cues.length=0
      sensor.penumbra(g)
      const r=sensor.readPenumbra(g)
      if(r)for(const k in peaks)if(r[k]>peaks[k][0])peaks[k]=[r[k],t]
      frames.push(r)
    }
    if(sensor.sources.size||!m.complete)throw Error('Unexpected start or incomplete trajectory')
    const duration=Math.ceil(frames.length/fps)+1
    const ranges={before:[0,phases[2]],dive:[phases[2]+2,phases[3]-1.5],
      split:[phases[3],phases[3]+.33],still:[frozen.at(-1)-.65,frozen.at(-1)-.1],
      climb:[phases[3]+3,phases[4]],blue:[phases[4]+.5,phases[4]+7],
      silence:[duration-1,duration],active:[phases[2],phases[6]+2],all:[0,duration]}
    for(const k in peaks)ranges[k]=[peaks[k][1]-.08,peaks[k][1]+.48]
    const render=async mode=>{
      const ctx=new OfflineAudioContext(2,rate*duration,rate),sound=new Soundscape()
      await sound.connect(ctx)
      sound.music.disconnect()
      sound.entry={area:12,movement:0,opening:false}
      if(mode==='isolated')delete sound.clips[13]
      sound.launch(0)
      if(mode!=='isolated')for(const [cue,t] of events)sound.signal(cue,cue.pan,t)
      if(mode!=='base')for(let i=0;i<frames.length;i++)sound.telemetry(frames[i],i/fps)
      const buffer=await ctx.startRendering()
      const l=buffer.getChannelData(0),r=buffer.getChannelData(1)
      const db=x=>Math.round(10*Math.log10(Math.max(x,1e-16))*10)/10
      const levels={}
      for(const [k,[start,end]] of Object.entries(ranges)){
        const a=Math.round(start*rate),b=Math.round(end*rate)
        let power=0,peak=0,left=0,right=0
        for(let i=a;i<b;i++){
          left+=l[i]*l[i];right+=r[i]*r[i]
          peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
        }
        power=(left+right)/(2*(b-a))
        levels[k]={rms:db(power),peak:db(peak*peak),pan:Math.round((right-left)/(left+right||1)*100)/100}
      }
      return levels
    }
    return {phases,peaks,duration,isolated:await render('isolated'),base:await render('base'),mix:await render('mix')}
  })
  console.log(JSON.stringify({live,...report},null,2))
  const {isolated,base,mix}=report
  for(const v of [isolated,base,mix])for(const k in v)assert.ok(Number.isFinite(v[k].rms))
  assert.ok(isolated.before.peak< -120&&isolated.silence.peak< -120&&isolated.still.peak< -95)
  assert.ok(isolated.call.rms> -60&&isolated.answer.rms> -60&&isolated.reply.rms> -66)
  assert.ok(isolated.active.rms<base.active.rms-6&&isolated.all.peak< -10)
  assert.ok(mix.active.rms<base.active.rms+1.4&&mix.all.peak<0)
}finally{await browser.close()}
