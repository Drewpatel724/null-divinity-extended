// Re-play a recorded event stream with exactly the game's own Web Audio
// graph, without having to record the speaker output of a real-time device.
// Example: node tools/eclipse/foley.mjs artifacts/eclipse/reveal/flight.json artifacts/eclipse/reveal/suit.wav
// Append --campaign for an uncut playthrough with the game's score and voices.
import {launch,openGame} from '../browser.mjs'
import {open,readFile,mkdir} from 'node:fs/promises'
import {dirname} from 'node:path'
import assert from 'node:assert/strict'
const manifest=process.argv[2]||'artifacts/eclipse/reveal/flight.json'
const path=process.argv[3]||'artifacts/eclipse/reveal/suit.wav'
const data=JSON.parse(await readFile(manifest,'utf8'))
const foley=!process.argv.slice(4).includes('--campaign')
if(!foley){
  assert.equal(data.shots.length,1)
  assert.equal(data.shots[0].id,'campaign')
  assert.equal(data.shots[0].start,0)
  assert.equal(data.shots[0].keys[0].area,0)
  assert.ok(data.events.some(e=>e.kind==='arrive')&&data.events.some(e=>e.kind==='voice'))
}
const rate=48000,frames=Math.round(rate*data.duration)
if(!foley)assert.equal(frames,800*data.frames)
const b=await launch()
await mkdir(dirname(path),{recursive:true})
try{
  const {p,errors}=await openGame(b,{viewport:{width:400,height:225}})
  const info=await p.evaluate(async({data,rate,frames,foley})=>{
    const {sound}=lab
    const context=new OfflineAudioContext(2,frames,rate)
    await sound.connect(context)
    if(foley){
      sound.music.disconnect()
      sound.entry.opening=false
      sound.entry.area=data.shots[0].keys[0].area
    }else sound.entry={area:0,movement:0,opening:true}
    sound.launch(0)
    let cut=0
    function schedule(cue){
      // In a continuous campaign, arrive and horizon events drive the
      // live graph's own scene, seating and crossfades between movements.
      if(foley){
        while(cut+1<data.shots.length&&data.shots[cut+1].offset<=cue.time*60+.00001)cut++
        const zone=data.shots[cut].keys[0].area
        sound.scene=zone===12?11:zone>6?zone+7:zone?zone+5:0
        sound.seated=zone===7||zone===11
        if(cue.kind==='voice')return
      }
      if(cue.kind==='awaken')sound.launch(cue.time)
      else sound.signal(cue,cue.pan,cue.time)
    }
    // Pre-scheduling 18 minutes of individual sounds makes the browser
    // traverse thousands of silent nodes for every 128-sample quantum.
    // Feed each new group half a second early on the same continuous
    // context, keeping score playheads, filters and reverb tails intact.
    let sources=sound.sources.size,event=0,radio=0,rendering
    const span=foley?Infinity:12
    for(let until=span;;until+=span){
      const before=sound.sources.size
      while(event<data.events.length&&data.events[event].time<until)schedule(data.events[event++])
      while(radio<data.radio.length&&data.radio[radio].time<until){
        const {time,reading}=data.radio[radio++]
        sound.telemetry(reading,time)
      }
      sources+=sound.sources.size-before
      const pause=until<data.duration?context.suspend(until-.5):null
      if(!rendering)rendering=context.startRendering()
      else await context.resume()
      if(!pause)break
      await pause
    }
    const rendered=await rendering
    const left=rendered.getChannelData(0),right=rendered.getChannelData(1)
    window.chunk=(start,n)=>{
      const interleaved=new Float32Array(n*2)
      for(let i=0;i<n;i++){
        interleaved[i*2]=left[start+i]
        interleaved[i*2+1]=right[start+i]
      }
      const binary=new Uint8Array(interleaved.buffer)
      let string=''
      for(let j=0;j<binary.length;j+=16384)string+=String.fromCharCode(...binary.subarray(j,j+16384))
      return btoa(string)
    }
    return {sources,length:rendered.length,sampleRate:rendered.sampleRate}
  },{data,rate,frames,foley})
  console.log('Rendered through the game mix',info)
  assert.equal(info.length,frames)
  assert.ok(info.sources>3)
  const file=await open(path,'w')
  try{
    const hdr=Buffer.alloc(44)
    hdr.write('RIFF');hdr.writeUInt32LE(36+frames*8,4)
    hdr.write('WAVEfmt ',8);hdr.writeUInt32LE(16,16)
    hdr.writeUInt16LE(3,20);hdr.writeUInt16LE(2,22)
    hdr.writeUInt32LE(rate,24);hdr.writeUInt32LE(rate*8,28)
    hdr.writeUInt16LE(8,32);hdr.writeUInt16LE(32,34)
    hdr.write('data',36);hdr.writeUInt32LE(frames*8,40)
    await file.writeFile(hdr)
    for(let i=0;i<frames;i+=131072){
      const n=Math.min(131072,frames-i)
      const d=await p.evaluate(([start,n])=>window.chunk(start,n),[i,n])
      const bytes=Buffer.from(d,'base64')
      assert.equal(bytes.length,n*8)
      await file.writeFile(bytes)
    }
  }finally{await file.close()}
  assert.deepEqual(errors,[])
}finally{await b.close()}
