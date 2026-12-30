import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game'
import {V} from '../src/math'
import {preview,scoreEntry} from '../src/chapters'
import {propagation} from '../src/propagation'
import {extended} from '../src/voyage/route'
import {CENTRE,OUTER} from '../src/voyage/ocean/course'
import {plane} from '../src/voyage/eater/anatomy'
import {createPilot} from '../tools/ocean-pilot'

function enter(id:string){
  const g=new Game(extended)
  assert.ok(preview(g,id))
  return g
}
const close=(actual:number|undefined,expected:number)=>assert.ok(actual!==undefined&&Math.abs(actual-expected)<1e-6,
  String(actual)+' differs from '+expected)

test('A preview and its arrival cue ask for the same chapter music exactly once',()=>{
  for(const [i,id] of ['second','ocean','archive','eater','morning'].entries()){
    const g=enter(id)
    g.advance(.3)
    assert.deepEqual(scoreEntry(g),{area:7+i,movement:9,opening:false})
    assert.deepEqual(g.cues.filter(c=>c.kind==='arrive').map(c=>c.value),[7+i])
    assert.equal(g.cues.filter(c=>c.kind==='medium').length,1)
    assert.equal(g.cues.filter(c=>c.kind==='pressure').length,1)
    assert.ok(!g.cues.some(c=>c.kind==='voice'||c.kind==='awaken'))
  }
})

test('Suit telemetry republishes continuous sound after a preview without replaying one-shots',()=>{
  const g=enter('ocean')
  g.pos.copy(CENTRE).y+=OUTER-120
  g.surge=.7;g.strafe=-.8
  g.cues.length=0
  const sample=()=>{
    g.acoustics.update(g,1/60)
    return g.cues.splice(0)
  }
  const initial=sample()
  const mix=initial.filter(c=>c.kind==='pressure'||c.kind==='medium')
  assert.equal(mix.length,2)
  close(mix[0].room,.62)
  close(mix[0].value,1)
  close(mix[1].value,.385)
  close(mix[1].pan,-.264)
  assert.ok(initial.some(c=>c.kind==='breath'))
  assert.deepEqual(sample(),[])
  g.acoustics.invalidate()
  assert.deepEqual(sample(),mix)
  assert.deepEqual(sample(),[])
})

test('Water and gill boundaries have continuous absorption and reverb',()=>{
  const water=enter('ocean'),gills=enter('eater')
  let lastA=0,lastB=0
  for(let i=0;i<=100;i++){
    water.pos.copy(CENTRE).y+=OUTER+6-.12*i
    gills.pos.z=plane+38-.83*i
    const a=propagation(water),b=propagation(gills)
    assert.ok(a.absorption>=lastA&&a.absorption-lastA<.016)
    assert.ok(b.absorption>=lastB&&b.absorption-lastB<.011)
    close(a.room,.26+.36*a.absorption)
    close(b.room,.22+.67*b.absorption/.63)
    lastA=a.absorption;lastB=b.absorption
  }
  close(lastA,1);close(lastB,.63)
  assert.deepEqual(propagation(enter('archive')),{absorption:.15,room:.91})
  for(const id of ['second','morning'])assert.deepEqual(propagation(enter(id)),{absorption:.018,room:.18})
})

test('Spatial telemetry follows the listener, including a turned headset, and bounds Doppler',()=>{
  const g=new Game()
  g.vel.set(99,0,0)
  const source=g.pos.clone().add(V(30,0,40))
  g.cue('hinge',source)
  const right=g.cues.pop()!
  close(right.distance,50);close(right.pan,.86*.6);close(right.rear,.8);close(right.doppler,.15)
  g.spatial={front:V(0,0,1),right:V(-1,0,0),fire:V(1,0,0),grip:V(-1,0,0)}
  g.vel.set(-500,0,0)
  g.cue('hinge',source)
  const left=g.cues.pop()!
  close(left.pan,-.86*.6);close(left.rear,0);close(left.doppler,-.17)
  g.cue('membrane',g.pos)
  const near=g.cues.pop()!
  assert.deepEqual([near.distance,near.pan,near.rear,near.doppler],[undefined,undefined,undefined,undefined])
})

test('Each ocean boundary emits one local splash and changes the medium once',()=>{
  for(const hz of [20,60]){
    const g=enter('ocean'),pilot=createPilot(g.mission!)
    const edges:number[]=[],immersion:number[]=[],passes:number[]=[]
    for(let frame=0;frame<45*hz&&g.mission!.phase<3;frame++){
      pilot.tick(g,1/hz)
      g.advance(1/hz)
      for(const c of g.cues){
        if(c.kind==='medium'){
          const wet=c.value!
          close(c.room,.26+.36*wet)
          if(wet<.025||wet>.975){
            const state=Math.round(wet)
            if(immersion.at(-1)!==state)immersion.push(state)
          }
        }
        if(c.kind==='membrane'){
          assert.equal(c.distance,undefined)
          edges.push(c.value!)
          const splash=g.cues.filter(v=>v.kind==='ebb'&&v.time===c.time&&!v.distance)
          assert.equal(splash.length,1)
        }
        if(c.kind==='ebb'&&c.distance&&Math.abs(c.doppler??0)>.03)passes.push(Math.sign(c.doppler!))
      }
      g.cues.length=0
    }
    assert.deepEqual(edges,[.49,.28])
    assert.deepEqual(immersion,[0,1,0])
    assert.ok(passes.includes(1)&&passes.includes(-1))
  }
})
