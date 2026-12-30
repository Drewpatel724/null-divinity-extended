import type {Game} from './game'
import type {Penumbra} from './voyage/penumbra/sim'
import type {Exodus} from './voyage/shoal/sim'
import type {PhotonSea} from './voyage/umbra/sim'
import {tau,V,smooth} from './math'
import {Euler,Quaternion,Vector3} from 'three'

export const pivot=V(0,-84,47)
export const tilt=1.18
export const turnRate=tau/12
const local=V(),rotation=new Euler(),wrist=new Quaternion()
type Carrier={position:Vector3,quaternion:Quaternion,scale:Vector3}

// Read the actual clocks. One turn of the dial is twelve seconds. While
// the skiff is in view, the third hand follows the clock aboard the skiff.
export function instrument(g:Game){
  const m=g.mission
  const ship=m?.id==='umbra'?m as PhotonSea:undefined
  const hole=m?.id==='penumbra'?m as Penumbra:undefined
  // A launched pair temporarily replaces the free-flight register.
  // One winding of the escaped beam is one turn of the green hand.
  // The rescue clock and coast readout always take precedence.
  const pulse=g.loan.owner?undefined:hole?.probe
  // The pilot keeps the last sampled light age on the HUD. The green
  // blade and small register track the live time contour instead. Never
  // displace a loan, a carried probe, a coast clock or the mirror replay.
  const scan=!pulse&&!g.loan.owner&&hole?.phase===0&&hole.frequency==null&&hole.sounding?.reading?hole.sounding:undefined
  const sailing=m?.id==='shoal'
  const count=sailing?(m as Exodus).afloat:g.journey.rescued
  return {
    lightAge:scan?.delay??null,
    arrival:scan?.target??-1,
    probeRadius:pulse?.r??null,
    probeTurns:pulse?.turns??0,
    rateRatio:pulse?null:hole?.frequency??null,
    gain:hole?.gain??0,
    chime:scan?.matched?Math.max(0,1-(scan.delay-scan.target)*.74):hole&&hole.phase>=2?Math.min(1,.24+hole.call+hole.answer+hole.response+hole.last.flash):ship?.chime.glint??(g.loan.owner ? .64 : m?.distinct ? .27 : 0),
    gift:g.extended&&(!!g.loan.owner||!!m?.distinct||!!pulse||!!scan),
    suit:g.elapsed,
    local:m?.dialEpoch??g.world,
    near:scan?scan.delay:pulse?pulse.turns*12:ship&&ship.phase>=1&&ship.phase<=5?ship.near:
      g.loan.owner&&!hole?.last.active?g.loan.clock(g.loan.owner):hole?.pilotClock??m?.watchTime??null,
    roster:sailing||g.journey.rescued>0,
    count:sailing||g.journey.rescued?count:7429,
    age:g.age,
    rate:g.mode,
    charge:g.freezeCharge
  }
}
export type Reading=ReturnType<typeof instrument>

// The gesture is a rotation of the entire left forearm around the centre
// of the watch. The left glove is mirrored by its parent. The engravings
// have their own reflection so that they remain legible in both eyes.
export function readPose(arm:Carrier,aspect:number,amount:number,time:number,motion:number){
  const t=smooth(0,1,amount)
  const size=Math.min(1,.95*aspect)
  const z=-202+Math.sin(time*1.41)*1.04*motion
  const y=-13+Math.sin(time*1.736)*1.53*motion
  const x=Math.min(35,Math.max(0,(aspect-.69)*44))
  const grip=1-(1-t)*.12
  wrist.setFromEuler(rotation.set(-.243,.157,tilt+.017*Math.sin(time)*motion,'ZXY'))
  const scale=arm.scale.x+(size-arm.scale.x)*t
  local.copy(pivot).multiplyScalar(size).applyQuaternion(wrist)
  local.set(x-local.x,y-local.y,z-local.z)
  arm.position.lerp(local,t)
  arm.position.z+=42*t*(1-t)*motion
  arm.scale.setScalar(scale)
  arm.quaternion.slerp(wrist,t*grip)
}
