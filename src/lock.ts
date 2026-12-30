import {V,basis,SEAL,smooth,angleDiff,clamp} from './math'
import type {Game} from './game'

// In the ship's coordinate system each arm is a broken annular sector.
// Presentation and flight share the two sliding, rotating frames.
export const lockOrientation=basis(V(-.28,.42,.875).normalize())
const inverse=lockOrientation.clone().invert()
const local=V(),contact=V()
const halfArc=1.397
const halfTurn=Math.PI*.5
export function lockOpening(g:Game){
  return g.stage>=3&&g.age!==0?smooth(0,1.29,g.now-g.shattered):0
}
export function lockRotation(g:Game,opened:number){
  return .07*Math.sin(g.world*.23)-.86*opened
}
export function lockCenter(turn:number,index:number){
  return turn+.14+halfTurn+index*Math.PI
}
export function lockCollision(g:Game){
  if(g.pos.distanceToSquared(SEAL)>57*57)return
  const opened=lockOpening(g),turn=lockRotation(g,opened)
  if(opened<.97)g.solid(SEAL,(1-opened)*(g.age===1&&g.stage===2?12.3:15.6))
  for(let i=0;i<2;i++){
    const a=lockCenter(turn,i)
    const dx=-Math.sin(a)*opened*19,dy=Math.cos(a)*opened*19
    local.subVectors(g.pos,SEAL).applyQuaternion(inverse)
    if(Math.abs(local.z)>8)continue
    const polar=Math.atan2(dx-local.x,local.y-dy)
    const t=a+clamp(angleDiff(a,polar),-halfArc,halfArc)
    contact.set(dx-Math.sin(t)*19.9,dy+Math.cos(t)*19.9,clamp(local.z,-2.62,2.62))
    contact.applyQuaternion(lockOrientation).add(SEAL)
    g.solid(contact,5.18)
  }
}
