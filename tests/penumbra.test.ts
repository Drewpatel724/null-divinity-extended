import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Occlusion} from '../src/culling'
import {Penumbra,penumbraUniforms,SunProjection} from '../src/penumbra'

function close(a:number,b:number){
  assert.ok(Math.abs(a-b)<1.e-8,`${a} != ${b}`)
}

test('Shadow coordinates stay on one texel lattice as the eye traverses it',()=>{
  const p=new SunProjection(),eye=new T.Vector3(),sun=new T.Vector3(0,0,2000)
  const point=new T.Vector3(5,-3,-4)
  const uv=()=>point.clone().applyMatrix4(p.matrix)
  p.align(eye,sun)
  const centre=uv()
  const pitch=p.info.x*2000
  eye.x=pitch*.37
  p.align(eye,sun)
  close(uv().x,centre.x)
  eye.x=1.08*pitch
  eye.y=-1.19*pitch
  p.align(eye,sun)
  close(1536*(centre.x-uv().x),1)
  close(1536*(centre.y-uv().y),-1)
  close(uv().z,centre.z)
  assert.ok(centre.z>0&&centre.z<1)
})

test('The complete receiver sphere and filter footprint fit the crop at every flight boundary',()=>{
  const p=new SunProjection(),sun=new T.Vector3(-1140,66,-1690)
  for(const x of [-738,0,886])for(const y of [-420,0,414])for(const z of [-1241,0,438]){
    const eye=new T.Vector3(x,y,z)
    p.align(eye,sun)
    const radius=p.info.w
    assert.ok(radius>14&&radius<=109)
    const centre=eye.clone().applyMatrix4(p.matrix)
    assert.ok(Math.abs(centre.x-.5)<.001&&Math.abs(centre.y-.5)<.001)
    for(const i of [-1,0,1])for(const j of [-1,0,1])for(const k of [-1,0,1]){
      const world=new T.Vector3(i,j,k).setLength(radius).add(eye)
      const q=world.applyMatrix4(p.matrix)
      assert.ok(q.toArray().every(a=>a>1.5/1536&&a<1-1.5/1536))
    }
  }
  p.align(new T.Vector3(),new T.Vector3(0,1200,0))
  assert.ok(p.info.w>0&&p.matrix.elements.every(Number.isFinite))
  p.align(sun,sun)
  assert.equal(p.info.w,0)
})

test('An oblique hull keeps its shadow attached during axial and lateral flight',()=>{
  const p=new SunProjection(),sun=new T.Vector3(-1140,66,-1690)
  const point=new T.Vector3(-172,-66,-209)
  const n=new T.Vector3(.71,-1,-.18).normalize()
  const tangent=new T.Vector3().crossVectors(n,new T.Vector3(0,0,1)).normalize()
  let previous:T.Vector3|undefined
  for(let i=0;i<150;i++){
    const eye=new T.Vector3(-191+.11*i,-52+.04*i,-172-.28*i)
    p.align(eye,sun)
    const projected=point.clone().applyMatrix4(p.matrix)
    if(previous)for(const k of ['x','y'] as const){
      const delta=1536*(projected[k]-previous[k])
      close(delta,Math.round(delta))
    }
    const ray=point.clone().lerp(sun,.022).applyMatrix4(p.matrix)
    close(ray.x,projected.x)
    close(ray.y,projected.y)
    assert.ok(ray.z<projected.z)
    const plane=new T.Vector4(n.x,n.y,n.z,-n.dot(point)).applyMatrix4(p.plane)
    const other=point.clone().addScaledVector(tangent,.16).applyMatrix4(p.matrix)
    const predicted=projected.z-((other.x-projected.x)*plane.x+(other.y-projected.y)*plane.y)/plane.z
    close(other.z,predicted)
    previous=projected
  }
})

test('Rays to both limbs of the sun stay on their projected lines through the contact map',()=>{
  const p=new SunProjection(),sun=new T.Vector3(-1140,66,-1690)
  for(const eye of [
    new T.Vector3(0,13,97),new T.Vector3(-738,66,-1241),
    new T.Vector3(886,-420,438),new T.Vector3(721,405,-749)
  ]){
    p.align(eye,sun)
    const centre=eye.clone().applyMatrix4(p.matrix)
    const axis=sun.clone().sub(eye).normalize()
    const right=axis.clone().cross(new T.Vector3(0,1,0)).normalize()
    for(let i=0;i<16;i++){
      const offset=right.clone().multiplyScalar(101).applyAxisAngle(axis,i*Math.PI/8)
      const target=sun.clone().add(offset)
      // The vertex shader predicts each sample's XY from one slope and a
      // depth difference. Compare with full projection of real 3D points.
      const d=new T.Vector4(offset.x,offset.y,offset.z,0).applyMatrix4(p.matrix)
      const delta=new T.Vector3(d.x,d.y,d.z).addScaledVector(centre,-d.w).multiplyScalar(p.info.y)
      const slope=delta.clone().divideScalar(1-delta.z)
      for(const distance of [.4,2,15,60,175]){
        const point=eye.clone().lerp(target,distance/target.distanceTo(eye)).applyMatrix4(p.matrix)
        const gap=centre.z-point.z
        assert.ok(gap>0)
        close(centre.x+gap*slope.x,point.x)
        close(centre.y+gap*slope.y,point.y)
      }
    }
  }
})

function harness(){
  const noise=new T.Texture()
  const u={...penumbraUniforms(noise),uEye:{value:new T.Vector3()},
    uSun:{value:new T.Vector3(0,0,2000)},uNoise:{value:noise}}
  const pass=new Penumbra(),scene=new T.Scene(),steel=new T.ShaderMaterial()
  const cull=new Occlusion(),shape=new T.BoxGeometry()
  const old=new T.WebGLRenderTarget(3,3)
  const log:string[]=[]
  const renderer={
    xr:{isPresenting:false},autoClear:true,target:old,face:2,level:3,
    getRenderTarget(){return this.target},
    getActiveCubeFace(){return this.face},
    getActiveMipmapLevel(){return this.level},
    setRenderTarget(target:T.WebGLRenderTarget,face=0,level=0){
      log.push(target===old?'restore':'set')
      this.target=target;this.face=face;this.level=level
    },
    clearDepth(){log.push('clear')},
    render(batch:T.Scene,_camera:T.Camera){
      log.push('render')
      assert.equal(this.autoClear,false)
      assert.notEqual(this.target,old)
      assert.ok(this.target.depthTexture?.isDepthTexture)
      assert.ok(batch!==scene)
      this.groups=batch.children.filter(e=>e.visible) as T.InstancedMesh[]
    },
    groups:[] as T.InstancedMesh[]
  }
  function add(points:number[][],parent:T.Object3D=scene,material=steel){
    const mesh=new T.InstancedMesh(shape,material,points.length)
    points.forEach(([x,y,z,id=1],i)=>{
      mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z))
      mesh.setColorAt(i,new T.Color(id,.3,0))
    })
    parent.add(mesh)
    return mesh
  }
  const update=(enabled=true)=>pass.update(renderer as unknown as T.WebGLRenderer,scene,steel,cull,u,enabled)
  const restored=()=>{
    assert.equal(renderer.autoClear,true)
    assert.equal(renderer.target,old)
    assert.equal(renderer.face,2)
    assert.equal(renderer.level,3)
  }
  function positions(){
    return renderer.groups.flatMap(mesh=>Array.from({length:mesh.count},(_,i)=>{
      const matrix=new T.Matrix4()
      mesh.getMatrixAt(i,matrix)
      return new T.Vector3().setFromMatrixPosition(matrix).toArray()
    }))
  }
  return {add,cull,scene,u,renderer,pass,noise,log,restored,update,positions}
}

test('Offscreen buildings and animated assemblies share one depth draw without touching visible instance data',()=>{
  const h=harness(),group=new T.Group()
  h.scene.add(group)
  group.position.x=3
  const blocks=h.add([[0,0,-40],[0,0,40],...Array.from({length:22},()=>[300,0,40])],group)
  h.cull.register(group)
  const eye=new T.PerspectiveCamera(76,1,.1,500)
  eye.updateMatrixWorld()
  h.cull.cull(eye,.001)
  assert.equal(blocks.count,1)
  const stream=blocks.instanceMatrix.array.slice()
  const live=h.add([[6,3,5],[0,0,0,6],[0,0,0,16],[0,0,0,17],[0,0,0,21],[0,0,390],[0,0,-200]])
  live.position.y=10
  h.add([[0,0,0]],h.scene,new T.ShaderMaterial())
  const hidden=new T.Group()
  h.scene.add(hidden)
  hidden.visible=false
  h.add([[0,0,0]],hidden)
  h.update()
  h.restored()
  assert.deepEqual(h.log,['set','clear','render','restore'])
  assert.equal(h.renderer.groups.length,1)
  assert.deepEqual(h.positions(),[[3,0,-40],[3,0,40],[6,13,5]])
  assert.equal(blocks.count,1)
  assert.deepEqual(blocks.instanceMatrix.array,stream)
  assert.equal(live.count,7)
  assert.ok(h.u.uContactInfo.value.w>0)
  assert.ok(h.u.uContactDepth.value instanceof T.DepthTexture)
  const prior=h.u.uContactDepth.value
  group.visible=false
  live.position.x=-1
  h.update()
  assert.equal(h.u.uContactDepth.value,prior)
  assert.deepEqual(h.positions(),[[5,13,5]])
  h.pass.dispose()
})

test('Disabled and headset paths avoid the depth pass and detach stale samplers',()=>{
  const h=harness()
  h.add([[1,0,0]])
  h.update(false)
  h.renderer.xr.isPresenting=true
  h.update()
  assert.deepEqual(h.log,[])
  assert.equal(h.u.uContactDepth.value,h.noise)
  assert.equal(h.u.uContactInfo.value.w,0)
  h.renderer.xr.isPresenting=false
  h.update()
  const prior=h.u.uContactDepth.value
  h.pass.disable(h.u)
  assert.equal(h.u.uContactDepth.value,h.noise)
  assert.equal(h.u.uContactInfo.value.w,0)
  h.update(false)
  h.update()
  assert.notEqual(h.u.uContactDepth.value,prior)
  h.log.length=0
  h.scene.visible=false
  h.update()
  assert.deepEqual(h.log,[])
  assert.equal(h.u.uContactInfo.value.w,0)
  h.pass.dispose()
  h.pass.dispose()
})

test('A dense assembly grows its buffer without splitting one hull into multiple draws',()=>{
  const h=harness()
  const points=Array.from({length:520},(_,i)=>[i%21,Math.floor(i/21),5])
  const mesh=h.add(points)
  h.update()
  assert.equal(h.renderer.groups.length,1)
  assert.deepEqual(h.positions(),points)
  mesh.count=3
  h.update()
  assert.deepEqual(h.positions(),points.slice(0,3))
  h.pass.dispose()
})

test('Failure during the local pass restores the previous render target and flags',()=>{
  const h=harness()
  h.add([[0,0,0]])
  h.renderer.render=()=>{throw new Error('bad context')}
  assert.throws(()=>h.update(),/bad context/)
  h.restored()
  h.pass.dispose()
})
