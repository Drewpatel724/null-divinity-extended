import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {BufferGeometry,Mesh,Material,PerspectiveCamera} from 'three'
import type {Effects} from '../src/fx'
import {Game} from '../src/game'
import {V} from '../src/math'
import {createPilot} from '../tools/eater-pilot'
import {createMission} from '../src/voyage/eater/sim'
import {Mouth} from '../src/voyage/eater/chamber'
import {follicles} from '../src/voyage/eater/ecology'
import type {FrameContext} from '../src/voyage/types'

const shader=(path:string)=>readFileSync(new URL('../src/voyage/eater/'+path,import.meta.url),'utf8')
const source={quadVS:'',biology:shader('biology.frag'),bones:shader('biology.vert'),
  nurseryVS:shader('swarm.vert'),nurseryFS:shader('swarm.frag'),sky:shader('sky.frag')}

test('The mantle and trench retain their seeded surface colonies across a detail change',()=>{
  for(const inside of [true,false]){
    const a=follicles(inside),b=follicles(inside)
    assert.deepEqual(a.getAttribute('seed').array,b.getAttribute('seed').array)
    assert.deepEqual(a.getAttribute('anchor').array,b.getAttribute('anchor').array)
    const seeds=a.getAttribute('seed')
    const oscillators=new Set<number>()
    for(let j=0;j<seeds.count;j++){
      assert.ok(seeds.getX(j)>0&&seeds.getY(j)>0&&seeds.getW(j)>0)
      oscillators.add(seeds.getZ(j))
    }
    assert.ok(oscillators.size>seeds.count*.99)
    assert.equal(seeds.count,inside?4864:7168)
    a.dispose();b.dispose()
  }
})

test('Both eyes, detail tiers and the three age passes share a read-only chapter and release GPU handles',()=>{
  const g=new Game({eater:createMission}),m=createMission(),pilot=createPilot(m)
  g.recall(8);g.stage=9;g.journey.enter(g,m,true)
  const borrowed={value:V()}
  const chamber=new Mouth({u:{uEye:borrowed}} as unknown as FrameContext,m,source)
  const geometry=new Set<BufferGeometry>(),materials=new Set<Material>()
  chamber.root.traverse(o=>{
    if(o instanceof Mesh){
      geometry.add(o.geometry)
      materials.add(o.material)
      assert.ok(o.name.length>0)
    }
  })
  assert.equal(chamber.u.uEye,borrowed)
  assert.equal(chamber.left.geometry,chamber.right.geometry)
  assert.notDeepEqual(chamber.valve.geometry.index?.count,chamber.bud.geometry.index?.count)
  let coarse=0,full=0,triangles=0
  for(const surface of geometry){
    const vertices=surface.getAttribute('position')
    assert.ok(vertices?.count>2)
    assert.ok(vertices.array.every(Number.isFinite))
    if(surface.userData.full){
      const count=surface.userData.full
      assert.ok(surface.index)
      assert.ok(surface.index.array.every(i=>i<vertices.count))
      full+=count
      coarse+=surface.index.count-count
    }
    triangles+=(surface.userData.full??surface.index?.count??vertices.count)/3
  }
  assert.ok(triangles>377000)
  assert.ok(full>900000&&coarse/full<.49)
  const camera=new PerspectiveCamera(66,16/9,.103,11000)
  let points=0,lines=0
  const fx={
    point:(...args:Parameters<Effects['point']>)=>{
      const [p,c,w,a]=args
      assert.ok(Number.isFinite(p.lengthSq()+c.lengthSq()+w+a))
      points++
    },
    line:(...args:Parameters<Effects['line']>)=>{
      const [p,q,c,a,b]=args
      assert.ok(Number.isFinite(p.lengthSq()+q.lengthSq()+c.lengthSq()+a+(b??a)))
      lines++
    }
  } as Effects
  const phases=new Set<number>()
  let maxLines=0,maxPoints=0
  for(let i=0;i<6100&&!m.complete;i++){
    pilot.tick(g,1/60);g.advance(1/60);g.cues.length=0
    if(i%35)continue
    phases.add(m.phase)
    const saved=[g.world,m.phase,m.open,m.orbit.time,m.wake,m.hatch,m.beat,m.flux,m.release,g.loan.owner]
    const age=g.age
    for(const low of [false,true,false]){
      for(const eye of [-.032,.032]){
        g.age=low?2:age
        camera.position.copy(g.pos).addScaledVector(g.right,eye)
        camera.lookAt(camera.position.clone().add(g.forward))
        camera.updateMatrixWorld()
        lines=points=0
        chamber.update(g,fx,low,camera)
        maxPoints=Math.max(points,maxPoints);maxLines=Math.max(lines,maxLines)
        assert.equal(chamber.grass.instanceCount,low?2240:7168)
        assert.equal(chamber.capillaries.instanceCount,low?2048:4864)
        assert.equal(chamber.embryos.instanceCount,low?78:139)
        assert.equal(chamber.marrow.geometry.drawRange.start,low?chamber.marrow.geometry.userData.full:0)
        assert.equal(chamber.u.heartTime.value,g.loan.clock('heart'))
        assert.deepEqual(chamber.cradle.position,m.orbit.cursor)
        if(m.phase===0)assert.ok(chamber.outer.visible&&!chamber.inner.visible)
        if(m.phase===8)assert.ok(!chamber.outer.visible&&chamber.inner.visible)
        if(m.phase===12)assert.ok(!chamber.tether.visible)
      }
    }
    g.age=age
    assert.deepEqual(saved,[g.world,m.phase,m.open,m.orbit.time,m.wake,m.hatch,m.beat,m.flux,m.release,g.loan.owner])
  }
  assert.equal(phases.size,13)
  assert.ok(maxPoints>630&&maxPoints<3000&&maxLines>2400&&maxLines<5800)
  let disposed=0
  geometry.forEach(g=>g.addEventListener('dispose',()=>disposed++))
  materials.forEach(m=>m.addEventListener('dispose',()=>disposed++))
  chamber.dispose()
  assert.equal(disposed,geometry.size+materials.size)
})
