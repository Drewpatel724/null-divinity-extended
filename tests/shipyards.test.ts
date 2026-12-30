import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Cosmos} from '../src/cosmos'
import {Occlusion} from '../src/culling'
import {AIM_RATE} from '../src/flight'
import {Mat} from '../src/forge'
import {Game} from '../src/game'
import {hulls} from '../src/hulls'
import {V} from '../src/math'

const cosmos=new Cosmos(new T.ShaderMaterial())
const {yards,field}=cosmos
const bins=yards.root.children.filter((n):n is T.InstancedMesh=>n instanceof T.InstancedMesh&&!n.count)

function site(i:number,point:T.Vector3){
  const [o,l,q]=hulls[i]
  return point.clone().multiplyScalar(l).applyQuaternion(q).add(o)
}
function at(i:number,p:T.Vector3,heading?:T.Vector3){
  const g=new Game()
  g.recall(5);g.field=field
  g.pos.copy(site(i,p));g.prev.copy(g.pos)
  const n=heading?heading.clone().applyQuaternion(hulls[i][2]):g.objective.clone().sub(g.pos).normalize()
  g.look((Math.atan2(n.x,-n.z)-g.yaw)/AIM_RATE,(g.pitch-Math.asin(n.y))/AIM_RATE)
  return g
}

const approaches=[
  [V(.232,.026,-.131),V(-1,0,0),Mat.Steel],
  [V(0,-.22,.112),V(0,1,0),Mat.Steel],
  [V(.102,0,.61),V(0,0,-1),Mat.Dark],
  [V(0,0,-.61),V(0,0,1),Mat.Steel],
  [V(.404,.035,.119),V(-1,0,0),Mat.Steel]
] as const

test('each drive, pressure seal, berth, nose and radiator arrests a full-boost approach at its shot surface',()=>{
  for(const i of [2,4])for(const [origin,axis,metal] of approaches){
    const g=at(i,origin,axis)
    const hit=field.shoot(g.pos,g.forward,g.age,65)
    assert.ok(hit)
    assert.equal(hit.material,metal)
    assert.ok(hit.n.dot(g.forward)<-.89)
    g.input.forward=1;g.input.boost=true
    for(let j=0;j<60&&!g.cues.some(c=>c.kind==='impact');j++)g.advance(1/60)
    assert.ok(g.cues.some(c=>c.kind==='impact'))
    // Contact is measured perpendicular to the plate, even on a slant.
    assert.ok(Math.abs(g.pos.clone().sub(hit.p).dot(hit.n)-.69)<.09)
    g.input.forward=-1;g.advance(.44)
    assert.ok(g.pos.clone().sub(hit.p).dot(hit.n)>18)
  }
})

test('the flanks of all nine hulls permit uninterrupted manual flight past both sets of thermal leaves',()=>{
  for(let i=0;i<hulls.length;i++){
    const length=hulls[i][1]
    for(const s of [-1,1]){
      const g=at(i,V(.29*s,.021,-.363),V(0,0,1))
      assert.equal(field.shoot(g.pos,g.forward,g.age,.853*length),null)
      const start=g.pos.clone()
      g.input.forward=1;g.input.boost=true
      g.advance(.82*length/100+.28)
      assert.ok(!g.cues.some(c=>c.kind==='impact'))
      assert.ok(g.pos.clone().sub(start).dot(g.forward)>.83*length)
    }
  }
})

test('guidance recovers from inside the dorsal armour and the backing of a registry wall',()=>{
  for(const [i,start] of [
    [2,V(.09203248238357624,.04376333334293876,-.124081825313624)],
    [6,V(.13298285705458934,.031233852156972625,-.17200005642371252)]
  ] as const){
    const g=at(i,start)
    g.input.focus=true
    for(let j=0;j<420&&g.distance>26;j++)g.advance(.06)
    assert.ok(g.distance<=26,'stuck on hull '+(i+1))
  }
})

test('the free inspection head follows world time on both tiers and culling cannot alter the contact field',()=>{
  const camera=new T.PerspectiveCamera(66,16/9,.103,11000)
  const count=field.count,view=new Occlusion()
  view.register(cosmos.group)
  assert.equal(bins.length,4)
  assert.ok(!view.chunks.some(c=>bins.includes(c.mesh)))
  const stern=at(4,V(.102,0,.61),V(0,0,-1))
  const strike=()=>field.shoot(stern.pos,stern.forward,1,65)
  const original=strike()
  assert.ok(original)
  assert.ok(original.p.distanceTo(site(4,V(.102,0,.444)))<.001)
  camera.position.copy(site(4,V(.04,-.178,.182)))
  camera.lookAt(site(4,V(0,-.108,.11)));camera.updateMatrixWorld()
  function lens(time:number,coarse:boolean){
    yards.update(time,1,camera,coarse)
    view.cull(camera,coarse?.008:.00061,coarse)
    const cap=coarse?380:1160
    assert.ok(bins.reduce((sum,n)=>sum+n.count,0)<=cap)
    const positions:T.Vector3[]=[]
    for(const batch of bins){
      assert.ok(batch.count<=batch.instanceMatrix.count)
      if(batch===yards.surface)continue
      for(let i=0;i<batch.count;i++){
        if(batch.instanceColor!.getX(i)!==Mat.Glass)continue
        const frame=new T.Matrix4()
        batch.getMatrixAt(i,frame)
        positions.push(V().setFromMatrixPosition(frame))
      }
    }
    assert.equal(positions.length,1)
    return positions[0]
  }
  const before=lens(17.12,false)
  assert.ok(before.distanceTo(lens(19.6,false))>.1)
  assert.deepEqual(before,lens(17.12,true))
  assert.deepEqual(before,lens(17.12,false))
  assert.equal(field.count,count)
  assert.deepEqual(strike()?.p,original.p)
})
