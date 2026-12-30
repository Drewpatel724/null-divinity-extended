import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector2,Vector3} from 'three'
import {lensParams} from '../src/rig'
import {critical,launchRay,ray,reference} from '../tools/eclipse/ray-test'

function close(x:number,y:number,e=1e-9){
  assert.ok(Math.abs(x-y)<e,`${x} differs from ${y}`)
}

test('Lowering the past-directed tangent handles zero and negative Killing energy',()=>{
  const a=.998,r=1.4
  const zero=r*Math.sqrt(r*r-2*r+a*a)/(2*a)
  const d=ray(r,0,-Math.sqrt(1-zero*zero),0,zero)
  const {E,j,Q,nullError}=launchRay(d)
  close(E,0);close(Q,0);close(nullError,0)
  assert.ok(j>0&&!reference(d).escape)
  for(const radial of [-1,1]){
    const p=reference(ray(r,0,radial,0,2))
    assert.ok(p.E<0&&p.j>0&&!p.escape)
    close(p.nullError,0)
  }
  const vortical=reference(ray(10,.4,1,0,0))
  assert.ok(vortical.Q<0&&vortical.escape&&!vortical.contacts.length)
})

test('Both analytic photon-orbit edges separate escape from capture',()=>{
  for(const prograde of [true,false]){
    const inside=reference(critical(prograde,-1e-5))
    const outside=reference(critical(prograde,1e-5))
    assert.ok(!inside.escape&&outside.escape)
    assert.equal(outside.j<0,prograde)
    assert.ok(outside.radialError<1e-9&&inside.radialError<1e-9)
    const fine=reference(critical(prograde,1e-5),.002)
    assert.ok(fine.escape&&outside.escape.distanceTo(fine.escape)<1e-6)
  }
})

test('A ray and its equatorial reflection cross four surfaces in opposite order',()=>{
  const d=ray(12,.32,-1,-.42,-.18)
  const p=reference(d),q=reference({...d,y:-d.y,north:-d.north})
  assert.deepEqual(p.contacts.map(h=>h.side),[1,-1,-1,1])
  assert.deepEqual(p.contacts.map(h=>h.leaving),[false,true,false,true])
  assert.ok(p.escape&&q.escape&&p.polarError<1e-9)
  close(p.escape.y,-q.escape.y)
  p.contacts.forEach((h,i)=>{
    const mirror=q.contacts[i]
    assert.equal(h.side,-mirror.side)
    close(h.r,mirror.r,1e-7);close(h.phi,mirror.phi,1e-7)
    close(h.travel,mirror.travel,1e-7)
  })
  const error=(step:number)=>{
    const coarse=reference(d,step)
    return Math.max(...p.contacts.map((h,i)=>Math.abs(h.travel-coarse.contacts[i].travel)))
  }
  assert.ok(error(.032)>12*error(.016))
  assert.ok(error(.016)>12*error(.008))
})

test('Off-centre projection including temporal jitter reconstructs the unprojected ray',()=>{
  const camera=new PerspectiveCamera(77,16/9,.103,11000)
  camera.rotation.set(.29,-.71,.22)
  camera.position.set(88,25,-72)
  camera.updateMatrixWorld()
  const e=camera.projectionMatrix.elements
  e[8]=.13+.51/3840;e[9]=-.045-.37/2160
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  const focal=new Vector2(),center=new Vector2()
  lensParams(camera,focal,center)
  for(const [x,y] of [[0,0],[1,-1],[-1,1],[.72,.41]]){
    const world=new Vector3(x,y,0).unproject(camera).sub(camera.position).normalize()
    const shader=new Vector3(x*focal.x+center.x,y*focal.y+center.y,-1)
      .transformDirection(camera.matrixWorld)
    close(world.distanceTo(shader),0)
  }
})
