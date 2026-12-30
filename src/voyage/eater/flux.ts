import type {PerspectiveCamera} from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {V,tau,clamp,smooth} from '../../math'
import {cradle} from './assist'
import {ice,blood,copper,lips,root,bulb,thorn,artery} from './anatomy'
import type {Eater} from './sim'

const hot=V(3.1,2.11,1.4),indigo=V(.38,.11,1.21),water=V(.02,.46,.72)
const p=V(),q=V(),r=V(),direction=V(),x=V(),y=V(),previous=V(),palm=V()
const frac=(a:number)=>a-Math.floor(a)
export function tension(g:Game,m:Eater,fx:Effects,camera:PerspectiveCamera,coarse:boolean){
  const o=m.orbit,t=g.world
  if(m.phase===0||m.phase===1){
    const band=m.pulling?(m.inBand?copper:o.strike==='moon'?blood:ice):ice
    const near=smooth(96,431,g.pos.distanceTo(cradle))
    fx.point(cradle,band,102,near*1.16)
    for(let j=0;j<3;j++){
      for(let i=0;i<=89;i++){
        const a=tau*i/89+t*.31
        const h=19+j*2
        p.set(Math.sin(a)*h,Math.cos(a)*h,5*Math.cos(a*2+j)).add(cradle)
        const light=.19+Math.sin(a*2.5+t*.91)**8
        if(i&&i%11!==0)fx.line(previous,p,band,light)
        if(i%3===1)fx.point(p,band,1.4,light)
        previous.copy(p)
      }
    }
    if(!m.pulling)return
    const e=camera.projectionMatrix.elements
    if(g.spatial)palm.copy(g.pos).add(g.spatial.grip)
    else palm.set(-.94/e[0],-1.04/e[5],-1.64).applyMatrix4(camera.matrixWorld)
    direction.subVectors(cradle,palm).normalize()
    x.crossVectors(g.up,direction).normalize()
    y.crossVectors(x,direction).normalize()
    for(let j=0;j<6;j++){
      for(let i=0;i<=53;i++){
        const f=(i/53)**1.89
        const a=tau*j/6+f*7.7+g.now*1.68
        const h=f*11+.076
        p.lerpVectors(palm,cradle,f).addScaledVector(x,h*Math.cos(a)).addScaledVector(y,h*Math.sin(a))
        if(i)fx.line(previous,p,j%2?band:water,.19+.59*frac(4*f-g.now)**7)
        previous.copy(p)
      }
    }
    for(let i=0;i<=121;i++){
      const f=i/121
      const u=f*o.duration
      o.sample(u,p)
      const intensity=.39+frac(4*f-g.now*.54)**4
      if(i&&i%6!==0)fx.line(previous,p,band,intensity)
      previous.copy(p)
      if(i%4===2)fx.point(p,band,3.78,intensity)
    }
    fx.point(o.impact,band,46,.8)
    fx.point(o.impact,hot,19,1.91)
    return
  }
  if(m.phase===2){
    fx.point(o.cursor,hot,32,2.71)
    fx.point(o.cursor,copper,62,1.93)
    for(let j=0;j<(coarse?82:164);j++){
      const f=frac(j*.061)
      const u=Math.max(0,o.time-f*.62)
      o.sample(u,p);o.sample(Math.max(0,u-.028),q)
      const v=j*1.31
      r.set(Math.sin(v)*f*7,Math.cos(v)*f*9,0)
      p.add(r);q.add(r)
      fx.line(p,q,j%3?copper:hot,.21*(1-f))
      fx.point(p,copper,4,.71*(1-f))
    }
    return
  }
  if(m.phase>=3&&m.ignition<12.1){
    const u=clamp(m.ignition/2.67),brightness=1-smooth(4.3,12.1,m.ignition)
    const count=coarse?24:49
    for(let j=0;j<count;j++){
      const a=j*2.418
      const width=24+31*frac(a)
      for(let i=0;i<=54;i++){
        const f=i/54*u
        const w=Math.sin(Math.PI*f)
        p.lerpVectors(o.impact,lips,f)
        const b=a+1.7*Math.sin(4.3*f+t*.54)+f*5.7
        p.x+=w*width*Math.cos(b)
        p.y+=w*(111+width*Math.sin(b))
        p.z+=w*width*Math.cos(b+1.75)
        const value=(.019+.27*frac(f*4-t*.97+a)**6)*brightness
        if(i)fx.line(previous,p,j%4?copper:hot,value)
        previous.copy(p)
        if(i%3===0)fx.point(p,copper,14,value)
      }
    }
    fx.point(m.flare,hot,114,brightness*2)
    fx.point(m.flare,copper,298,brightness*1.84)
  }
}

// The gravity nodes have a visible stagnation point. Entrained grains
// continue inward until a real lance collapses the field.
export function viscera(g:Game,m:Eater,fx:Effects,coarse:boolean){
  const t=g.world
  for(let i=0;i<2;i++){
    const pole=i?bulb:thorn
    if(g.pos.distanceToSquared(pole)>811**2)continue
    const fall=1-smooth(0,.61,m.disabled[i]-t)*smooth(-.23,.46,t-m.struck[i])
    const count=coarse?134:325
    for(let j=0;j<count;j++){
      const seed=j*1.85173
      const f=frac(seed*.38-t*.17)
      const a=seed+t*.73-3.2*f
      const b=f*(112+19*Math.cos(seed))+42+(1-fall)*37
      const si=Math.sin(a),co=Math.cos(a)
      const h=(j%5-2)*7*f
      p.set(b*co,h+si*b*.41,si*b).add(pole)
      q.set(-si,.41*co,co).multiplyScalar((1-f)*12+.41).add(p)
      const light=.33+.74*Math.sin(f*Math.PI)
      fx.line(p,q,i?indigo:ice,.16*light*fall)
      if(j%2)fx.point(p,i?copper:water,3,light*fall)
    }
  }
  if(m.phase>=8&&m.phase<=11){
    const f=m.phase===11?.36:m.flux
    const color=m.phase===11?copper:g.mode===-1?ice:hot
    for(let j=0;j<=121;j++){
      const u=j/121
      artery(u,p)
      const shine=Math.exp(-Math.abs(u-f)*22)
      if(j)fx.line(previous,p,color,.34+1.12*shine)
      previous.copy(p)
      fx.point(p,color,22,shine*1.23)
    }
    if(m.phase>=9){
      fx.point(m.pulse,color,48,2.19)
      fx.point(m.pulse,hot,21,2.84)
    }
    if(m.phase===11){
      fx.point(root,copper,82,1.31)
      fx.point(root,hot,31,1.74)
    }
  }
  if(m.phase===12){
    const age=m.release
    const count=coarse?229:526
    for(let i=0;i<count;i++){
      const a=i*1.97842
      const r=(27+67*age)*(1+.39*Math.cos(4*a))
      p.set(Math.cos(a)*r,Math.sin(a)*r,age*(82*Math.cos(i*4.11)+31)).add(root)
      const strength=1-smooth(.44,3.71,age)
      fx.point(p,i%2?copper:hot,4.16,strength)
    }
  }
}

// Three feeding currents converge on the gill. Asteroids are eroded
// into streamers as they approach the filters. Their clocks remain fixed
// when the player lends time to a different part of the animal.
const ring=V(-2191,840,-2613),ember=V(2850,616,-1478),corona=V(16,201,-496)
const jawA=V(-402,128,-809),jawB=V(691,121,-792),jawC=V(56,47,-722)
const umber=V(.97,.32,.099),opal=V(.45,.66,.68)
function lane(out:typeof p,j:number,f:number,k:number,t:number){
  const h=Math.sin(f*Math.PI)
  const a=k*.132+2.13*f+t*.13
  const w=1+.31*Math.sin(k*.733)
  if(j===2){
    out.lerpVectors(corona,jawC,f)
    out.x+=h*(-54+13*w*Math.sin(a+6*f))
    out.y+=h*(8+23*w*Math.cos(a+6*f))
    out.z+=h*72
  }else{
    const side=j?1:-1
    out.lerpVectors(j?ember:ring,j?jawB:jawA,f)
    const r=(68+h*47)*w
    out.x+=side*(h*210+r*Math.cos(a))
    out.y+=r*Math.sin(a)+h*335*(j?-1:1)
    out.z+=h*(j?498:778)+r*Math.cos(a*3.11)
  }
  return out
}
export function feeding(g:Game,m:Eater,fx:Effects,coarse:boolean){
  if(g.pos.z< -830)return
  const t=g.world,fade=1-smooth(.0,8.,m.ignition)
  if(!fade)return
  const count=coarse?178:429
  for(let j=0;j<3;j++)for(let i=0;i<count;i++){
    const seed=i*7.65479+j*13.18
    const rate=(.044+.08*frac(seed*.719))*(j===2?2.15:1)
    const f=frac(seed*.444+t*rate)
    const size=.3+.69*Math.sin(seed*.731)**4
    const value=fade*smooth(0,.18,f)*(1-smooth(.8,.99,f))*size
    const tint=j===0?opal:j===1?umber:copper
    lane(p,j,f,seed,t)
    lane(q,j,f-rate*.068*size,seed,t)
    // Avoid tapering a subpixel GL line. MSAA coverage can extrapolate
    // its differing endpoint intensities outside the intended HDR range.
    fx.line(p,q,tint,value*.23)
    if(i%3===0)fx.point(p,tint,(j===2?2.1:12)*size,.65*value)
  }
}
