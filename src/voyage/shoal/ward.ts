import {Euler,type Vector3,type Quaternion} from 'three'
import {V} from '../../math'
import type {Exodus} from './sim'

// The pressure hulls move independently. The clinic's service lock and the
// bird both use the port deck as their local inertial frame.
export const hatch=V(-9.14,2.27,24.76)
export const opening=V(1.03,.57,0)
export const paneTouch=V(.093,1.228,-.014)
export const shutAt=.533,firstKnock=.88,secondKnock=.992
const angles=new Euler()
export function deckPose(m:Exodus,t:number,side:number,p:Vector3,q:Quaternion){
  const gap=side*(m.phase<3?0:m.breach)
  p.copy(m.ark)
  p.x+=gap*(12.72+3.54*Math.sin(t*.41))
  p.y+=gap*(7+3.1*Math.cos(t*.54))
  p.z+=gap*6.4
  q.setFromEuler(angles.set(.039*Math.sin(t*.28)+gap*.192+m.lift*.34,
    m.yaw+gap*.26,gap*(.39+.15*Math.cos(t*.87))+.129*Math.sin(t*.37),'YXZ'))
}
