import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AudioGate} from '../src/audio-gate'

function pendingClock(){
  let finish!:()=>void
  let stops=0
  const ctx={
    state:'suspended' as AudioContextState,
    resume(){return new Promise<void>(resolve=>{finish=()=>{ctx.state='running';resolve()}})},
    async suspend(){stops++;ctx.state='suspended'}
  }
  return {ctx,stops:()=>stops,finish:async()=>{finish();await Promise.resolve()}}
}

test('A pause during a pending preview resume keeps the audio clock stopped',async()=>{
  const {ctx,finish,stops}=pendingClock(),gate=new AudioGate()
  gate.play(ctx)
  gate.pause(ctx)
  assert.equal(ctx.state,'suspended')
  await finish()
  assert.equal(ctx.state,'suspended')
  assert.equal(stops(),2)
  gate.play(ctx)
  await finish()
  assert.equal(ctx.state,'running')
})

test('A delayed audio event does not undo a newer play or wake an interrupted browser',async()=>{
  const {ctx,finish,stops}=pendingClock(),gate=new AudioGate()
  let state!:()=>void
  const target=Object.assign(ctx,{addEventListener:(name:string,fn:()=>void)=>{if(name==='statechange')state=fn}})
  gate.watch(target as unknown as AudioContext)
  gate.pause(ctx)
  ctx.state='running'
  state()
  assert.equal(ctx.state,'suspended')
  gate.play(ctx)
  await finish()
  state()
  assert.equal(stops(),2)
  ctx.state='suspended'
  state()
  assert.equal(ctx.state,'suspended')
})
