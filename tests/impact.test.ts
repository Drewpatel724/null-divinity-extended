import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ShaderMaterial} from 'three'
import {Game} from '../src/game'
import {StructureField} from '../src/contact'
import {Forge,Mat} from '../src/forge'
import {FRAGMENTS,SPALL} from '../src/matter'
import {SEAL,V} from '../src/math'

function near(a:number,b:number){assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)}

function orbit(){
  const g=new Game()
  g.recall(2);g.age=1;g.field=new StructureField();g.input.fast=true
  g.pos.copy(SEAL).add(V(0,0,50));g.prev.copy(g.pos)
  for(const b of g.bodies)b.life=0
  return g
}
function cast(g:Game,i:number){
  const p=g.bodies[i]
  p.life=1;p.thrown=.8;p.radius=.24
  p.p.copy(SEAL).add(V(0,0,12));p.v.set(0,0,-210)
  return p
}
test('a second throw cannot collide with the previous life of a newly born shard',()=>{
  for(const occupied of [false,true])for(const swap of [true,false]){
    const g=orbit()
    const prior=g.bodies[g.bodies.length-SPALL-FRAGMENTS]
    if(occupied){prior.life=1;prior.p.set(72,55,-40)}
    cast(g,swap?14:8)
    const other=cast(g,swap?8:14)
    // Halfway from the slot's old position to the new armor. Neither
    // the old nor the new fragment is anywhere near this crossing.
    const bend=Math.acos(1-1/21)
    const birth=SEAL.clone().addScaledVector(V(Math.sin(bend),0,Math.cos(bend)),13.2*.37)
    other.p.lerpVectors(prior.p,birth,.5).addScaledVector(other.v,-.0275*.5)
    const expected=other.p.clone().addScaledVector(other.v,.0275)
    g.advance(.01)
    assert.equal(g.stage,3)
    assert.equal(other.life,1)
    near(other.p.distanceTo(expected),0)
    assert.equal(g.cues.filter(c=>c.kind==='burst').length,1)
  }
})
test('a cast made of recycled armor keeps its contact point even on its last fractional step',()=>{
  for(const life of [.8,.016]){
    const g=orbit(),first=g.bodies.length-SPALL-FRAGMENTS
    const weapon=cast(g,first)
    weapon.thrown=life
    const following=cast(g,first+1)
    following.p.x+=70
    const expected=following.p.clone().addScaledVector(following.v,.0275)
    g.advance(.01)
    const burst=g.cues.find(c=>c.kind==='burst')!
    near(burst.at!.distanceTo(SEAL),8.7+weapon.radius)
    assert.equal(weapon.life,0)
    assert.equal(following.life,1)
    near(following.p.distanceTo(expected),0)
    assert.equal(g.bodies.slice(first,-SPALL).filter(b=>b.life&&!b.thrown).length,21)
  }
})
test('a saturated spall pool never borrows the held piece or an active throw',()=>{
  class Salvage extends Game {
    breakBay(){
      const index=this.bodies.findIndex(b=>b.type===7)
      this.chip({index,point:V(0,0,7),normal:V(0,0,1),t:7,bay:1,material:Mat.Steel},V(0,0,-1),false)
    }
  }
  const g=new Salvage(),chips=g.bodies.slice(-SPALL)
  for(const b of chips){b.life=1;b.thrown=.24;b.p.setScalar(-12)}
  g.held=g.bodies.length-SPALL
  chips[0].thrown=0
  chips[SPALL-1].life=0
  g.breakBay()
  for(const b of chips.slice(0,-1))near(b.p.distanceTo(V(-12,-12,-12)),0)
  const released=chips[SPALL-1]
  assert.equal(released.life,1)
  assert.equal(released.thrown,0)
  near(released.p.distanceTo(V(0,0,7)),.22)
})

function attack(stage=4){
  const g=new Game()
  g.recall(stage);g.age=1;g.invuln=0;g.field=new StructureField()
  g.pos.setScalar(0);g.prev.copy(g.pos)
  for(const b of g.bodies)b.life=0
  const s=g.shots[0]
  s.life=2;s.age=g.age;s.p.set(0,0,-7);s.v.set(0,0,34)
  return {g,s}
}
function cover(g:Game,z=-1.1,age=-1,x=0,width=5){
  g.field!.add(new Forge(new ShaderMaterial()).box(Mat.Alloy,V(x,0,z),V(width,5,.2)).bake('Cover'),age)
}
test('near cover protects against both Warden and boss damage until the bolt hits metal',()=>{
  for(const stage of [4,6])for(const z of [-1.1,-2.67,-3.12]){
    const {g,s}=attack(stage)
    cover(g,z)
    if(z===-1.1){
      g.advance(.13)
      assert.equal(g.hp,100)
      assert.ok(s.life>0)
      assert.equal(g.cues.some(c=>c.kind==='plate'),false)
    }
    g.advance(.21)
    assert.equal(g.hp,100)
    assert.equal(s.life,0)
    near(s.p.z,z-.1)
    assert.equal(g.cues.filter(c=>c.kind==='plate').length,1)
  }
})
test('a delayed round already inside the damage radius still respects the current age of cover',()=>{
  for(const era of [0,1,2]){
    const {g,s}=attack()
    cover(g,-1.1,era)
    s.p.z=-1.8;s.delay=.004
    g.advance(.01)
    assert.equal(g.hp,era===1?100:83)
    assert.equal(s.life>0,era===1)
  }
})
test('a strafing pilot is shielded at the instant of contact, even if both endpoints are clear',()=>{
  for(const x of [0,.25]){
    const {g,s}=attack()
    g.pos.x=-.5;g.vel.x=100*Math.exp(.078)
    s.p.z=-2.79-.17
    cover(g,-1.39,-1,x,.14)
    g.advance(.01)
    near(g.pos.x,.5)
    assert.equal(g.hp,x===0?100:83)
    assert.equal(s.life>0,x===0)
  }
})
