import * as T from 'three'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {Form} from '../../harbour-form'
import {V,tau,smooth,mix} from '../../math'
import {q,shapes} from '../../forge'

type Vec=T.Vector3
export enum Part {
  Iron,Steel,Brass,Bronze,Seal,Enamel,Slat,
  Iris,Dial,Cold,Warm,Hot,Relay,Well,Tick,
  Lacquer,Rib,Life,Trace,Motor,Hand,Hood,Lens,Jet,Pupil,Mitt
}
const {Iron,Steel,Brass,Bronze,Seal,Enamel,Slat,Iris,Dial,Cold,Warm,Hot,Relay,Well,Tick,
  Lacquer,Rib,Life,Trace,Motor,Hand,Hood,Lens,Jet}=Part
const armor=mergeVertices(shapes.armor),bolt=mergeVertices(shapes.shaft)
const sector=tau/8
export const blades=12,pivot=35.7,stop=1.06
const polar=(a:number,r:number,z:number)=>V(Math.cos(a)*r,Math.sin(a)*r,z)
const axial=q(Math.PI/2)

type Row=[number,number,number?]
type MapPoint=(u:number,t:number)=>Vec
// Sweep a transverse profile along a turned or curved surface. Each
// cross-section carries the local occlusion of the groove at that depth.
function sweep(f:Form,kind:Part,steps:number,layers:number,locate:MapPoint,shade?:(i:number,j:number)=>number){
  const u=V(),v=V(),normal=V(),points:Vec[]=[],stride=steps+1
  for(let j=0;j<=layers;j++)for(let i=0;i<=steps;i++)points.push(locate(i/steps,j))
  for(let j=0,k=0;j<=layers;j++)for(let i=0;i<=steps;i++,k++){
    u.subVectors(points[i<steps?k+1:k],points[i?k-1:k])
    v.subVectors(points[j<layers?k+stride:k],points[j?k-stride:k])
    normal.crossVectors(v,u).normalize()
    const b=f.point(points[k],normal,i/steps,j/layers,kind,shade?.(i,j)??0)
    if(i&&j)f.face(b-stride-1,b-1,b,b-stride)
  }
}
function turn(f:Form,kind:Part,rows:Row[],steps=72,start=0,arc=tau){
  const zAxis=V(),normal=V()
  for(let j=0;j<rows.length;j++){
    const [r,z,shade=0]=rows[j],prev=rows[Math.max(j-1,0)],next=rows[Math.min(rows.length-1,j+1)]
    const dr=next[0]-prev[0],dz=next[1]-prev[1]
    for(let i=0;i<=steps;i++){
      const a=start+arc*i/steps,x=Math.cos(a),y=Math.sin(a)
      normal.set(-dz*x,-dz*y,dr).normalize()
      const b=f.point(zAxis.set(r*x,r*y,z),normal,i/steps,j/(rows.length-1),kind,shade)
      if(i&&j)f.face(b-steps-2,b-1,b,b-steps-1)
    }
  }
}
// Narrow inset light strips and face-mounted tracks.
function inlay(f:Form,kind:Part,r:number,z:number,width:number,n=80,a=0,arc=tau){
  turn(f,kind,[[r-width*.5,z],[r+width*.5,z]],n,a,arc)
}
function block(f:Form,kind:Part,a:number,r:number,z:number,w:number,h:number,d:number,rounded=false){
  f.part(kind,rounded?armor:shapes.block,polar(a,r,z),V(w,h,d),q(0,0,a))
}
function pin(f:Form,kind:Part,a:number,r:number,z:number,w:number,d:number){
  f.part(kind,bolt,polar(a,r,z),V(w,d,w),axial)
}

// The cylinder and the clear throat follow the contact envelope. Leave
// the annular space behind the front flange free for the open shutter.
function receiver(){
  const f=new Form()
  turn(f,Iron,[[49,-114,.2],[56,-108],[58,-101],[58,-95],[54.1,-90,.4],
    [54.1,-28,.4],[57,-22],[59.7,-18],[59.7,-9],[59,-6],[56.9,-3],[53,-1.2]],80)
  turn(f,Steel,[[58,-96],[59.1,-95],[59.1,-92],[56,-90]],64)
  turn(f,Brass,[[59.4,-18],[60,-17.5],[60,-14.1],[59.7,-13.7]],80)
  turn(f,Cold,[[59.8,-11.6],[59.8,-10.43]],72)
  turn(f,Well,[[30,-94,.91],[30.2,-41,.77],[31.1,-29,.68],[31.8,-12,.26],[32,-4.8,.46]],80)
  turn(f,Steel,[[32,-4.8,.5],[32,-2.9,.3],[32.5,-1.9,.17],[33.1,-1.1],[36,-1.1]],80)
  turn(f,Iron,[[33,-1.21],[37,-1.71],[38,-2.18,.37],[48,-2.1,.13],[50,-1.12],[54,-1.12]],88)
  inlay(f,Hot,32.36,-1.6,.45,96)
  inlay(f,Dial,45.45,-1.36,5.41,120)
  turn(f,Brass,[[47.96,-1.86],[48.47,-.67],[49.38,-.49],[49.98,-1.12]],96)
  turn(f,Brass,[[34,-1.15],[34.42,-.61],[35.6,-.61],[36.16,-1.03]],96)
  for(let i=0;i<8;i++){
    const a=sector*(i+.5)
    block(f,Steel,a,53,-55,8,12,76)
    block(f,Iron,a,52.6,-4.5,8.4,13.6,7.9,true)
    block(f,Brass,a,52.6,-1.25,5.8,9.7,2)
    block(f,Seal,a,52.6,-.34,4.4,7.5,.42)
    block(f,Relay,a,52.6,-.094,2.2,5,.1)
    block(f,Bronze,a,56.9,-55,2.1,6.2,70)
    block(f,Relay,a,58.09,-55,1.2,1.16,63)
    const b=a-sector*.5
    turn(f,Slat,[[54.6,-89],[55.67,-87],[55.67,-30],[54.6,-28]],6,b-.207,.414)
    block(f,Relay,b,30.78,-60,.74,1.13,66)
  }

  // Recessed rear collector. It comes into view first on the return arc.
  turn(f,Iron,[[.01,-111,.57],[18,-111,.43],[21,-114],[30,-114],
    [35,-112,.21],[39,-114.7],[46,-114.7],[51,-111]],68)
  turn(f,Brass,[[32,-113],[33.1,-114.84],[34.2,-114.84],[35,-112]],72)
  inlay(f,Relay,40.9,-114.86,1.19,80)
  turn(f,Cold,[[.012,-112],[15,-112]],52)
  turn(f,Bronze,[[.01,-113],[11.6,-113],[12.5,-112.1]],48)

  // Launch cradle and eight inset power rails inside the well.
  turn(f,Iron,[[.002,-96,.82],[20,-96,.82],[29,-91,.65],[31,-89,.91]],52)
  turn(f,Bronze,[[11,-95],[12,-91],[14,-91],[15,-95]],48)
  inlay(f,Relay,6,-95,11.98,44)
  for(const z of [-86,-65,-52,-39,-24,-14]){
    turn(f,Iron,[[31,z-3,.72],[29,z-2,.27],[28,z],[28.8,z+.61],[31.8,z+1.4,.74]],64)
    inlay(f,z===-39?Warm:Cold,28.7,z+.87,.56,64)
  }

  f.level('near')
  // Split axial bearing races, venetian fins, inspection plates and
  // cryogenic feed lines. The eight shoulders accept the sail spars.
  for(const z of [-85,-79,-33,-27]){
    turn(f,Steel,[[54.5,z-1.8,.6],[56.5,z-.97],[56.5,z+.83],[54.5,z+1.69,.52]],80)
  }
  for(let i=0;i<8;i++){
    const a=sector*i,b=a+sector*.5
    for(const side of [-1,1]){
      const c=b+side*.132
      f.pipe(Seal,polar(c,55.1,-92),polar(c,55.1,-19),1.9,1.9,10)
      f.pipe(Brass,polar(c,56.1,-90),polar(c,56.1,-21),1.07,1.07,10)
      block(f,Steel,c,57,-54,3,4.9,11,true)
      block(f,Enamel,c,58.5,-54,.6,3.1,8)
      block(f,Steel,c,52.3,-2.34,6.7,2,2.95)
      pin(f,Brass,c,52.2,-.61,1.41,.85)
      const d=a+side*.189
      block(f,Steel,d,30.26,-54,3,2.8,78)
      block(f,Relay,d,28.5,-54,.42,.611,70)
      f.pipe(Bronze,polar(d,8.5,-112.95),polar(d+.15,28.4,-112.44),1.31,2.5,8)
    }
    for(let k=0;k<10;k++){
      const z=-39-3.51*k
      turn(f,k===0||k===9?Bronze:Iron,[[55,z-1.3,.64],[57,z-.82],[57,z],[55,z+.44,.71]],6,a-.188,.376)
    }
    for(let k=0;k<5;k++){
      const c=a+(k-2)*.063
      block(f,Seal,c,52,-1.14,3.8,2.2,.69)
      block(f,k===2?Warm:Tick,c,52,-.67,2.98,1.03,.37)
    }
    for(const t of [-1,1]){
      const d=a+t*.175
      block(f,Bronze,d,53.6,-2.4,6.4,2.7,3.7)
      pin(f,Iron,d,53.7,-.54,1.63,.56)
    }
    turn(f,Brass,[[56,-3],[55,-1.17],[54.7,-1.22]],7,a-.207,.414)
    turn(f,Steel,[[57.55,-3.7],[56.1,-2.04],[55.7,-1.95]],7,a-.207,.414)
    for(let k=0;k<5;k++){
      const d=b+(k-2)*.091
      block(f,Iron,d,43.9,-113.9,8.4,1.4,1.91)
      pin(f,Enamel,d,46,-114.7,1.3,.56)
    }
  }
  for(let k=0;k<96;k++){
    const a=k*tau/96,major=k%8===0
    block(f,major?Brass:Steel,a,major?45.49:46.11,-.94,major?4.21:1.53,major?.857:.29,.88)
    if(major){
      block(f,Hot,a,44.89,-.476,2.1,.278,.14)
      pin(f,Iron,a,34.99,-.43,.94,.35)
    }
  }
  for(const r of [43.42,47.86,49.06,34.71])inlay(f,r<48?Steel:Bronze,r,-.43,.16,120)
  return f.geometry()
}

// A blade spans the optical axis. Its cutting edge is the parabola
// through the pivot and centre. The tail clears the bore all the way to
// its stop. The sloping backs tuck beneath the following blade.
export function shutter(){
  const f=new Form()
  const reach=(u:number)=>pivot*(1.4*u-.4)
  const rail=(u:number,h:number,lift:number)=>{
    const x=reach(u),y=.74*x*(x/pivot-1)-h
    const tuck=1.52*(1-smooth(-8.65,1.67,x))
    return V(x,y,-2.51+lift-.077*h-tuck)
  }
  const edge=(kind:Part,rows:Row[])=>sweep(f,kind,28,rows.length-1,
    (u,j)=>rail(u,rows[j][0],rows[j][1]),(_,j)=>rows[j][2]??0)
  edge(Steel,[[0,-.32,.45],[0,.03],[.24,.126],[.36,0]])
  edge(Brass,[[.29,.085],[.43,.079],[.53,.01]])
  sweep(f,Iris,28,9,(u,j)=>rail(u,mix(.47,9+.27*reach(u),j/9),0),
    (_,j)=>j===0?.34:j===9?.54:0)
  return f.geometry()
}

function escapement(){
  const f=new Form()
  turn(f,Bronze,[[36.5,-2,.28],[36.82,-.93],[37.18,-.68],[38.04,-.68],
    [38.25,-1.27,.29],[40.2,-1.27,.29],[40.57,-.57],[41.26,-.58],[41.88,-1.73,.35]],112)
  inlay(f,Relay,39.31,-1.254,.63,96)
  for(let i=0;i<blades;i++){
    const a=tau*i/blades
    block(f,Steel,a,39.53,-.722,6.04,4.22,1.1)
    block(f,Brass,a,39.49,-.233,4.11,2.59,.28)
    for(const s of [-1,1]){
      const b=a+s*.124
      block(f,Iron,b,39.23,-1.12,3.21,.85,.76)
    }
  }
  f.level('near')
  for(let i=0;i<144;i++){
    const a=tau*i/144,major=i%12===0
    if(major)pin(f,Iron,a,39.56,-.136,.74,.222)
    else{
      block(f,i%3===0?Brass:Steel,a,41.72,-.95,1.64,.947,1.1)
      if(i%2===0)block(f,Iron,a,37.92,-.859,2.35,.538,.963)
    }
  }
  return f.geometry()
}

// The jaws close around the engine shroud. The raised nozzle ring
// remains in the hatch behind the departing boat.
function cradle(){
  const f=new Form()
  turn(f,Seal,[[9.7,-63,.73],[9.72,-43],[10.8,-39.3],[15.2,-39.7],[20,-59,.58]],64)
  turn(f,Bronze,[[10.65,-42],[10.93,-38.6],[11.75,-38.33],[12.12,-40]],72)
  inlay(f,Warm,13.72,-39.23,.76,72)
  for(let i=0;i<8;i++){
    const a=i*sector,b=a+sector*.5
    f.pipe(Iron,polar(a,12,-51),polar(a,29,-53),3.38,4.7,8)
    f.pipe(Brass,polar(a,12,-44),polar(a,29,-47),1.56,1.96,8)
    block(f,Bronze,b,14,-34,2.3,4.12,16)
    block(f,Steel,b,16.5,-36,3.36,6,14,true)
    block(f,Enamel,b,14,-26,3.2,5.66,2.55,true)
    block(f,Relay,b,14,-24.61,.76,3.67,.32)
    block(f,Iron,b,20.5,-42,7.84,4,8)
    f.level('near')
    for(const s of [-1,1]){
      const c=b+s*.17
      f.pipe(Brass,polar(c,16,-32),polar(c,29.4,-39),.86,1.26,8)
      pin(f,Steel,c,14,-24.72,.52,.54)
    }
    for(let j=0;j<6;j++){
      block(f,j%2===0?Seal:Steel,b,17.8,-32-1.95*j,2.74,6.72,1.26)
    }
    f.level('both')
  }
  return f.geometry()
}

// From the conical engine bell to the porthole. Twin bronze keel strips
// protect a deep black, fluted pressure jacket on each of the eight ribs.
function vessel(){
  const f=new Form()
  turn(f,Enamel,[[3.21,-15],[5.04,-13],[6.83,-11.29],[7.91,-9],[8.88,-5],
    [9.42,0],[9.67,3],[9.4,6.7],[9.24,8.2],[8.51,10.8],[7.2,13],[5.1,15.2]],72)
  const body:Row[]=[[4.46,-14.2,.58],[5.78,-12.81,.32],[7.21,-11],[8.64,-8.37],
    [9.99,-4.9],[10.92,-1.5],[11.21,2],[11.21,4.41],[10.88,7.21],[10.43,9.28],
    [9.6,11.23],[8.06,13.42],[7.16,14.1,.3]]
  const rib=(a:number,kind:Part,profile:Row[])=>{
    sweep(f,kind,body.length-1,profile.length-1,(u,j)=>{
      const [r,z]=body[Math.round(u*(body.length-1))],[b,lift]=profile[j]
      return polar(a+b,r+lift,z)
    },(i,j)=>Math.max(body[i][2]??0,profile[j][2]??0))
  }
  for(let i=0;i<8;i++){
    const a=(i+.5)*sector
    rib(a,Lacquer,[[-.341,-1.46,.84],[-.334,-.32,.32],[-.305,-.047],[-.248,.115],
      [-.16,.29],[0,.342],[.16,.29],[.248,.115],[.305,-.047],[.334,-.32,.32],[.341,-1.46,.84]])
    rib(a,Life,[[.341,-.61],[sector-.341,-.61]])
    rib(a,Rib,[[-.052,.314,.22],[-.035,.596],[0,.651],[.035,.596],[.052,.314,.22]])
    f.level('near')
    for(const s of [-1,1]){
      const c=a+.289*s,b=a+.101*s
      rib(c,Brass,[[-.011,.032],[-.008,.134],[.008,.134],[.011,.032]])
      rib(b,Seal,[[-.009,.347],[.009,.347]])
      block(f,Bronze,c,11.158,4.48,.61,.805,1.63)
      block(f,Steel,c,11.456,4.49,.22,.515,1.29)
    }
    for(let j=0;j<4;j++){
      const z=-.28+.86*j
      block(f,Steel,a,11.72,z,.36,1.03,.519)
      block(f,Life,a,11.926,z,.09,.571,.159)
    }
    f.level('both')
  }
  // Raised circumferential lock bands.
  turn(f,Iron,[[9.97,-6.6,.59],[10.43,-6.28],[10.79,-5.66],[10.93,-4.56],[10.54,-4.27]],72)
  turn(f,Brass,[[10.69,-5.76],[10.86,-5.56],[10.95,-5.21],[10.92,-4.94]],72)
  turn(f,Bronze,[[10.98,6.14,.26],[11.76,6.2],[11.74,6.54],[11.08,6.67,.23]],72)
  turn(f,Brass,[[10.86,6.96],[11.58,7.02],[11.52,7.35],[10.93,7.45,.3]],72)
  turn(f,Cold,[[11.422,6.66],[11.381,6.94]],72)
  // Shadowed throat, light well and faceted nose collar.
  turn(f,Hood,[[.001,11.09],[2.3,11.14],[4.45,11.62],[5.2,12.53]],64)
  turn(f,Seal,[[5.13,12.3,.65],[4.94,15.16,.29],[4.91,16.44,.11],[5.77,16.35],[7.12,14.52],[8.2,13.24]],72)
  turn(f,Brass,[[4.9,16.09],[4.95,16.41],[5.11,16.62],[5.64,16.62],[5.91,16.32],[6.71,15.13]],80)
  turn(f,Rib,[[5.96,16.07],[6.31,16.12],[6.51,15.81],[6.57,15.34],[7,14.98],[8.46,13.36],[8.54,12.57]],80)
  turn(f,Life,[[5.81,16.46],[6.04,16.31],[6.21,16.03]],80)
  turn(f,Bronze,[[6.57,15.61],[7.07,15.41],[7.12,15.28],[7.85,14.73],[8.43,14.15],[8.61,13.55],[8.62,13.08]],80)
  turn(f,Enamel,[[7.16,15.35],[7.94,14.77],[8.41,14.28]],80)
  // A curved repeater of the telemetry carried aboard Aster.
  const start=-Math.PI*.5-.621
  turn(f,Seal,[[6.38,16.07],[6.74,16.24],[8.53,15.38],[8.64,14.72],[8.71,13.17]],28,start-.054,1.35)
  sweep(f,Trace,26,1,(u,j)=>polar(start+1.242*u,8.419-j*1.724,15.478+j*.82))
  for(let i=0;i<12;i++){
    const a=tau*i/12
    if(i!==8&&i!==9&&i!==10){
      f.part(Seal,armor,polar(a,7.664,14.72),V(1.74,.83,1.12),q(0,.422,a,'ZYX'))
      f.part(Bronze,armor,polar(a,7.587,14.9),V(1.32,.58,1.09),q(0,.422,a,'ZYX'))
      pin(f,Life,a,7.74,15.47,.279,.31)
    }
  }

  // Deep seated exhaust chamber with a split retaining collar.
  turn(f,Steel,[[.02,-12.9],[2.96,-13.8],[4.48,-14.74],[4.89,-14.01],[6.93,-11.98],[7.71,-10.44]],56)
  turn(f,Motor,[[.01,-13.33],[1.93,-13.89],[2.8,-15.1],[3.48,-16.77]],52)
  turn(f,Bronze,[[3.37,-16.62],[3.54,-17.37],[4.02,-17.39],[4.31,-17.07],[4.03,-15.4],[4.42,-14.42]],64)
  inlay(f,Life,3.84,-17.42,.18,56)
  turn(f,Steel,[[3.99,-16.14],[4.78,-15.96],[4.92,-15.03],[4.7,-13.88]],56)
  for(let i=0;i<8;i++){
    const a=i*sector
    block(f,Iron,a,5.66,-13.19,1.63,2.03,3.91,true)
    pin(f,Brass,a,5.61,-15.02,1.48,.69)
    pin(f,Motor,a,5.61,-15.43,.91,.21)
  }
  f.level('near')
  for(let i=0;i<32;i++){
    const a=tau*i/32
    pin(f,Iron,a,5.39,16.58,.221,.189)
    if(i%4===0){
      pin(f,Steel,a,5.39,16.71,.124,.136)
      block(f,Bronze,a,10.21,-4.9,1.42,1.85,2.84)
      block(f,Steel,a,10.95,-4.9,.42,1.38,1.93)
      const l=polar(a,9.83,9.05)
      f.part(Rib,armor,l,V(1.52,1.47,1.63),q(0,.221,a,'ZYX'))
      f.part(Seal,armor,polar(a,10.618,9.23),V(.179,.992,1.27),q(0,.221,a,'ZYX'))
      f.box(Life,polar(a,10.698,9.22),V(.106,.54,.12),q(0,.221,a,'ZYX'))
    }
    block(f,Steel,a,4.45,-16.1,.69,.24,1.84)
  }
  inlay(f,Iron,5.22,16.64,.048)
  inlay(f,Brass,6.18,16.131,.06)
  return f.geometry()
}

export function glazing(){
  const f=new Form()
  turn(f,Lens,[[.001,17.29],[1,17.26],[2.21,17.09],[3.3,16.87],[4.12,16.61],[4.99,16.345]],64)
  return f.geometry()
}

// A silhouette behind a small ice-covered lens. Model the palm, padded
// fingers and the pressure sleeve separately so their overlaps survive
// oblique views through the opening. The pivot sits inside the cuff.
export function glove(){
  const f=new Form()
  const palm=[
    [-3.96,1.34,.78],[-1.66,1.12,.68],[-1.12,1.04,.71],[-.6,.92,.67],
    [0,.933,.701],[.63,1.173,.796],[1.23,1.451,.765],[1.94,1.458,.645],
    [2.3,1.421,.56],[2.68,1.273,.384],[2.79,1.057,.01]
  ]
  sweep(f,Part.Mitt,25,palm.length-1,(u,j)=>{
    const [y,w,d]=palm[j],x=w*Math.sin(u*tau)
    const thenar=.29*Math.exp(-2*((x+.59)**2+(y-1.15)**2))
    return V(x,y-.23*(x/w)**2,(d+thenar)*Math.cos(u*tau)+Math.min(0,y+1.03)*.712)
  })
  const fingers=[
    [-.73,1.09,-.978,2.26,.523],[-.959,2.27,-.256,2.66,.395],[-.317,2.341,-.041,2.962,.392],
    [.382,2.192,.178,2.705,.38],[1.012,2.048,.394,2.119,.344]
  ]
  const pads=[[-.18,.136,.66],[-.05,1,.36],[.051,1.072,.12],[.27,.97],
    [.331,1],[.37,.828,.32],[.411,.971],[.64,.924],[.697,.789,.32],[.74,.882],
    [.86,.856],[.945,.721],[.989,.42],[1.004,.01]]
  for(const [x,y,a,l,r] of fingers){
    const s=Math.sin(a),c=Math.cos(a)
    sweep(f,Hand,14,pads.length-1,(u,j)=>{
      const [t,h]=pads[j],dx=r*h*Math.sin(u*tau)
      const curl=.3*t,tip=t*l*Math.cos(curl*.5)
      return V(x+c*dx+s*tip,y-s*dx+c*tip,(a<-.5?.21:0)+r*h*Math.cos(u*tau)+t*l*Math.sin(curl*.5))
    },(_,j)=>pads[j][2]??0)
  }
  const cuff:Row[]=[[-1.45,1.14],[-1.3,1.212],[-.871,1.252],[-.71,1.124],[-.46,1.165],[-.31,1.107],[.06,.879]]
  sweep(f,Enamel,20,cuff.length-1,(u,j)=>{
    const [y,w]=cuff[j]
    return V(w*Math.sin(u*tau),y,w*.787*Math.cos(u*tau))
  })
  sweep(f,Brass,24,3,(u,j)=>{
    const w=j===0||j===3?1.14:1.282
    return V(w*Math.sin(u*tau),-.866+.071*j,w*.811*Math.cos(u*tau))
  })
  f.part(Iron,armor,V(.27,-.94,.901),V(1.35,.829,.374))
  f.box(Life,V(.27,-.94,1.111),V(.879,.114,.068))
  return f.geometry()
}

export function plume(){
  const f=new Form()
  turn(f,Jet,[[3.45,-17],[3.5,-18],[2.46,-21],[3.19,-26],[1.83,-42],[.001,-62]],24)
  return f.geometry()
}


// Keep this ordering in the visibility bake. The sliding iris, pressure
// glove and transparent lens all move independently of the solid body.
export function castings(){
  return [receiver(),cradle(),escapement(),vessel()] as const
}

// Preserve the bearing, lit spokes, bell and aperture when the individual
// ribs are less than a pixel wide. These replace all of the near castings.
export function distantReceiver(){
  const f=new Form()
  turn(f,Iron,[[.01,-114,.61],[48,-114],[58,-103],[58,-95],[55,-91,.27],
    [55,-28,.24],[60,-18],[60,-9],[54,-2],[32,-1]],32)
  inlay(f,Bronze,31,-114.2,4.5,32)
  inlay(f,Relay,41,-114.37,2.87,32)
  inlay(f,Well,16,-43,31.99,32)
  turn(f,Well,[[32,-2,.22],[32,-43,.71]],32)
  inlay(f,Brass,47,-.92,3.5,48)
  inlay(f,Hot,33,-.74,1.04,48)
  inlay(f,Dial,43,-.86,5.8,48)
  inlay(f,Relay,38.83,-.84,1.3,48)
  turn(f,Cold,[[60,-12],[60,-9.71]],32)
  inlay(f,Part.Pupil,16.16,-2.51,32.31,36)
  for(let i=0;i<8;i++){
    const a=(i+.5)*sector
    block(f,Bronze,a,54.2,-58,7,11,75)
    block(f,Relay,a,57.81,-58,.71,2.2,68)
    block(f,Relay,a,52.29,-.91,3,6,1.1)
    block(f,Brass,a,39.55,-.83,4.1,3.88,.91)
    const b=a-sector*.5
    block(f,Steel,b,55,-56,3.2,16,32)
    for(const d of [-.206,.206])block(f,Brass,b+d,55,-57,2.93,3,68)
  }
  return f.geometry()
}

export function distantVessel(){
  const f=new Form()
  turn(f,Lacquer,[[3.67,-17],[4.94,-14],[8.71,-9],[11.51,-2],[11.52,5],[10.36,10],[7.5,14],[5.9,16]],20)
  turn(f,Bronze,[[11.54,5.47],[11.57,6.92]],20)
  turn(f,Brass,[[5,16.48],[6.24,16.48],[8.77,13.4]],20)
  inlay(f,Hood,2.58,16.19,5.14,20)
  inlay(f,Life,5.75,16.59,.7,20)
  inlay(f,Motor,1.89,-17.19,3.76,16)
  for(let i=0;i<8;i++){
    const a=i*sector
    for(const [kind,offset,lift] of [[Life,0,0],[Brass,.367,.17]]){
      const rows=[[4.86,-14.5],[9.07,-9],[11.75,-2],[11.75,5],[10.66,10],[7.89,14]]
      sweep(f,kind,rows.length-1,1,(u,j)=>{
        const [r,z]=rows[Math.round(u*(rows.length-1))]
        return polar(a+offset+(j-.5)*.115,r+lift,z)
      })
    }
  }
  return f.geometry()
}
