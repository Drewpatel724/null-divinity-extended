import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Plane} from 'three'
import {family} from '../src/aster-crew'
import {Finish} from '../src/aster-hull'
import {detail,Form} from '../src/harbour-form'
import {canopy} from '../src/launch-route'
import {V} from '../src/math'

const f=new Form(),glass=new Form()
f.level('near')
family(f,glass)
const crew=f.geometry(),visors=glass.geometry()
const {section,position,uv}=crew.attributes

test('Aster · the close crew, their shadow data and the shader rig share one vertex order',()=>{
  detail(crew,false)
  assert.equal(crew.drawRange.count,0)
  detail(crew,true)
  assert.equal(crew.drawRange.count,crew.index!.count)
  const shade=readFileSync(new URL('../assets/aster-crew.mesh',import.meta.url))
  assert.equal(shade.length,position.count,'Rebake the passengers with tools/bake-aster.ts and the crew option')
  assert.ok(shade.some(x=>x<15)&&shade.some(x=>x>230))
  const p=V(),n=V()
  for(const mesh of [crew,visors]){
    const {position,section,normal,uv}=mesh.attributes
    for(let i=0;i<position.count;i++){
      assert.ok(p.fromBufferAttribute(position,i).length()<1)
      assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5)
      assert.ok(Number.isFinite(uv.getX(i)+uv.getY(i)))
      if(mesh===crew){
        const joint=section.getY(i)
        const packed=Math.fround(joint+shade[i]/1020)
        assert.equal(Math.floor(packed),joint)
        assert.ok(Math.abs(4*(packed-joint)-shade[i]/255)<.00001)
      }
    }
    for(let i=0;i<mesh.index!.count;i+=3){
      const first=mesh.index!.getX(i)
      for(const j of [1,2]){
        const k=mesh.index!.getX(i+j)
        assert.equal(section.getX(k),section.getX(first))
        assert.equal(section.getY(k),section.getY(first))
      }
    }
  }
})

test('Aster · the opaque pressure visor follows the correct joint and stays inside the front glass',()=>{
  const pane=visors.attributes
  for(const [kind,joint] of [[Finish.Adult,5],[Finish.Child,4]]){
    const face: number[]=[],layer:number[]=[]
    for(let i=0;i<section.count;i++)if(section.getX(i)===kind){
      assert.equal(section.getY(i),joint)
      face.push(i)
    }
    for(let i=0;i<pane.position.count;i++)if(pane.section.getY(i)===joint){
      assert.equal(pane.section.getX(i),Finish.Visor)
      layer.push(i)
    }
    assert.equal(face.length,65*21)
    assert.equal(layer.length,face.length)
    const p=V(),q=V()
    for(let k=0;k<face.length;k++){
      const a=face[k],b=layer[k]
      assert.equal(uv.getX(a),pane.uv.getX(b))
      assert.equal(uv.getY(a),pane.uv.getY(b))
      assert.ok(Math.hypot(uv.getX(a)-.5,uv.getY(a)-.5)<=.501)
      p.fromBufferAttribute(position,a)
      q.fromBufferAttribute(pane.position,b)
      const d=p.distanceTo(q)
      assert.ok(d>.001&&d<.006)
      assert.ok(p.z<q.z)
    }
    for(const x of [.35,.65]){
      const nearest=Math.min(...face.map(k=>Math.hypot(uv.getX(k)-x,uv.getY(k)-.51)))
      assert.ok(nearest<.021,'The aperture lies in the pressure shell')
    }
  }
})

test('Aster · the raised glove has five independently addressable digits behind the pane',()=>{
  const {a,b,d}=canopy(1)
  const pane=new Plane().setFromCoplanarPoints(a,b,d)
  const tips=new Map<number,number>(),p=V()
  for(let i=0;i<section.count;i++){
    const joint=section.getY(i)
    if(!joint||joint===4||joint===5||joint>10)continue
    p.fromBufferAttribute(position,i)
    assert.ok(pane.distanceToPoint(p)<-.025)
    tips.set(joint,Math.max(p.y,tips.get(joint)??-Infinity))
  }
  // Shoulder, elbow, palm, then thumb through little finger in launch.vert.
  assert.deepEqual([...tips.keys()].sort((a,b)=>a-b),[1,2,3,6,7,8,9,10])
  assert.ok(tips.get(1)!<tips.get(2)!&&tips.get(2)!<tips.get(3)!)
  assert.ok(tips.get(8)!>tips.get(7)!&&tips.get(9)!>tips.get(10)!&&tips.get(10)!>tips.get(6)!)
})


test('Aster · the supporting forearm and five pressure pads stay behind the pane under load',()=>{
  const {a,b,d}=canopy(1)
  const pane=new Plane().setFromCoplanarPoints(a,b,d)
  const joints=new Set<number>(),elbow=V(-.021,-.115,.102),p=V()
  for(let i=0;i<section.count;i++){
    const j=section.getY(i)
    if(j<=10)continue
    joints.add(j)
    p.fromBufferAttribute(position,i)
    // Conservative displacement bound for the two pivot rotations and pad.
    const travel=.168*p.distanceTo(elbow)+.006
    assert.ok(pane.distanceToPoint(p)+travel<0)
    if(j>11)assert.equal(section.getX(i),47)
  }
  assert.deepEqual([...joints].sort((a,b)=>a-b),[11,12,13,14,15,16])
})
