// Run against the HTTP --test build. This never builds or rewrites web assets.
// QUICK=1 exercises direct starts. The default also flies the expansion in real time.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {build} from 'esbuild'
import {launch,openGame} from './browser.mjs'

const url=new URL(process.env.TEST_URL||'http://127.0.0.1:4173/')
for(const flag of ['core','original','preview','chapter'])assert(!url.searchParams.has(flag),'Expected the full game')
assert(['http:','https:'].includes(url.protocol),'Use the HTTP --test build')
url.searchParams.set('fixed','')
const quick=process.env.QUICK==='1',out=process.env.OUT||'/tmp/null-divinity-audio'
const scores={second:'spring',ocean:'strata',archive:'ledger',eater:'heart',morning:'east'}
const core=['vesper','awakening','resonance','interval','alloy','refuge','lastword','suit']
const start=Date.now()
const report={passed:false,startedUtc:new Date(start).toISOString(),url:url.href,quick,previews:{},errors:[]}

// Observe the browser's actual nodes and the MP3 provenance of decoded buffers.
// Weak keys let discarded scores and finished voices be collected as usual.
function observe(){
  const urls=new WeakMap(),names=new WeakMap(),routes=new WeakMap()
  const decoded=[],starts=[],delays=[],bad=[],connections=new WeakMap()
  const track=url=>new URL(url).pathname.split('/').at(-1).replace(/-[\w]+\.mp3$/,'')
  const bytes=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData
  Response.prototype.arrayBuffer=async function(...args){
    const data=await bytes.apply(this,args)
    if(this.url.endsWith('.mp3'))urls.set(data,track(this.url))
    return data
  }
  BaseAudioContext.prototype.decodeAudioData=function(data,...args){
    const id=urls.get(data),pending=decode.call(this,data,...args)
    pending.then(b=>{
      names.set(b,id)
      decoded.push({id,channels:b.numberOfChannels,hz:b.sampleRate,seconds:b.duration,frames:b.length})
    },e=>bad.push(id+' '+e))
    return pending
  }
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(to,...args){
    const result=connect.call(this,to,...args)
    if(!routes.has(this))routes.set(this,to)
    if(this instanceof DelayNode&&to instanceof StereoPannerNode)
      delays.push({seconds:this.delayTime.value,pan:to.pan.value})
    return result
  }
  // A sweeping panner starts with setValueAtTime and finishes with a ramp.
  for(const action of ['setValueAtTime','linearRampToValueAtTime']){
    const call=AudioParam.prototype[action]
    AudioParam.prototype[action]=function(value,at){
      const result=call.call(this,value,at)
      const pair=connections.get(this)||{}
      pair[action==='setValueAtTime'?'from':'to']={value,at}
      connections.set(this,pair)
      return result
    }
  }
  let gesture=false
  addEventListener('keydown',e=>{if(e.code==='Enter'&&e.isTrusted)gesture=true},true)
  const begin=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(when=0,offset=0,len){
    const b=this.buffer,s=window.lab?.sound
    const rec={id:names.get(b),when,offset,len,rate:this.playbackRate.value,loop:this.loop,pan:0}
    if(!b||offset<0||offset+(len||0)>b.duration+.001)bad.push('Reel window '+JSON.stringify(rec))
    for(let n=routes.get(this);n&&n!==s?.master&&n!==s?.hull?.filter;n=routes.get(n)){
      if(n instanceof StereoPannerNode){
        const ramp=connections.get(n.pan)
        rec.pan=ramp?.from?.value??n.pan.value
        rec.endPan=ramp?.to?.value
        rec.hull=routes.get(n)===s?.hull?.filter
      }
      if(n instanceof BiquadFilterNode)rec.lowpass=n.frequency.value
    }
    starts.push(rec)
    return begin.apply(this,arguments)
  }
  let meters,limiter
  function attach(){
    const s=lab.sound,c=s.context
    limiter=routes.get(s.master)
    if(!(limiter instanceof DynamicsCompressorNode)||routes.get(limiter)!==c.destination)
      throw Error('Missing live destination compressor')
    const split=c.createChannelSplitter(2)
    limiter.connect(split)
    meters=[split,split,s.music].map((input,i)=>{
      const meter=c.createAnalyser()
      meter.fftSize=2048
      input.connect(meter,i===1?1:0)
      return {meter,data:new Float32Array(meter.fftSize)}
    })
    return {gesture,hz:c.sampleRate,channels:c.destination.channelCount,delays,
      threshold:limiter.threshold.value,ratio:limiter.ratio.value}
  }
  const round=n=>+n.toFixed(6)
  function measure(){
    let n=0,reduction=0,last=-1,over=0,quiet=0,maximumQuiet=0
    const rms=[0,0,0],peaks=[0,0,0]
    return {
      read(){
        const t=limiter.context.currentTime
        if(t-last<.032)return
        n++;last=t
        reduction=Math.min(reduction,limiter.reduction)
        let audible=false
        for(const [j,{meter,data}] of meters.entries()){
          meter.getFloatTimeDomainData(data)
          let sum=0,peak=0
          for(const v of data){sum+=v*v;peak=Math.max(peak,Math.abs(v))}
          if(!Number.isFinite(sum))throw Error('Non-finite PCM')
          if(j<2&&peak>1)over++
          if(j<2&&peak>.00001)audible=true
          rms[j]+=sum/data.length
          peaks[j]=Math.max(peaks[j],peak)
        }
        quiet=audible?0:quiet+1
        maximumQuiet=Math.max(maximumQuiet,quiet)
      },
      result:()=>({windows:n,reduction:round(reduction),over,maxQuietWindows:maximumQuiet,
        rms:rms.map(v=>round(Math.sqrt(v/Math.max(1,n)))),peak:peaks.map(round)})
    }
  }
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  function cache(){
    const s=lab.sound,list=[]
    let pcmBytes=0
    s.clips.forEach((b,i)=>{
      pcmBytes+=b.length*b.numberOfChannels*4
      if(i>=6&&i<=11||i>=14&&i<=18)list.push(names.get(b))
    })
    return {scores:list,pcmBytes}
  }
  function status(){
    const s=lab.sound,b=s.bed
    return {realm:lab.game.mission?.id??'home',area:s.entry.area,active:lab.game.active,muted:s.muted,
      state:s.context?.state,failed:s.failed,score:names.get(b?.s.buffer),loop:b?.s.loop,playing:s.sources.has(b?.s),
      contextTime:s.context?.currentTime,master:s.master?.gain.value,medium:s.medium,pressure:s.pressure,
      mode:lab.game.mode,cutoff:s.filter?.frequency.value,music:s.music?.gain.value,
      ...cache(),loading:s.loading.size,clips:s.clips.filter(Boolean).map(b=>names.get(b)).filter(Boolean)}
  }
  async function sample(ms){
    const meter=measure(),end=performance.now()+ms
    do{meter.read();await wait(35)}while(performance.now()<end)
    return {...status(),...meter.result()}
  }
  // Run every simulation tick and dispatch with the original Web Audio clock.
  // Avoid a software WebGL render loop competing with the audio device.
  let timer,progress,failed
  function fly(){
    const {game:g,sound:s,controls}=lab,c=s.context,pilot=new window.ThroughFlight()
    const since=c.currentTime,entries=[],fades=[],events={},spatial=[],folds=[]
    // An audio quantum can elapse while the main thread dispatches a tick.
    // Observe the engine's actual clock read and source range for each cue.
    // Pass every call through unchanged, including the time returned by Web Audio.
    const stamp=new WeakMap(),signal=s.signal,clock=Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'currentTime').get
    let tracing
    Object.defineProperty(c,'currentTime',{configurable:true,get(){
      const t=clock.call(this)
      if(tracing)tracing.t??=t
      return t
    }})
    s.signal=function(cue,...args){
      const prior=tracing,record={first:starts.length,wet:s.medium.wet}
      stamp.set(cue,record)
      tracing=record
      try{return signal.call(this,cue,...args)}
      finally{record.end=starts.length;tracing=prior}
    }
    function detach(){delete c.currentTime;s.signal=signal}
    let frame=0,prev,part,meter,maxLag=0,maxSources=0,maxPCM=0,current,fade,done=false
    function update(){
      if(!g.active||lab.game!==g||c.state!=='running'||s.failed)throw Error('Lost the running game or sound')
      const n=Math.floor((c.currentTime-since)*60)
      maxLag=Math.max(maxLag,(n-frame)/60)
      while(frame<n&&!done){
        pilot.tick(g,1/60,controls)
        lab.tick(1/60,false)
        const id=g.mission.id
        const cues=g.cues.slice(),at=c.currentTime
        lab.dispatch()
        if(id!==prev){
          if(part)part.mix=meter.result()
          meter=measure()
          part={id,t:round(frame/60),bed:names.get(s.bed?.s.buffer),minCutoff:Infinity,maxCutoff:0,
            maxRoom:0,maxWet:0,stasisCutoff:Infinity,minMusic:1,maxMusic:0,maxReturn:0,steady:[]}
          entries.push(part)
          if(current)fade={from:names.get(current.s.buffer),to:part.bed,t:at,previous:current,overlap:false}
          current=s.bed;prev=id
        }
        for(const cue of cues){
          const k=cue.kind
          events[k]=(events[k]??0)+1
          if(k==='fold')folds.push({from:id,area:cue.value,t:at,peak:[]})
          if(!['ebb','membrane','hinge','loan','hit','dawn','shore','enemy','watch'].includes(k))continue
          const {t,first,end,wet}=stamp.get(cue)
          if(!Number.isFinite(t))throw Error('Missing schedule clock for '+k)
          const selection=starts.slice(first,end).filter(x=>{
            const o=x.offset
            return k==='ebb'?o===66.03:k==='membrane'?o===30.12:k==='hinge'?o===12.07:k==='loan'?o===9.04&&x.len===1.37:
              k==='hit'?o===24.49:k==='dawn'?o===66.09:k==='shore'?o===66.01:k==='enemy'?o===59.976:!x.id&&!x.loop
          })
          if(!selection.length&&k!=='watch')bad.push('No layer for '+k+' at '+frame)
          if(!selection.length)continue
          const {pan=0,rear=0,distance=0,doppler=0}=cue
          const layer=selection[0]
          spatial.push({id,k,frame,pan,rear,distance,doppler,wet,layer,latency:layer.when-t,dispatchLag:t-at,
            echo:k==='hit'&&selection[1]?selection[1].when-layer.when:undefined})
        }
        frame++
        done=id==='morning'&&g.mission.complete
        if(frame>60*600)throw Error('Flight stalled in '+id)
      }
      meter?.read()
      if(!part)return
      const h=s.hull,cf=h.filter.frequency.value,gain=s.music.gain.value
      // The first few tenths of a second carry the old room's release tail.
      if(frame/60-part.t>.95){
        part.minCutoff=Math.min(part.minCutoff,cf)
        part.maxCutoff=Math.max(part.maxCutoff,cf)
        part.maxRoom=Math.max(part.maxRoom,s.medium.room)
        part.maxWet=Math.max(part.maxWet,s.medium.wet)
        part.maxReturn=Math.max(part.maxReturn,h.late.gain.value)
      }
      part.stasisCutoff=Math.min(part.stasisCutoff,s.filter.frequency.value)
      part.minMusic=Math.min(part.minMusic,gain)
      part.maxMusic=Math.max(part.maxMusic,gain)
      maxSources=Math.max(maxSources,s.sources.size)
      const cacheNow=cache()
      maxPCM=Math.max(maxPCM,cacheNow.pcmBytes)
      if(cacheNow.scores.length>2)throw Error('Too many decoded scores')
      if(g.journey.crossing){
        const fold=folds.at(-1)
        if(fold&&cacheNow.scores.length>fold.peak.length)fold.peak=cacheNow.scores
      }else if(!part.steady.length&&frame/60-part.t>3.3)part.steady=cacheNow.scores
      if(fade){
        const old=fade.previous,a=old.g.gain.value,b=current.g.gain.value
        if(a>.02&&b>.02&&s.sources.has(old.s)&&s.sources.has(current.s))fade.overlap=true
        if(c.currentTime-fade.t>3.25){
          fades.push({from:fade.from,to:fade.to,overlap:fade.overlap,retired:!s.sources.has(old.s),
            oldGain:a,newGain:b,active:names.get(s.bed?.s.buffer)})
          fade=null
        }
      }
      if(done){
        part.mix=meter.result()
        detach()
        clearInterval(timer)
      }
    }
    timer=setInterval(()=>{
      try{update()}catch(e){detach();failed=String(e.stack||e);clearInterval(timer)}
    },12)
    progress=()=>({frame,mission:prev,done,failed,details:done||failed?
      {entries,fades,events,folds,spatial,maxSources,maxPCM,maxLag,frame,deaths:g.deaths,mortal:g.mortal}:undefined})
  }
  window.audit={attach,sample,status,fly,progress:()=>progress(),decoded,bad,starts}
}

const browser=await launch()
let page
try{
  const {p,errors}=await openGame(browser,{viewport:{width:840,height:520}},url.href,observe)
  page=p;report.errors=errors
  p.setDefaultTimeout(30000)
  assert(await p.evaluate(()=>!!window.lab&&!lab.sound.context&&!lab.game.active),'Expected an idle --test build with no AudioContext')
  const ready=async (id,settled=true)=>p.waitForFunction(([id,settled])=>{
    const a=audit.status()
    return a.state==='running'&&a.score===id&&(!settled||a.loading===0)
  },[id,settled],{polling:30})
  const tick=()=>p.evaluate(()=>{lab.tick(.18,false);lab.dispatch();lab.hud.update(lab.game,lab.camera)})
  const sample=ms=>p.evaluate(t=>audit.sample(t),ms)
  const live=mix=>{
    assert.equal(mix.state,'running');assert(mix.active&&mix.loop&&mix.playing&&!mix.failed)
    assert(mix.windows>=2&&mix.rms[0]>0&&mix.rms[1]>0,'Silent channel '+JSON.stringify(mix))
  }
  async function pause(){
    await p.keyboard.press('p')
    await p.waitForFunction(()=>lab.hud.help&&lab.sound.context.state==='suspended')
  }
  async function preview(id){
    await pause()
    await p.selectOption('#previewList',id)
    await p.click('#previewGo')
    await tick()
  }
  await p.keyboard.press('Enter')
  await ready('vesper')
  await p.waitForFunction(()=>lab.sound.clips[6]&&lab.sound.loading.size===0)
  await tick()
  report.device=await p.evaluate(()=>audit.attach())
  assert(report.device.gesture&&report.device.channels>=2)
  assert.deepEqual(report.device.delays.map(d=>Math.round(d.seconds*1000)),[41,73,129,221])
  assert.deepEqual(report.device.delays.map(d=>Math.sign(d.pan)),[1,-1,1,-1])
  report.opening=await sample(520)
  live(report.opening)
  assert.deepEqual(report.opening.clips.toSorted(),[...core,'pelagos'].toSorted())
  assert(await p.evaluate(()=>audit.starts.some(x=>x.id==='awakening'&&!x.loop)))
  await p.keyboard.press('m')
  await p.waitForTimeout(400)
  report.muted=await sample(330)
  assert(report.muted.muted&&report.muted.master<.00001)
  assert(report.muted.peak[0]<.00001&&report.muted.peak[1]<.00001,'Mute leaked sound')
  await p.keyboard.press('m')
  await p.waitForTimeout(180)
  report.unmuted=await sample(350)
  live(report.unmuted)
  assert(!report.unmuted.muted&&report.unmuted.master>.8)
  console.log('Live Web Audio, opening and mute passed',report.device.hz,'Hz')

  // A browser can report suspended when a resume is already in flight.
  // Rapidly re-pause before that resume resolves, then verify the clock
  // stays suspended and its sample position stops changing.
  report.rapidPauses=await p.evaluate(async()=>{
    const s=lab.sound,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
    const trials=[]
    for(const ms of [0,1,4,8,0,2,5,1]){
      s.suspend()
      await wait(85)
      s.resume()
      if(ms)await wait(ms)
      s.suspend()
      await wait(200)
      const t=s.context.currentTime
      await wait(75)
      trials.push([ms,s.context.state,s.context.currentTime-t])
      s.resume()
      await wait(120)
    }
    return trials
  })
  for(const [,state,elapsed] of report.rapidPauses){
    assert.equal(state,'suspended')
    assert.equal(elapsed,0)
  }
  await ready('vesper')
  console.log('Rapid pause and resume passed',report.rapidPauses.length)

  // Reproduce an obsolete HTTP score resolving after the next preview starts.
  let release
  const hold=new Promise(resolve=>{release=resolve}),path='**/strata-*.mp3'
  const late=async route=>{await hold;await route.continue()}
  await p.route(path,late)
  try{
    const request=p.waitForRequest(path)
    await preview('ocean');await request
    await preview('eater');await ready(scores.eater,false)
  }finally{release()}
  await p.waitForFunction(()=>lab.sound.loading.size===0)
  await p.unroute(path,late)
  report.afterLate=await p.evaluate(()=>audit.status())
  assert.deepEqual(report.afterLate.scores,['heart'])
  assert(await p.evaluate(()=>!audit.starts.some(x=>x.id==='strata')&&audit.decoded.some(x=>x.id==='strata')))
  await pause()
  const paused=await p.evaluate(()=>lab.sound.context.currentTime)
  await p.waitForTimeout(140)
  assert.equal(await p.evaluate(()=>lab.sound.context.currentTime),paused)
  await p.click('#restart')
  await tick();await ready('vesper')
  report.restored=await sample(330)
  live(report.restored)
  assert.deepEqual(report.restored.pressure,report.opening.pressure)
  assert.deepEqual(report.restored.medium,report.opening.medium)
  assert.deepEqual(report.restored.scores,[])
  console.log('Paused clock, late response, cache and restored acoustics passed')
  // Allow the opening to reach its first stasis. The second trip through the
  // guide must restore the spectral state without firing the one-shot again.
  await p.evaluate(()=>{lab.tick(3.85,false);lab.dispatch();lab.hud.update(lab.game,lab.camera)})
  await p.waitForFunction(()=>lab.sound.filter.frequency.value<390&&lab.sound.music.gain.value<.18)
  const frozen=await p.evaluate(()=>audit.status())
  assert.equal(frozen.mode,1)
  await preview('archive');await ready(scores.archive)
  await p.waitForFunction(()=>lab.sound.filter.frequency.value>18000&&lab.sound.music.gain.value>.4)
  const countStops=()=>p.evaluate(()=>audit.starts.filter(x=>x.id==='resonance'&&x.offset===4.012&&x.len===1.8).length)
  const before=await countStops()
  await pause();await p.click('#restart')
  await tick();await ready('vesper')
  report.restoredInStasis=await sample(450)
  assert.equal(report.restoredInStasis.mode,1)
  assert(Math.abs(report.restoredInStasis.cutoff-380)<10&&Math.abs(report.restoredInStasis.music-.165)<.015,
    'Returning from preview lost the active stasis filter')
  assert(before>0&&await countStops()===before,'Returning to flight replayed stasis')
  console.log('Stasis filter and return without duplicate cue passed')
  for(const id of ['ocean','archive','eater','morning','second']){
    await preview(id);await ready(scores[id])
    const mix=report.previews[id]=await sample(600)
    live(mix)
    assert.equal(mix.realm,id)
    assert.equal(mix.area,7+Object.keys(scores).indexOf(id))
    assert.deepEqual(mix.scores,[scores[id]])
    console.log(id,mix.score,mix.rms)
  }
  if(!quick){
    const helper=await build({stdin:{contents:"import {ThroughFlight} from './tools/whole-pilot';window.ThroughFlight=ThroughFlight",
      resolveDir:process.cwd()},bundle:true,write:false,target:'es2021',loader:{'.mesh':'binary'}})
    await p.addScriptTag({content:helper.outputFiles[0].text})
    await p.evaluate(()=>audit.fly())
    let previous=''
    for(;;){
      await p.waitForTimeout(1400)
      const step=await p.evaluate(()=>audit.progress())
      if(step.mission!==previous){
        console.log('60 Hz flight',step.mission,Math.round(step.frame/60)+'s')
        previous=step.mission
      }
      if(step.details)report.flight=step.details
      if(step.failed)throw Error(step.failed)
      if(step.done)break
      if(Date.now()-start>810000)throw Error('Flight exceeded 13.5 minutes')
    }
  }
  Object.assign(report,await p.evaluate(()=>({decoded:audit.decoded,bad:audit.bad,sourcesStarted:audit.starts.length})))
  for(const id of [...core,'pelagos',...Object.values(scores)])
    assert(report.decoded.some(b=>b.id===id&&b.channels>0&&b.hz===report.device.hz&&b.seconds>1),'Decode failed '+id)
  assert.deepEqual(errors,[])
  assert.deepEqual(report.bad,[])
  if(!quick){
    const f=report.flight
    assert.deepEqual(f.entries.map(x=>x.id),Object.keys(scores))
    assert.equal(f.fades.length,4);assert.equal(f.folds.length,4)
    for(const [i,entry] of f.entries.entries()){
      assert.equal(entry.bed,scores[entry.id])
      assert.deepEqual(entry.steady,[entry.bed])
      assert(entry.mix.rms.every(x=>x>0),'Silent music or channel in '+entry.id)
      assert(entry.mix.peak.slice(0,2).every(x=>x<=1),'Output over full scale in '+entry.id)
      if(i===0)continue
      const fade=f.fades[i-1]
      assert.deepEqual(f.folds[i-1].peak,[f.entries[i-1].bed,entry.bed])
      assert.equal(fade.from,f.entries[i-1].bed)
      assert.equal(fade.to,entry.bed);assert.equal(fade.active,entry.bed)
      assert(fade.overlap&&fade.retired&&fade.oldGain<.01&&fade.newGain>.5,'Crossfade '+entry.id)
    }
    const [,ocean,archive,eater,morning]=f.entries
    assert(ocean.maxWet>.97&&ocean.minCutoff<3000&&ocean.maxCutoff>18000&&ocean.maxReturn>.28)
    assert(archive.maxReturn>.42&&archive.maxRoom>.85)
    assert(eater.maxWet>.55&&eater.minCutoff<7000&&eater.maxCutoff>18000)
    assert(ocean.stasisCutoff<460&&ocean.minMusic<.2&&ocean.maxMusic>.4)
    assert(morning.maxMusic>.43&&morning.maxWet<.04&&morning.minCutoff>18000)
    const moving=f.spatial.filter(x=>x.distance>2&&['ebb','membrane','hinge','loan','hit','enemy'].includes(x.k))
    assert(moving.some(x=>x.pan<-.2)&&moving.some(x=>x.pan>.2)&&moving.some(x=>x.wet>.95))
    f.maxTimingError=0
    f.maxDispatchLag=Math.max(...moving.map(x=>x.dispatchLag))
    for(const x of moving){
      const a=x.layer,tag=x.k+' frame '+x.frame
      assert(a.hull&&Math.abs(a.pan-x.pan)<.001,tag+' pan')
      const error=Math.abs(x.latency-Math.min(.147,x.distance/(2240-772*x.wet)))
      f.maxTimingError=Math.max(f.maxTimingError,error)
      assert(error<.014,tag+' delay')
      const speed={ebb:.72,membrane:.65,hinge:.63,loan:.69,hit:1.72,enemy:.71}[x.k]
      assert(Math.abs(a.rate-speed*(1+x.doppler))<.001,tag+' Doppler')
      if(x.rear>.12)assert(Math.abs(a.lowpass-18700*Math.exp(-2.6*x.rear))<1,tag+' occlusion')
      if(x.k==='ebb'||x.k==='membrane')assert(Math.abs(a.endPan+x.pan)<.001,tag+' sweep')
      if(x.k==='hit')assert(Math.abs(x.echo-.105)<.001,tag+' reflection')
    }
    for(const key of ['loan','hinge','ebb','membrane','watch','hit','dawn'])assert(f.spatial.some(x=>x.k===key),key)
    assert.equal(f.deaths,0);assert(f.mortal)
  }
  report.passed=true
} catch(e){
  report.failure=String(e.stack||e)
  if(page)report.failureState=await page.evaluate(()=>({current:audit.status(),bad:audit.bad,decoded:audit.decoded})).catch(()=>null)
  throw e
}finally{
  await browser.close()
  report.wallSeconds=(Date.now()-start)/1000
  await mkdir(out,{recursive:true})
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  console.log(report.passed?'PASS':'FAIL',join(out,'report.json'))
}
