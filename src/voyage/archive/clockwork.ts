import * as T from 'three'
import {q,spin} from '../../forge'
import {axes,depth,toothProfile} from '../../escapement'
import {V,Z,tau} from '../../math'
import {Carve,M,polar} from '../parallax/stonework'
import {MOVEMENT,WINDING,wheelCenter} from './fold'
import type {Archive} from './sim'

const face=q(Math.PI*.5)
const hub=axes[0][1]

/** The archive drive has the module and involute of the instrument on the
 * player's wrist. One workshop millimetre is one metre here. */
export function gearShape(i:number){
  const r=axes[i][2],teeth=i?16:32
  const profile=toothProfile(r)
  const section=new T.Shape()
  for(let k=0;k<teeth;k++){
    for(let j=0;j<profile.length;j++){
      const [radius,phi]=profile[j]
      const a=k*tau/teeth+phi
      const x=radius*Math.cos(a),y=radius*Math.sin(a)
      if(!j&&!k)section.moveTo(x,y)
      else section.lineTo(x,y)
    }
  }
  section.closePath()
  // Cut the barrel on a lathe before extruding the tooth outline.
  const clearance=new T.Path()
  clearance.absarc(0,0,r-depth-.41,0,tau,true)
  section.holes.push(clearance)
  return section
}

function gear(i:number,mat:T.ShaderMaterial){
  const r=axes[i][2],teeth=i?16:32
  const f=new Carve(5471)
  const finish=i===0?M.Gold:i<3?M.Brass:M.Steel
  f.rim(r-depth-.44,.29,.84,0,finish,teeth*2,1.02)
  f.rim(r-depth-.64,.16,.54,.083,M.Gold,teeth*2,1.03)
  f.put('drum',M.Brass,V(),V(2.61,1.48,2.61),face)
  f.put('hex',M.Slate,V(0,0,.71),V(2.16,.37,2.16),face)
  f.put('drum',M.Pitch,V(0,0,.97),V(1.15,.32,1.15),face)
  f.put('gem',M.Live,V(0,0,1.24),V(.97,.94,.45),q(),1.41)
  for(let j=0;j<6;j++){
    const a=j*tau/6
    const arm=polar(a,(r+.52)*.5)
    const angle=spin(Z,a)
    f.put('plate',finish,arm,V(i?.39:.58,r-1.84,.54),angle)
    if(!i)f.box(M.Pitch,arm.clone().add(V(0,0,.31)),V(.15,r-2.41,.11),angle)
    f.put('hex',M.Gold,polar(a,.89,.96),V(.23,.21,.23),face)
  }
  const mesh=f.bake('Watch / '+(i?'pinion '+i:'centre wheel'),mat)
  const geo=new T.ExtrudeGeometry(gearShape(i),{
    depth:.64,curveSegments:teeth,bevelSegments:1,bevelThickness:.048,bevelSize:.024,steps:1
  })
  geo.translate(0,0,-.32)
  const pos=geo.attributes.position
  const n=pos.count,uv=new Float32Array(n*4),paint=new Float32Array(n*4)
  for(let j=0;j<n;j++){
    const x=pos.getX(j),y=pos.getY(j)
    uv.set([x,y,0,0],j*4);paint.set([finish,.64,1,0],j*4)
  }
  geo.setAttribute('uv4',new T.BufferAttribute(uv,4))
  geo.setAttribute('coat',new T.BufferAttribute(paint,4))
  const teethMesh=new T.Mesh(geo,mat)
  teethMesh.name='Watch / '+teeth+' involute teeth'
  mesh.add(teethMesh)
  return mesh
}

function casing(mat:T.ShaderMaterial){
  const f=new Carve(1864)
  f.put('drum',M.Pitch,V(0,0,-1.74),V(41.57,2.26,41.57),face)
  f.rim(20.24,1.41,2.1,-.84,M.Gold,72)
  f.rim(21.37,.79,2.71,-.41,M.Brass,72,.97)
  f.rim(19.23,.49,2.4,-.17,M.Steel,72,.98)
  f.rim(18.6,.23,.37,.44,M.Live,72,.93,0,tau,.41)
  for(let i=0;i<60;i++){
    const a=tau*i/60
    const main=i%5===0
    f.box(main?M.Gold:M.Pearl,polar(a,17.28,-.12),V(main?.47:.13,main?2.14:1.04,.28),spin(Z,a))
    if(main){
      f.put('hex',M.Pearl,polar(a,20.24,.96),V(.91,.51,.91),face)
      f.box(M.Pitch,polar(a,20.24,1.27),V(.131,.62,.12),spin(Z,a*.5))
      f.put('plate',M.Slate,polar(a,23.49,-1.17),V(4.46,5.24,4.58),spin(Z,a))
      f.put('plate',M.Brass,polar(a,23.06,1.03),V(3.71,4.24,.82),spin(Z,a))
    }
  }
  for(let i=0;i<5;i++){
    const [x,y,r]=axes[i]
    // Inset jewel bearings and a dished backing ring for each gear.
    const w=r*2-.29
    f.put('drum',M.Brass,V(x,y-hub,-.51),V(w,.34,w),face)
    f.put('drum',M.Glass,V(x,y-hub,-.312),V(w-.26,.16,w-.26),face)
    f.put('drum',M.Steel,V(x,y-hub,-.18),V(w*.58,.14,w*.58),face)
    f.put('drum',M.Pitch,V(x,y-hub,-.07),V(w*.49,.15,w*.49),face)
    f.put('drum',M.Gold,V(x,y-hub,.068),V(1.77,.38,1.77),face)
    f.put('hex',M.Brass,V(x,y-hub,.36),V(1.43,.37,1.43),face)
    f.fine=true
    for(let k=0;k<24;k++){
      const a=k*tau/24
      const offset=polar(a,r*.736,-.126).add(V(x,y-hub,0))
      f.box(k%3===0?M.Steel:M.Brass,offset,V(.131,r*.19,.14),spin(Z,a))
    }
    f.fine=false
  }
  // The quartet of numeral drums reads the address of this memory.
  f.put('plate',M.Brass,V(0,11.21,-.24),V(12.04,5.1,1.16))
  f.put('plate',M.Slate,V(0,11.21,.18),V(11.51,4.63,.92))
  f.w=7
  f.box(M.Quartz,V(0,11.21,.612),V(10.73,4.01,.47))
  f.w=0
  for(const k of [-1,1]){
    f.rail(V(k*3.1,8.89,.17),V(k*9.11,3.57,.17),1.3,M.Steel,.67,1,'plate')
    f.rail(V(k*3.1,8.89,.53),V(k*9.11,3.57,.53),.23,M.Brass,.09)
    f.put('drum',M.Gold,V(k*9.1,3.57,.2),V(2.3,.79,2.3),face)
    f.put('hex',M.Slate,V(k*9.1,3.57,.59),V(1.51,.41,1.51),face)
    f.box(M.Pitch,V(k*9.1,3.57,.814),V(.18,1.26,.12),spin(Z,k*1.14))
    f.rail(V(k*12.3,5.12,-.22),V(k*7.3,10.36,-.22),.83,M.Brass,.68,1,'plate')
    f.put('gem',M.Live,V(k*9.88,7.46,.31),V(.46,.46,.47),q(),.68)
  }
  f.fine=true
  for(let j=0;j<240;j++){
    const a=tau*j/240
    f.box(M.Steel,polar(a,17.88,-.087),V(.056,.37,.096),spin(Z,a))
  }
  f.fine=false
  // Five paired windows correspond to the five failed shelters.
  for(let i=0;i<5;i++){
    const x=(i-2)*4.17
    f.put('plate',M.Brass,V(x,-10.97,.063),V(3.78,3.52,.89))
    f.put('plate',M.Pitch,V(x,-10.97,.346),V(3.41,3.26,.85))
  }
  return f.bake('Chronograph / split ceramic plate',mat)
}

function chronometer(mat:T.ShaderMaterial){
  const f=new Carve()
  // A perimeter sweep follows the outside world. Lending time makes
  // the gear train slip visibly ahead of this immobile second hand.
  f.put('taper',M.Gold,V(0,16.95,1.08),V(1.37,4.62,.39),q(0,0,tau*.5))
  f.put('prism',M.White,V(0,17.11,1.27),V(.62,3.36,.27),q(),1.28)
  f.put('drum',M.Steel,V(0,19.16,1.03),V(2.3,.39,2.3),face)
  f.put('drum',M.Brass,V(0,19.16,1.26),V(1.75,.41,1.75),face)
  f.put('hex',M.Pearl,V(0,19.16,1.46),V(1.01,.38,1.01),face)
  f.rim(19.16,.21,.19,1.14,M.Gold,24,.94,-.99,0)
  for(let k=0;k<16;k++){
    const a=k*.043
    f.box(M.Live,polar(a,18.41,.96),V(.46,.22,.16),spin(Z,a),1.13-k*.064)
  }
  return f.bake('Chronograph / outside time',mat)
}

export class Movement{
  root=new T.Group()
  wheels
  sweep
  lamps:T.Mesh[]=[]
  constructor(mat:T.ShaderMaterial,copper:T.ShaderMaterial){
    this.root.position.copy(MOVEMENT)
    this.root.quaternion.copy(WINDING)
    this.sweep=chronometer(mat)
    this.root.add(casing(mat),this.sweep)
    this.wheels=axes.map((_,i)=>gear(i,copper))
    this.root.add(...this.wheels)
    const letters=new Carve()
    for(let i=-1;i<=1;i++)letters.box(M.Gilt,V(i*.76,0,0),V(.42,1.78,.41),q(),1.51)
    const mesh=letters.bake('Vesper / windows opened',mat)
    for(let i=0;i<5;i++){
      const lamp=mesh.clone()
      lamp.position.set((i-2)*4.17,-10.97,1.03)
      this.root.add(lamp);this.lamps.push(lamp)
    }
  }
  update(m:Archive,time:number,coarse:boolean,preview:boolean){
    const phase=m.turned
    const driver=-m.watchTime*tau/12
    this.sweep.rotation.z=-time*tau/12
    this.wheels.forEach((wheel,i)=>{
      const d=1-phase
      // Each wheel comes home through a separate axis. At full travel the
      // teeth interleave at the same offsets used by the wrist model.
      const a=i*2.411+.13
      const root=.69*Math.sin(time*.44+i)
      wheelCenter(i,phase,time,wheel.position)
      wheel.rotation.set((root+.44)*d,Math.cos(a)*.86*d,i===0?driver:i<3?-2*driver+tau/32:2*driver,'ZXY')
      wheel.children[0].visible=!preview||!coarse
    })
    this.lamps.forEach((light,k)=>{light.visible=m.awake>k})
  }
}
