import type { Quaternion, Vector3 } from 'three'
import type { Game } from '../../game'
import { V,Z,angleDiff,clamp,tau } from '../../math'
import {
  axis,inverseFrame,mooring,housing,mount,orbit,first,last,spokes,sliceAngle,floor,
  relay,orbitLimit
} from './frame'
import { blocks } from './plots'

const local=V(),nearest=V(),destination=V(),waypoint=V()
const relayHeight=relay.length()
const inverseMount=mount.clone().invert()
const side=V(),carrier=V()
const gapStep=(first+tau-last)/14

// A hull capsule uses precisely the same inclined cylindrical frame as
// its rendered counterpart. Broad ranges reject distant districts first.
function deck(g:Game,theta:number,r:number,z:number){
  let a=sliceAngle(Math.atan2(local.y,local.x)-theta)
  // Only the Future has a twin-bore tramway across the breach. The
  // trusses leave flyable slots on both the inboard and outer faces.
  if(a>last&&g.age===2){
    const segment=(a-last)/gapStep
    const edge=last+gapStep*Math.round(segment)
    const sign=z<0?-1:1
    g.solid(orbit(a+theta,446,28*sign,nearest),10.8)
    g.solid(orbit(a+theta,455,61*sign,nearest),4.1)
    g.solid(orbit(a+theta,437,61*sign,nearest),3.4)
    g.solid(orbit(edge+theta,452,clamp(z,-61,61),nearest),3.7)
    if(Math.floor(segment)%2===1&&Math.abs(z)<25)
      g.solid(orbit(a+theta,444,clamp(z,-21,21),nearest),9.8)
  }
  if(a>last&&g.age!==0)a=a>(last+first+tau)*.5?first:last
  if(r>387){
    g.solid(orbit(a+theta,451,clamp(z,-62,62),nearest),28.5)
    if(Math.abs(z)>46)g.solid(orbit(a+theta,423,Math.sign(z)*73,nearest),9)
  }
  if(r>435||r<374||Math.abs(z)>65)return
  for(const b of blocks){
    if(Math.abs(a-b.angle)>.033||Math.abs(b.z-z)>11||r<floor-b.height-10)continue
    const size=Math.max(b.wide,b.deep)*.59+1.13
    const roof=floor-b.height+(b.height>19?1.2:2.7)
    g.solid(orbit(b.angle+theta,clamp(r,roof,floor-3),b.z,nearest),size)
  }
}

// The panels are thin enough to fly around the tug's engine bells.
function tug(g:Game){
  local.subVectors(g.pos,mooring).applyQuaternion(inverseMount)
  const s=local.y<0?-1:1
  const hub=15.35*s,centre=2.65*hub
  const c=Math.cos(.62),t=-s*Math.sin(.62)
  const y=clamp((local.y-centre)*c+(local.z+6)*t,-13.5,13.5)
  g.solid(nearest.set(clamp(local.x,-76.5,-31.3),centre+c*y,-6+t*y).applyQuaternion(mount).add(mooring),1.94)
  g.solid(nearest.set(clamp(local.x,-77,-40),hub,-6).applyQuaternion(mount).add(mooring),7.79)
}

export function contactMirror(g:Game,p:Vector3,q:Quaternion){
  if(g.pos.distanceToSquared(p)>17*17)return
  carrier.copy(Z).applyQuaternion(q)
  const axial=local.subVectors(g.pos,p).dot(carrier)
  nearest.copy(p).addScaledVector(carrier,clamp(axial,-6.1,-1.4))
  if(nearest.distanceToSquared(g.pos)<1e-8)
    nearest.add(side.set(.002,0,0).applyQuaternion(q))
  g.solid(nearest,8.35)
}

function focus(g:Game,r:number,z:number){
  const a=Math.atan2(local.y,local.x)
  if(Math.abs(z-34)<20&&r<144){
    // The clear aperture remains open through the centre of the grating.
    if(r<68)g.solid(orbit(a,clamp(r,8.6,66),relayHeight+34,nearest),5)
    if(r>47)g.solid(orbit(a,71,relayHeight+34,nearest),13.1)
  }
  if(z<-212||z>47||r<58||r>213)return
  const t=clamp((31-z)/172)
  for(let j=0;j<3;j++){
    const b=g.world*.039+j*tau/3
    const d=angleDiff(b,a)
    if(Math.abs(d)>.62)continue
    if(z< -143){
      const u=clamp(d,-.522,.522)
      g.solid(orbit(b+u,181,relayHeight-178,nearest),9.1)
      g.solid(orbit(b,168,relayHeight+clamp(z,-183,-140),nearest),17.5)
    }
    g.solid(orbit(b,78+90*t,relayHeight+31-172*t,nearest),13.9)
  }
}

export function contacts(g:Game,theta:number,phase:number,dock:Vector3){
  local.copy(g.pos).applyQuaternion(inverseFrame)
  const r=Math.hypot(local.x,local.y),z=local.z
  if(r<90&&Math.abs(z)<140)g.solid(nearest.copy(axis).multiplyScalar(clamp(z,-57,48)),46)
  if(r>373&&r<510&&Math.abs(z)<123)deck(g,theta,r,z)
  if(r<440&&Math.abs(z+61)<32){
    for(const a of spokes){
      const b=a+theta
      const along=clamp(local.x*Math.cos(b)+local.y*Math.sin(b),38,430)
      g.solid(orbit(b,along,-61,nearest),9.4)
    }
  }
  if(r>359&&r<492&&z>48&&z<190){
    g.solid(dock,25.45)
    const t=clamp((z-78)/58)
    g.solid(orbit(theta,443-38*t,78+58*t,nearest),14.8)
    orbit(theta+Math.PI*.5,25,0,side)
    const u=clamp((146-z)/73)
    for(const s of [-1,1]){
      for(const x of [32,64]){
        g.solid(orbit(theta,398+x*u,146-u*73,nearest).addScaledVector(side,s),8.62)
      }
    }
  }
  if(g.pos.distanceToSquared(mooring)<112*112){
    g.solid(housing,21.2)
    g.solid(nearest.set(-21,0,-1).applyQuaternion(mount).add(mooring),10)
    g.solid(nearest.set(-59,0,-7).applyQuaternion(mount).add(mooring),15)
    if(phase===0)g.solid(mooring,g.age===0?5:7)
    tug(g)
  }
  if(g.age===2&&r<225&&z>relayHeight-227)focus(g,r,z-relayHeight)
  if(g.pos.lengthSq()>orbitLimit*orbitLimit){
    g.pos.setLength(orbitLimit)
    nearest.copy(g.pos).normalize()
    g.vel.addScaledVector(nearest,-Math.max(0,g.vel.dot(nearest)))
    g.note('Orbit limit  ·  Turn back',1)
  }
}

// A dropped payload can be on either side of the wheel. Route the guide
// around the actual pressure wall, leaving the pilot free to steer manually.
// The two service corridors are clear even when the missing arc turns past.
export function detour(g:Game,theta:number,phase:number,objective:Vector3){
  const distance=g.pos.distanceTo(objective)
  if(phase===0&&distance<131||phase===1&&distance<99||phase===2&&distance<81)return null
  local.copy(g.pos).applyQuaternion(inverseFrame)
  destination.copy(objective).applyQuaternion(inverseFrame)
  const r=Math.hypot(local.x,local.y),z=local.z
  let a=Math.atan2(local.y,local.x)
  const go=(radial:number,height:number)=>orbit(a,radial,height,waypoint)
  // Approaching the solar focus from above, sweep past the glass first.
  if(phase===4&&z>relayHeight+37&&r<169)return go(211,Math.max(z,relayHeight+83))
  if(phase===4&&z>relayHeight+1&&r>149)return go(Math.max(234,r),relayHeight-69)
  const targetR=Math.hypot(destination.x,destination.y)
  const sign=destination.z< -17?-1:1
  const h=z*sign
  const low=Math.abs(destination.z)<107
  const inner=targetR<453
  const wrong=low&&(inner?r>399:r<492)
  const aboveDeck=low&&phase===1&&Math.hypot(destination.x-local.x,destination.y-local.y)>164
  if(phase===1&&low&&!wrong&&!aboveDeck&&h>=-29)return null
  if(h>=125){
    if(wrong||aboveDeck){
      a=Math.atan2(destination.y,destination.x)
      return go(inner?Math.min(342,Math.max(123,targetR)):Math.max(530,targetR),161*sign)
    }
    return null
  }
  if(phase===3&&r<445&&h>=-32&&h<92){
    if(r>381)return go(312,32)
    return null
  }
  if(h>=-32&&r>83&&r<377&&targetR<377&&!wrong&&!aboveDeck)return null
  if(h>=98&&!low)return null
  const outside=r>451
  // Leave the cap on its nearest side before changing height.
  if(r>374&&r<508&&Math.abs(z)<86)return go(outside?577:288,z)
  if(r<101&&Math.abs(z)<110)return go(193,z)
  if(!outside&&Math.abs(z+61)<69){
    for(const spoke of spokes){
      const d=angleDiff(spoke+theta,a)
      if(Math.abs(d)<.19)a+=d<0?-.19-d:.19-d
    }
  }
  return go(outside?565:273,159*sign)
}

const normal=V(),surfaceVelocity=V()
function cushion(p:Vector3,v:Vector3,centre:Vector3,radius:number,speed:number){
  const distance=normal.subVectors(p,centre).length()
  if(distance>radius)return
  if(distance<1e-7)normal.copy(axis)
  else normal.divideScalar(distance)
  p.copy(centre).addScaledVector(normal,radius)
  surfaceVelocity.crossVectors(axis,p).multiplyScalar(speed)
  const approach=v.dot(normal)-surfaceVelocity.dot(normal)
  if(approach<0)v.addScaledVector(normal,-approach)
}

// The carrier field keeps the dish off occupied decks. The collision
// projection is evaluated afresh over the analytic free trajectory on
// every tick, so reversing time retraces the approach to the shell.
export function cushionMirror(p:Vector3,v:Vector3,theta:number,speed:number){
  local.copy(p).applyQuaternion(inverseFrame)
  const r=Math.hypot(local.x,local.y),z=local.z
  if(Math.abs(z)<141){
    if(r<79)cushion(p,v,nearest.copy(axis).multiplyScalar(clamp(z,-57,48)),56,speed)
    if(r>364&&r<525){
      let a=sliceAngle(Math.atan2(local.y,local.x)-theta)
      if(a>last)a=a>(last+first+tau)*.5?first:last
      cushion(p,v,orbit(a+theta,451,clamp(z,-62,62),nearest),37.5,speed)
      if(Math.abs(z)>46)cushion(p,v,orbit(a+theta,423,Math.sign(z)*73,nearest),18,speed)
      if(r<448&&Math.abs(z)<71)for(const b of blocks){
        if(Math.abs(a-b.angle)>.057||Math.abs(z-b.z)>19||r<floor-b.height-18)continue
        const size=Math.max(b.wide,b.deep)*.59+8.8
        const along=clamp(r,floor-b.height+1.3,floor-3)
        cushion(p,v,orbit(b.angle+theta,along,b.z,nearest),size,speed)
      }
    }
    if(r<448&&Math.abs(z+61)<41){
      for(const a of spokes){
        const b=a+theta
        const along=clamp(local.x*Math.cos(b)+local.y*Math.sin(b),38,430)
        cushion(p,v,orbit(b,along,-61,nearest),17,speed)
      }
    }
  }
  cushion(p,v,housing,29,0)
}
