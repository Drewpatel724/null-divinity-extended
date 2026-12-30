import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import {Game} from '../src/game'
import {shapes} from '../src/forge'
import type {Effects} from '../src/fx'
import type {FrameContext} from '../src/voyage/types'
import {CENTRE,INNER} from '../src/voyage/ocean/course'
import {OceanScene} from '../src/voyage/ocean/habitat'
import {createMission} from '../src/voyage/ocean/sim'
import {createPilot} from '../tools/ocean-pilot'

const source=(file:string)=>readFileSync(new URL('../src/voyage/ocean/'+file,import.meta.url),'utf8')
const shaders={
  common:source('water.glsl'),quadVS:'',sky:source('sky.frag'),glass:source('glass.frag'),
  waterVertex:source('torrent.vert'),waterPixel:source('torrent.frag'),
  sprayVertex:source('spray.vert'),sprayPixel:source('spray.frag'),
  bodyVertex:source('animal.vert'),bodyPixel:source('animal.frag')
}
function room(hdr:boolean){
  const g=new Game({ocean:createMission}),m=createMission(),pilot=createPilot(m)
  g.recall(8);g.stage=9;g.journey.enter(g,m,true)
  const original=new T.WebGLRenderTarget(3,3)
  const paint={target:original,passes:0,alpha:.49,throwOnce:false}
  let points=0,lines=0
  const fx={
    point:(...args:Parameters<Effects['point']>)=>{
      const [p,c,w,a]=args
      assert.ok(Number.isFinite(p.lengthSq()+c.lengthSq()+w+a))
      points++
    },
    line:(...args:Parameters<Effects['line']>)=>{
      const [p,q,c,a,b]=args
      assert.ok(Number.isFinite(p.lengthSq()+q.lengthSq()+c.lengthSq()+a+(b??0)))
      lines++
    }
  } as Effects
  const steel=new T.ShaderMaterial()
  const renderer={
    extensions:{has:()=>hdr},
    getDrawingBufferSize:(v:T.Vector2)=>v.set(2340,1360),
    setRenderTarget:(v:T.WebGLRenderTarget)=>{paint.target=v},
    getRenderTarget:()=>paint.target,
    getClearAlpha:()=>paint.alpha,
    setClearAlpha:(alpha:number)=>{paint.alpha=alpha},
    clear:()=>{},
    render:(group:T.Scene)=>{
      assert.notEqual(paint.target,original)
      assert.equal(paint.alpha,0)
      group.traverse(o=>{
        // No object in the transmission capture may be a water surface.
        assert.notEqual(o.name,'The ocean above')
        assert.notEqual(o.name,'The airborne breaker')
      })
      paint.passes++
      if(paint.throwOnce){paint.throwOnce=false;throw new Error('interrupted reflection')}
    }
  }
  const ctx={steel,renderer,u:{uCaustic:{value:new T.Texture()},uEye:{value:g.pos}}} as unknown as FrameContext
  const geo=new OceanScene(ctx,m,shaders)
  const camera=new T.PerspectiveCamera(66,16/9,.103,11000)
  const render=(coarse:boolean)=>{
    points=lines=0
    geo.update(g,fx,coarse,camera)
    assert.equal(paint.alpha,.49)
    assert.equal(paint.target,original)
    assert.ok(points<=222&&lines<=272)
    assert.equal(geo.spray.geometry.instanceCount,coarse?4500:21800)
    if(geo.city.works.visible)assert.equal(geo.city.floats.count,coarse?199:580)
    assert.equal(geo.frame.uCaustic,ctx.u.uCaustic)
    assert.equal(geo.frame.uHeight.value,geo.terrain)
    assert.equal(geo.waterTime.value,m.waterTime)
    return [points,lines]
  }
  return {g,m,pilot,geo,camera,render,paint,original,steel}
}

test('Coarse, stereo and alternate-age renders preserve clocks and geometry throughout the dive',()=>{
  const {g,m,pilot,geo,camera,render,paint,steel}=room(true)
  const shared=new Set<T.BufferGeometry>(Object.values(shapes))
  const geometry=new Set<T.BufferGeometry>([...geo.shells,...geo.swells,...geo.animals.skins])
  const materials=new Set<T.Material>()
  const batches=new Set<T.InstancedMesh>()
  geo.root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    assert.ok(o.name.length>0)
    if(!shared.has(o.geometry))geometry.add(o.geometry)
    materials.add(o.material)
    if(o instanceof T.InstancedMesh)batches.add(o)
  })
  for(const surface of geometry){
    const p=surface.getAttribute('position')
    assert.ok(p.count>2&&p.array.every(Number.isFinite))
    if(surface.index)assert.ok(surface.index.array.every(i=>i<p.count))
  }
  for(const sheet of geo.swells){
    assert.ok(sheet.index)
    const sides=sheet.getAttribute('position')
    // No triangle can elongate across the split when the jet bends.
    for(let i=0;i<sheet.index.count;i+=3){
      const a:number=sides.getZ(sheet.index.getX(i))
      assert.ok(a===sides.getZ(sheet.index.getX(i+1))&&a===sides.getZ(sheet.index.getX(i+2)))
    }
  }
  let points=0,lines=0,inside=0
  const phases=new Set<number>()
  for(let i=0;i<3750&&!m.complete;i++){
    pilot.tick(g,1/30)
    g.advance(1/30)
    g.cues.length=0
    if(i%19)continue
    phases.add(m.phase)
    const state=[g.world,m.phase,m.tide.revision,m.tide.time,m.launched,m.approach,m.jet.p.clone(),m.nursery.clone(),g.loan.owner]
    const age=g.age
    for(const coarse of [true,false]){
      const previous=paint.passes
      g.age=coarse?2:age
      for(const eye of [-.032,.032]){
        camera.position.copy(g.pos).addScaledVector(g.right,eye)
        const [np,nl]=render(coarse)
        points=Math.max(np,points);lines=Math.max(nl,lines)
        assert.equal(geo.city.near.visible,!coarse&&geo.city.works.visible)
        assert.ok(geo.city.nursery.position.equals(m.nursery))
        assert.equal(geo.shells[+coarse],geo.ceiling.geometry)
        assert.equal(geo.swells[+coarse],geo.crest.geometry)
        assert.equal(geo.animals.skins[coarse?2:0],(geo.animals.bodies[0].children[0] as T.Mesh).geometry)
        assert.equal(geo.animals.clocks[2].value,g.loan.clock('nursery')+2)
        if(geo.meniscus.visible)inside++
      }
      if(coarse)assert.equal(paint.passes,previous)
    }
    g.age=age
    assert.deepEqual(state,[g.world,m.phase,m.tide.revision,m.tide.time,m.launched,m.approach,m.jet.p,m.nursery,g.loan.owner])
  }
  assert.equal(phases.size,14)
  assert.ok(m.complete&&paint.passes>6&&inside>0)
  assert.ok(points>=103&&lines>=190)
  assert.equal(geo.backdrop.texture.type,T.HalfFloatType)
  assert.ok(geo.backdrop.width*geo.backdrop.height<274000)
  const events={geo:0,mat:0,batches:0,tide:0,sample:0,borrowed:0}
  geometry.forEach(g=>g.addEventListener('dispose',()=>events.geo++))
  materials.forEach(m=>m.addEventListener('dispose',()=>events.mat++))
  batches.forEach(b=>b.addEventListener('dispose',()=>events.batches++))
  geo.terrain.addEventListener('dispose',()=>events.tide++)
  geo.backdrop.addEventListener('dispose',()=>events.sample++)
  steel.addEventListener('dispose',()=>events.borrowed++)
  shared.forEach(g=>g.addEventListener('dispose',()=>events.borrowed++))
  geo.dispose()
  assert.deepEqual(events,{geo:geometry.size,mat:materials.size,batches:batches.size,tide:1,sample:1,borrowed:0})
})

test('Unsigned-byte transmission can be interrupted and restore the active render target and alpha',()=>{
  const {geo,paint,original,camera,render}=room(false)
  camera.position.copy(CENTRE);camera.position.y+=INNER
  assert.equal(geo.backdrop.texture.type,T.UnsignedByteType)
  paint.throwOnce=true
  assert.throws(()=>render(false),/interrupted reflection/)
  assert.equal(paint.target,original)
  assert.equal(paint.alpha,.49)
  render(false)
  assert.equal(paint.passes,2)
  geo.dispose()
})

test('A late ocean field reaches every dependent material and is released with its scene',()=>{
  const {geo,steel,m,render}=room(true)
  const old=geo.frame.uSwell
  const owners=new Map<T.ShaderMaterial,number>()
  geo.root.traverse(o=>{
    if(o instanceof T.Mesh&&o.material instanceof T.ShaderMaterial&&o.material.uniforms.uSwell===old){
      owners.set(o.material,o.material.version)
    }
  })
  assert.ok(owners.size>=15)
  const borrowed=steel.version
  const volume=new T.Data3DTexture(new Uint8Array(32),2,2,8)
  let calls=0,disposals=0
  volume.addEventListener('dispose',()=>disposals++)
  const factory=()=>{calls++;return volume}
  geo.attachSwell(()=>undefined)
  assert.equal(geo.frame.uSwell.value,undefined)
  geo.attachSwell(factory)
  geo.attachSwell(factory)
  assert.equal(calls,1)
  assert.equal(geo.frame.uSwell,old)
  for(const [mat,v] of owners){
    assert.equal(mat.version,v+1)
    assert.equal(mat.uniforms.uSwell.value,volume)
    assert.equal(mat.defines.OCEAN_SWELL,1)
  }
  assert.equal(steel.version,borrowed)
  render(false)
  const cycle=m.waterTime/12
  assert.equal(geo.frame.uSwellAt.value,cycle-Math.floor(cycle)+.5/8)
  geo.dispose()
  assert.equal(disposals,1)
})

test('A download completing after exit cannot allocate a texture for a retired ocean',()=>{
  const {geo}=room(false)
  geo.dispose()
  geo.attachSwell(()=>{throw new Error('An old flight must not claim a new volume')})
  assert.equal(geo.frame.uSwell.value,undefined)
})
