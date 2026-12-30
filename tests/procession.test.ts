import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Game,RELIC} from '../src/game'
import type {Effects} from '../src/fx'
import type {Shared} from '../src/sky'
import {Procession} from '../src/procession'
import {V} from '../src/math'

function arrival(){
  const g=new Game()
  g.start()
  g.stage=8;g.entered=g.now;g.now+=9
  g.pos.set(0,4,-52)
  const scene=new Procession(new T.ShaderMaterial(),{uMotion:{value:1}} as Shared)
  const mat=new T.Matrix4()
  const sample=()=>{
    let light=0,points=0
    const effects={
      point:(p:T.Vector3,_:T.Vector3,w:number,e:number)=>{
        assert.ok(Number.isFinite(p.lengthSq()+w+e)&&e>=0)
        light+=e;points++
      },
      line:(a:T.Vector3,b:T.Vector3)=>{
        assert.ok(Number.isFinite(a.lengthSq()+b.lengthSq()))
      }
    } as unknown as Effects
    scene.update(g,effects)
    const seats=Array.from({length:scene.fleet.count},(_,i)=>{
      scene.fleet.getMatrixAt(i,mat)
      assert.ok(mat.elements.every(Number.isFinite))
      return V().setFromMatrixPosition(mat)
    })
    return {seats,points,light,aster:scene.aster.position.clone()}
  }
  return {g,scene,sample}
}

test('Only the surviving families appear beside Aster, even for an odd manifest',()=>{
  const {g,scene,sample}=arrival()
  for(const count of [2048,1434,1693,1,0]){
    g.journey.rescued=count
    const {seats,points}=sample()
    assert.equal(seats.length,count)
    assert.equal(scene.root.visible,count>0)
    assert.equal(g.journey.rescued,count)
    if(!count){
      assert.equal(points,0)
      continue
    }
    assert.ok(scene.aster.visible&&scene.aster.parent===scene.root)
    assert.equal(seats.filter(p=>p.x<0).length,Math.ceil(count/2))
    for(const p of seats){
      assert.ok(p.y> -19.6&&p.z<g.pos.z)
      assert.ok(p.distanceTo(RELIC)>5)
      const depth=g.pos.z-p.z
      assert.ok(Math.hypot(p.x,p.y-RELIC.y)>.2*depth)
    }
  }
})

test('Interrupting the signal leaves ships in place, then the two wings part at dawn',()=>{
  const {g,scene,sample}=arrival()
  g.journey.rescued=2048
  const resting=sample()
  g.patience=5
  const lit=sample()
  assert.ok(lit.light>resting.light*2)
  g.patience=0
  const reset=sample()
  assert.deepEqual(reset,resting)
  g.patience=6.6
  g.stage=9;g.ended=g.now
  const dawn=sample()
  assert.deepEqual(dawn.seats,resting.seats)
  assert.deepEqual(dawn.aster,resting.aster)
  g.now+=6
  const flight=sample()
  assert.equal(flight.seats.length,g.journey.rescued)
  for(let i=0;i<flight.seats.length;i++){
    const a=dawn.seats[i],b=flight.seats[i]
    assert.ok(b.z<a.z&&b.y>a.y&&Math.abs(b.x)>Math.abs(a.x))
  }
  assert.ok(flight.aster.distanceTo(dawn.aster)>20)
  g.now+=20
  assert.equal(sample().points,0)
  assert.equal(scene.root.visible,false)
  assert.equal(g.journey.rescued,2048)
})
