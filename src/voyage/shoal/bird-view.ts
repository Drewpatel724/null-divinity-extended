import * as T from 'three'
import {V,clamp,smooth} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import type {FrameContext} from '../types'
import type {Exodus} from './sim'
import type {PaperBird} from './bird'
import {Origami} from './origami'
import {shutAt} from './ward'
import {ServiceLock,blue,honey,rose} from './bird-lock'

const p=V(),q=V(),d=V(),lamp=V(),cold=V(.428,.741,.931),silver=V(2.41,2.25,1.89)
const aim=new T.Quaternion(),tilt=new T.Quaternion(),angles=new T.Euler(),axes=new T.Matrix4()
const frac=(x:number)=>x-Math.floor(x)

// Backlit flecks of rime follow the leak. At the shutter the jet bends
// across the player's aim in the same direction as the free sheet.
function vapour(fx:Effects,b:PaperBird,t:number,flow:number,coarse:boolean){
  const count=coarse?27:62
  for(let i=0;i<count;i++){
    const h=frac(i*.7535+t*(.53+.16*Math.cos(3.31*i)))
    const v=.19*Math.cos(2.44*i)+.17*h*Math.sin(8.48*i+3.2*h)
    const x=.689*Math.sin(i*4.51)-h*h*2.38
    const z=h*(1.93+.53*Math.sin(i*1.62))
    const e=(1-h)**2*flow
    b.toWorld(p.set(x,v,z+.047),p)
    b.toWorld(q.set(x+.29*h,v-.016*h,Math.max(.01,z-.16)),q)
    fx.line(p,q,cold,e*.28,0)
    fx.point(p,cold,.066+.549*h,e*.34)
  }
}
function grip(g:Game,fx:Effects,wrist:T.Vector3,b:PaperBird){
  const t=g.now-b.grabbedAt
  for(let j=0;j<2;j++){
    p.copy(wrist)
    for(let i=1;i<=15;i++){
      const f=i/15,a=7.63*f+5.86*t+Math.PI*j
      const r=Math.sin(f*Math.PI)*(g.spatial?.023:.056)
      const e=.117+.462*Math.exp(-Math.abs(frac(f*.92-1.48*t+.33*j)-.5)*16.)
      q.lerpVectors(wrist,b.position,f)
        .addScaledVector(g.right,r*Math.sin(a)).addScaledVector(g.up,r*(.518+Math.cos(a)))
      fx.line(p,q,blue,e*.84,e)
      p.copy(q)
    }
  }
  fx.point(b.position,silver,.369,.341*(1-smooth(.25,.88,t)))
  if(t<.483||g.pos.distanceToSquared(b.slot)>16**2)return
  // Sample the actual ballistic path, including pilot momentum and drag.
  // A row of dots describes the bend even while world time is suspended.
  const color=b.ready?blue:b.tooFast?rose:honey
  for(let j=0;j<19;j++){
    const h=(j+frac(3.87*g.now))/19
    b.path(h,p)
    const e=smooth(0,.153,h)
    fx.point(p,color,.072+.119*h,e*.88)
    if(j%3===0)fx.line(p,b.path(h+.024,q),color,e*.53,e*.26)
  }
  if(Math.abs(b.landing.z)<.014){
    b.toWorld(p.copy(b.landing).setZ(.123),p)
    fx.point(p,color,.339,1.21)
    fx.point(p,silver,.092,1.48)
  }
}
function orient(g:Game,b:PaperBird,sheet:Origami){
  const t=g.world
  // A released sheet stays where it was in stasis, even if the pilot
  // turns their head. A held sheet can still move with the glove.
  const since=(b.held?g.now:b.looseAt)-b.grabbedAt
  const inHand=smooth(.097,.68,since)*(b.held?1:b.flying?1-smooth(0,.52,b.elapsed):0)
  const tumble=1-smooth(.12,1.1,g.now-b.struckAt)
  const bank=.691*Math.sin(t*2.73)+tumble*1.927
  sheet.quaternion.copy(b.rotation).multiply(tilt.setFromEuler(angles.set(
    .241+.896*Math.cos(t*1.12),1.779*t+1.61*tumble,bank,'ZXY')))
  if(inHand>0){
    if(b.held)aim.setFromRotationMatrix(axes.makeBasis(g.right,g.up,d.copy(g.forward).negate()))
    else aim.copy(b.releaseFrame)
    tilt.setFromEuler(angles.set(.341+.052*Math.sin(t*5.8),.537+.153*Math.cos(t*2.9),
      -.128+.102*Math.sin(t*3.72)+clamp(-(b.held?g.bank:b.releaseRoll),-.124,.124),'YXZ'))
    sheet.quaternion.slerp(aim.multiply(tilt),inHand)
  }
  sheet.fold(.116+.137*Math.cos(4.71*t)+.032*Math.sin(12.21*t)+.207*tumble)
}

export class BirdView {
  readonly root=new T.Group()
  private readonly sheet=new Origami()
  private readonly lock
  constructor(ctx:FrameContext){
    this.lock=new ServiceLock(ctx)
    this.root.add(this.sheet,this.lock)
  }
  update(g:Game,m:Exodus,fx:Effects,coarse:boolean,wrist:T.Vector3){
    const b=m.bird,l=this.lock,sheet=this.sheet,t=g.world-m.rupturedAt
    this.root.visible=m.phase>=3&&m.phase<=6&&g.pos.distanceToSquared(b.slot)<243**2
    if(!this.root.visible)return
    const range=b.slot.distanceTo(g.pos)
    const since=g.now-b.reachedAt,hit=g.now-b.struckAt
    const engaged=b.held||b.flying
    const alive=m.phase===3&&t>.18&&m.breach>.19
    // The safety interlock rejects excess kinetic energy before the
    // package reaches the inner pressure seal.
    const trip=b.tooFast?Math.max(1-smooth(.083,.29,b.remaining),1-smooth(.131,.472,hit)):0
    const shut=b.returned?smooth(.137,shutAt,since):Math.max(trip,1-smooth(.095,.61,m.breach))
    const alarm=(1-smooth(.07,.36,hit))*(1-smooth(2.42,3.55,b.impact.distanceTo(b.slot)))
    const transition=alive&&engaged?b.ready?blue:b.tooFast?rose:honey:honey
    lamp.copy(transition).lerp(blue,shut).lerp(rose,Math.max(trip,alarm)).multiplyScalar(
      .23+.59*(1-shut)+.414*(1-smooth(.612,2.37,since))*shut)
    l.position.copy(b.slot)
    l.quaternion.copy(b.rotation)
    l.animate(range,shut,since,lamp)
    sheet.visible=(alive||b.returned)&&since<.397
    if(sheet.visible){
      sheet.position.copy(b.position)
      orient(g,b,sheet)
      if(b.held)grip(g,fx,wrist,b)
      if(!engaged&&!b.returned){
        const dist=b.position.distanceTo(g.pos)
        const shimmer=(.5+.5*Math.sin(5.47*g.world))**6
        const brightness=(.381+.813*shimmer+(b.available?.387:0))*smooth(2,8,dist)*(1-smooth(51,136,dist))
        fx.point(b.position,honey,.972+.024*dist,.96*brightness)
        fx.point(b.position,silver,.263+.009*dist,.88*brightness)
        // The fold glints briefly when it enters reach.
        if(b.available){
          const w=.247+.726*shimmer
          d.set(.86*w,.294*w,.131).applyQuaternion(sheet.quaternion)
          fx.line(p.copy(b.position).sub(d),b.position,silver,0,.87*w)
          fx.line(q.copy(b.position).add(d),b.position,silver,0,.87*w)
          d.set(-.034,.198,.449).applyQuaternion(sheet.quaternion)
          fx.line(p.copy(b.position).sub(d),b.position,blue,0,.58)
          fx.line(q.copy(b.position).add(d),b.position,blue,0,.58)
        }
      }
    }
    if(range>61)return
    if(alive&&shut<.98)vapour(fx,b,g.world,1-shut,coarse)
    if(alarm>.001)fx.point(b.impact,rose,.83,1.11*alarm)
    if(since>=0&&since<.641)fx.point(b.slot,blue,1.831,.56*(1-smooth(.14,.641,since)))
    for(const j of [-1,1]){
      b.toWorld(p.set(1.059*j,0,.147),p)
      fx.point(p,lamp,.612,.44)
    }
  }
}
