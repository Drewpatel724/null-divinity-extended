import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import type {Game} from '../src/game'
import type {Ocean} from '../src/voyage/ocean/sim'
import {DeckSun} from '../src/voyage/ocean/sunlight'
import {City} from '../src/voyage/ocean/architecture'
import {BELLS,PUMP} from '../src/voyage/ocean/course'

test('The sun survey survives interruption, skips coarse and stereo, and invalidates on restoration',()=>{
  const city=new City(new T.ShaderMaterial()),scene=new T.Scene(),sun=new DeckSun()
  const animals=new T.Group(),hidden=new T.Group()
  hidden.visible=false
  scene.add(animals,city.root,hidden)
  const original=new T.WebGLRenderTarget(1,1)
  const override=new T.MeshBasicMaterial()
  scene.overrideMaterial=override
  const renderer={
    domElement:new EventTarget(),target:original,passes:0,disposals:0,throwOnce:false,
    capabilities:{},xr:{isPresenting:false},
    getRenderTarget(){return this.target},
    setRenderTarget(t:T.WebGLRenderTarget){this.target=t},
    clearDepth(){assert.notEqual(this.target,original)},
    render(scene:T.Scene,camera:T.OrthographicCamera){
      this.passes++
      assert.ok(camera.isOrthographicCamera)
      assert.ok(this.target.depthTexture&&this.target.width===2048)
      this.target.addEventListener('dispose',()=>this.disposals++)
      assert.ok(scene.overrideMaterial!==override)
      assert.ok(!city.pump.visible&&!animals.visible&&!hidden.visible&&!city.traffic.visible&&city.near.visible&&city.works.visible)
      if(this.throwOnce){this.throwOnce=false;throw Error('interrupted')}
    }
  }
  const run=(low=false)=>sun.update(renderer as unknown as T.WebGLRenderer,city,scene,low)
  const check=()=>{
    assert.equal(renderer.target,original)
    assert.equal(scene.overrideMaterial,override)
    assert.ok(city.pump.visible&&animals.visible&&!hidden.visible&&city.traffic.visible&&city.near.visible&&city.works.visible)
  }
  run(true)
  renderer.xr.isPresenting=true;run();renderer.xr.isPresenting=false
  assert.equal(renderer.passes,0)
  renderer.throwOnce=true
  assert.throws(()=>run(),/interrupted/)
  check()
  assert.equal(renderer.disposals,1)
  run()
  const old=sun.fields.uSunMap.value
  assert.ok(old&&sun.fields.uSurveyed.value===1)
  for (let i=0;i<60;i++)run()
  check()
  assert.equal(renderer.passes,2)
  renderer.domElement.dispatchEvent(new Event('webglcontextrestored'))
  assert.equal(renderer.disposals,2)
  assert.equal(sun.fields.uSunMap.value,null)
  run()
  assert.notEqual(sun.fields.uSunMap.value,old)
  assert.equal(renderer.passes,3)
  check()
  sun.dispose()
  assert.equal(renderer.disposals,3)
})

test('Reversing the ferry clock preserves clearance and continuous turns at the domes',()=>{
  const city=new City(new T.ShaderMaterial()),mat=new T.Matrix4(),p=new T.Vector3()
  const g={world:0,pos:PUMP,age:1,loan:{clock:()=>0}}
  const m={wind:0,nursery:PUMP,fall:0,closing:0,filled:[-100,-100],nurserySaved:false,complete:false}
  const arr=city.floats.instanceMatrix.array
  const route=(t:number)=>{
    g.world=t;m.fall=Math.min(11.3,Math.max(0,t-45));m.closing=Math.max(0,t-85)
    city.update(g as unknown as Game,m as unknown as Ocean,false)
  }
  let sweeps=0,near=0,clear=Infinity,count=0
  let check: typeof arr | undefined
  for(let k=0;k<240;k++){
    const t=k*.5
    route(t)
    assert.equal(city.floats.count,580)
    if(k===120)check=arr.slice()
    for(let i=0;i<580;i++){
      city.floats.getMatrixAt(i,mat)
      p.setFromMatrixPosition(mat)
      assert.ok(Number.isFinite(p.lengthSq()))
      for(const h of BELLS){
        if((h.at.x-p.x)**2+(h.at.z-p.z)**2>(1.06*h.r)**2)continue
        const gap=p.y-(h.at.y+h.r*.97)
        near++;clear=Math.min(clear,gap)
        if(gap<0)count++
      }
      sweeps++
    }
  }

  assert.equal(sweeps,139200)
  assert.ok(near>50000 && clear>10.99)
  assert.equal(count,0)
  route(60)
  assert.deepEqual(arr,check)
  const tangent=new T.Vector3(),following=new T.Vector3(),previous=new T.Vector3(),future=new T.Vector3()
  for(let i=0;i<20;i++){
    const t=(Math.ceil(i*.318722)-i*.318722)/(.0067+(i%7)*.00074)
    const probe=(t:number,v:T.Vector3,d:T.Vector3)=>{
      // Hold pressure fixed to isolate steering from vertical flood avoidance.
      g.world=t
      city.update(g as unknown as Game,m as unknown as Ocean,false)
      city.floats.getMatrixAt(i,mat)
      v.setFromMatrixPosition(mat)
      d.setFromMatrixColumn(mat,2).normalize()
    }
    probe(t-.01,previous,tangent)
    probe(t+.01,future,following)
    assert.ok(tangent.dot(following)>.995,'sudden reversal at turnaround '+i)
    assert.ok(future.sub(previous).normalize().dot(tangent)>.97,'nose leaves flight path '+i)
  }
})
