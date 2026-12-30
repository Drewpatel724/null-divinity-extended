import type {Shared} from './sky'
import type {Game} from './game'
import type {Penumbra} from './voyage/penumbra/sim'
import type {Second} from './voyage/second/sim'
import type {Ocean} from './voyage/ocean/sim'
import type {Archive} from './voyage/archive/sim'
import {fragment,type Fragment} from './voyage/archive/fold'
import {plane,heart,egg} from './voyage/eater/anatomy'
import {sun} from './voyage/eater/assist'
import type {Eater} from './voyage/eater/sim'
import {smooth} from './math'

let sky:Fragment|undefined
// In a borrowed world its own sources illuminate metal. These are actual
// source directions in world space, shared by all the plates and joints.
// Sources use local time, including the undersea focus and cardiac pulse.
export function incident(u:Shared,g:Game){
  const m=g.mission,S=u.uLocalSun.value,L=u.uLocalKey.value,F=u.uLocalRim.value
  const eye=u.uEye.value
  // A near emitter has a direction and apparent area of its own. Update
  // these from the object, in the same world frame as the suit's sky.
  // Use an upward normal at coincidence to avoid a zero unit vector.
  const emitter=u.uPractical.value,light=u.uPracticalRGB.value
  emitter.set(0,1,0);light.set(0,0,0)
  u.uWater.value=0
  if(!m)return
  if(m.id==='second'){
    const cabin=m as Second
    emitter.set(.03,.53,.705).applyQuaternion(cabin.launch.quaternion).add(cabin.launch.position).sub(eye)
    const d2=emitter.lengthSq()
    if(d2<1e-6)emitter.set(0,1,0)
    emitter.normalize()
    light.set(1.72,.751,.244).multiplyScalar((1+.41*cabin.response)*6.6/(3+d2))
  }
  if(m.id==='penumbra'){
    const well=m as Penumbra
    emitter.subVectors(well.seed,eye)
    const d2=emitter.lengthSq()
    if(d2<1e-6)emitter.set(0,1,0)
    emitter.normalize()
    const pulse=well.divided?smooth(0,.062,well.after)*(1-smooth(.062,1.24,well.after)):0
    light.set(2.91,1.376,.232).multiplyScalar((.11+Number(well.riding)*.54+1.87*pulse)*5400/(3000+d2))
    const close=smooth(3800,440,eye.length())
    S.set(eye.z*.44-eye.x,154-eye.y,-eye.x*.44-eye.z).normalize()
    L.set(1.36,.73,.39).multiplyScalar(.91+.92*close)
    F.set(.19,.49,.93)
    if(g.age===0)F.set(.141,.76,1.14)
    if(g.age===2){L.set(.62,.39,1.61).multiplyScalar(1+close);F.set(.11,.77,.94)}
  }
  if(m.id==='ocean'){
    const ocean=m as Ocean
    const water=u.uWater.value=smooth(-32,47,ocean.depthAt(eye))
    S.set(-.56753,.53233,-.62812).normalize()
    L.set(1.62-1.42*water,.667+.424*water,.197+1.09*water)
    F.set(.079,.659,.819).multiplyScalar(.976+.24*water)
  }
  if(m.id==='archive'){
    const a=m as Archive
    if(!sky||sky.address!==a.address)sky=fragment(a.address)
    S.copy(sky.sun)
    L.set(1.23,.513+sky.tint*.25,.225+.078*sky.tint)
    F.set(.31,.51,1.02)
    if(sky.story===1){L.set(.94,.63,.32);F.set(.21,.69,.96)}
    if(sky.story===2)F.set(.56,.31,.84)
    if(sky.story===3){L.set(1.43,.26,.097);F.set(.28,.42,.71)}
    if(g.age===2)F.set(.53,.267,.99)
  }
  if(m.id==='eater'){
    const e=m as Eater
    const inBody=smooth(plane+97,plane-89,eye.z)
    const flare=smooth(0,1.45,e.ignition)*(1-smooth(1.8,4.9,e.ignition))
    const pulse=e.systole*.69+.22*Math.sin(3.4*g.world)
    S.copy(egg).lerp(heart,smooth(egg.z+38,egg.z-107,eye.z))
    S.lerp(sun,1-inBody).sub(eye)
    if(S.lengthSq()<.001)S.set(0,1,0)
    S.normalize()
    L.set(1.21+inBody*.33,.563-inBody*.248,.163+inBody*.134)
    L.multiplyScalar(1+1.6*flare+inBody*pulse)
    F.set(.17+inBody*.18,.54,.776).multiplyScalar(1+.54*inBody*(1.-pulse))
    if(g.age===2){L.set(.59,.21,1.73);F.set(.17,.71,.859)}
    if(g.age===0){L.set(.56,1.165,1.39);F.set(1.04,.64,.239)}
  }
}
