// Re-play a recorded event stream with exactly the game's own Web Audio
// graph, without having to record the speaker output of a real-time device.
// Example: node tools/reveal/foley.mjs artifacts/edition/flight.json artifacts/edition/suit.wav
import {launch,openGame} from '../browser.mjs'
import {open,readFile,mkdir} from 'node:fs/promises'
import {dirname} from 'node:path'
import assert from 'node:assert/strict'
const manifest=process.argv[2]||'artifacts/edition/flight.json'
const path=process.argv[3]||'artifacts/edition/suit.wav'
const data=JSON.parse(await readFile(manifest,'utf8'))
const foley=true
const rate=48000,frames=Math.round(rate*data.duration)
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
    }
    sound.entry.area=7
    sound.launch(0)
    let cut=0
    for(const cue of data.events){
      while(cut+1<data.shots.length&&data.shots[cut+1].offset<=cue.time*60+.00001)cut++
      const zone=7+['second','ocean','archive','eater','morning'].indexOf(data.shots[cut].id)
      sound.scene=zone+7
      sound.seated=zone===7||zone===11
      if(foley&&cue.kind==='voice')continue
      if(cue.kind==='awaken')sound.launch(cue.time)
      else sound.signal(cue,cue.pan,cue.time)
    }
    const sources=sound.sources.size
    const rendered=await context.startRendering()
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
