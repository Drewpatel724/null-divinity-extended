import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {OrbitMemory} from '../src/voyage/penumbra/memory'

function close(a:number,b:number){assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)}

function harness(width=1280,height=720,max=4096){
  const frame=new T.WebGLRenderTarget(width,height,{samples:4,type:T.HalfFloatType})
  const previous=new T.WebGLRenderTarget(16,16)
  const draws:{tile:number[],fit:number[],source:T.Texture,output:T.WebGLRenderTarget,
    xr:boolean,clear:boolean,mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>}[]=[]
  let target=previous,face=2,level=3
  const renderer={
    xr:{enabled:true},autoClear:true,fail:false,capabilities:{maxTextureSize:max},
    getRenderTarget:()=>target,getActiveCubeFace:()=>face,getActiveMipmapLevel:()=>level,
    setRenderTarget(t:typeof previous,f=0,l=0){target=t;face=f;level=l},
    render(mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>){
      const u=mesh.material.uniforms
      draws.push({tile:target.viewport.toArray(),fit:u.fit.value.toArray(),source:u.image.value,
        output:target,clear:this.autoClear,xr:this.xr.enabled,mesh})
      if(this.fail)throw Error('Interrupted render')
    }
  }
  const memory=new OrbitMemory(renderer as unknown as T.WebGLRenderer)
  function restored(){
    assert.equal(target,previous)
    assert.equal(face,2);assert.equal(level,3)
    assert(renderer.xr.enabled&&renderer.autoClear)
    assert.equal(frame.samples,4)
    assert.equal(draws.at(-1)?.mesh.material.uniforms.image.value,null)
  }
  return {memory,frame,draws,renderer,restored,u:memory.uniforms}
}

test('One exposure writes at most 76 disjoint tiles across 3 seconds, even with two eyes at 120 Hz',()=>{
  const {memory,frame,draws,u,restored}=harness()
  memory.sample(.01,2.99)
  assert.equal(u.uMemory.value,null)
  assert.deepEqual(u.uMemoryMix.value.toArray(),[0,0,0,0])
  for(const t of [-1,NaN,Infinity])assert(!memory.capture(frame,t))
  assert.equal(draws.length,0)
  for(let n=0;n<=480;n++){
    memory.capture(frame,n/120)
    assert(!memory.capture(frame,n/120))
  }
  assert.equal(draws.length,76)
  const {output,mesh}=draws[0]
  assert.deepEqual([output.width,output.height],[2560,1800])
  assert.equal(output.depthBuffer,false)
  assert(output.scissorTest&&!output.texture.generateMipmaps)
  assert.equal(output.texture.type,T.UnsignedByteType)
  assert.equal(u.uMemory.value,output.texture)
  for(const [i,draw] of draws.entries()){
    assert.equal(draw.output,output)
    assert.equal(draw.mesh,mesh)
    assert.equal(draw.source,frame.texture)
    assert.deepEqual(draw.tile,[i%8*320,Math.floor(i/8)*180,320,180])
    assert(!draw.clear&&!draw.xr)
  }
  assert.deepEqual(output.scissor.toArray(),draws.at(-1)?.tile)
  restored()
  memory.sample(0,3)
  const a=u.uMemoryA.value,b=u.uMemoryB.value
  close(a.x*output.width,.5);close(a.y*output.height,.5)
  close((a.x+u.uMemoryScale.value.x)*output.width,319.5)
  close((b.y+u.uMemoryScale.value.y)*output.height,1799.5)
  close(b.x*output.width,960.5)
  assert.deepEqual(u.uMemoryMix.value.toArray(),[0,0,1,1])
  for(let i=0;i<900;i++){
    memory.sample(3-i/300,i/300)
    assert(!memory.capture(frame,i/300))
  }
  assert.equal(draws.length,76)
  memory.dispose()
})

test('Dropped frames preserve real timestamps, endpoint holds and independent playback in both directions',()=>{
  const {memory,frame,u,draws}=harness()
  for(const t of [.11,.16,.16,.24,.21,.32,.9,2.73,2.997])memory.capture(frame,t)
  assert.equal(draws.length,7)
  memory.sample(.18,2.8)
  const blend=u.uMemoryMix.value
  close(blend.x,.25);close(blend.y,(2.8-2.73)/(2.997-2.73))
  assert.equal(blend.z,1);assert.equal(blend.w,1)
  const first=u.uMemoryA.value.clone(),last=u.uMemoryB.value.clone()
  memory.sample(2.8,.18)
  assert.deepEqual(u.uMemoryA.value,last)
  assert.deepEqual(u.uMemoryB.value,first)
  close(blend.y,.25)
  memory.sample(0,3)
  close(u.uMemoryA.value.x,u.uMemoryA.value.z)
  close(u.uMemoryB.value.x,u.uMemoryB.value.z)
  assert.deepEqual(blend.toArray(),[0,0,1,1])
  memory.sample(-.001,3.001)
  assert.deepEqual(blend.toArray(),[0,0,0,0])
  memory.sample(NaN,0)
  assert.deepEqual(blend.toArray(),[0,0,0,1])
  memory.sample(3)
  assert.deepEqual(blend.toArray(),[0,0,1,0])
  memory.dispose()
})

test('Missing the end of the exposure holds the last image and never captures the next orbit',()=>{
  const {memory,frame,u,draws}=harness()
  assert(memory.capture(frame,.08))
  assert(memory.capture(frame,2.96))
  assert(!memory.capture(frame,3.02))
  assert(!memory.capture(frame,3))
  assert.equal(draws.length,2)
  memory.sample(2.96,3)
  assert.deepEqual(u.uMemoryA.value,u.uMemoryB.value)
  assert.deepEqual(u.uMemoryMix.value.toArray(),[0,0,1,1])
  memory.reset()
  assert(!memory.capture(frame,9))
  memory.sample(0,3)
  assert.deepEqual(u.uMemoryMix.value.toArray(),[0,0,0,0])
  assert.equal(draws.length,2)
  memory.reset()
  assert(memory.capture(frame,3+1e-12))
  memory.dispose()
})

test('The atlas fits a reduced texture cap and preserves framing across resolution and orientation changes',()=>{
  for(const [w,h,limit,coarse,x,y] of [
    [3840,2160,2048,0,256,144],[720,1280,4096,0,180,320],
    [640,360,4096,0,256,144],[3840,2160,4096,1,192,108],
    [512,512,2048,0,192,192],[128,72,4096,0,128,72]
  ]){
    const {memory,frame,u,draws}=harness(w,h,limit)
    assert(memory.capture(frame,0,!!coarse))
    const {output,tile}=draws[0]
    assert(output.width<=limit&&output.height<=limit)
    assert.deepEqual(tile,[0,0,x,y])
    assert.equal(u.uMemoryAspect.value,w/h)
    assert.deepEqual(draws[0].fit,[1,1])
    frame.setSize(h,w)
    memory.capture(frame,.3,!coarse)
    assert.equal(draws[1].output,output)
    assert.equal(u.uMemoryAspect.value,w/h)
    close(draws[1].fit[0],Math.max(1,(w/h)**2))
    close(draws[1].fit[1],Math.max(1,(h/w)**2))
    memory.dispose()
  }
  const {memory,frame,draws}=harness(768,432,0)
  assert(!memory.capture(frame,0))
  assert.equal(draws.length,0)
  memory.dispose()
})

test('A retake invalidates all old times, reuses the same storage and tears it down exactly once',()=>{
  const {memory,frame,u,draws}=harness()
  memory.capture(frame,0)
  memory.capture(frame,1)
  const {mesh,output}=draws[0]
  const freed:number[]=[]
  for(const [i,item] of [output,mesh.material,mesh.geometry].entries()){
    item.addEventListener('dispose',()=>freed.push(i))
  }
  memory.reset()
  memory.sample(.4,1)
  assert.equal(u.uMemory.value,null)
  assert.deepEqual(u.uMemoryMix.value.toArray(),[0,0,0,0])
  memory.capture(frame,.21)
  assert.deepEqual(draws[2].tile,draws[0].tile)
  assert.equal(draws[2].output,output)
  assert.deepEqual(freed,[])
  memory.sample(0,3)
  assert.deepEqual(u.uMemoryA.value,u.uMemoryB.value)
  memory.dispose();memory.dispose()
  assert.deepEqual(freed.sort(),[0,1,2])
  assert(!memory.capture(frame,.4))
  assert.equal(u.uMemory.value,null)
})

test('An interrupted frame restores the renderer and suppresses incomplete playback until an explicit reset',()=>{
  const {memory,frame,renderer,u,restored,draws}=harness()
  assert(memory.capture(frame,0))
  renderer.fail=true
  assert(!memory.capture(frame,.1))
  restored()
  memory.sample(.05,.12)
  assert.deepEqual(u.uMemoryMix.value.toArray(),[0,0,0,0])
  assert.equal(u.uMemory.value,null)
  renderer.fail=false
  assert(!memory.capture(frame,.16))
  assert.equal(draws.length,2)
  memory.reset()
  assert(memory.capture(frame,0))
  assert.notEqual(draws[2].output,draws[1].output)
  memory.dispose()
})
