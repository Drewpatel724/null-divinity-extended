import type {Vector3} from 'three'
import {V,clamp,rng,smooth,tau} from '../../math'

// Depth increases along the route. Distances are metres in the player's frame.
export const JET=846, CLEFT=1197, SCAR=2356, RIM=3630
export const FOUNT=V(-98,112,-1862)
export const PULSAR=V(3950,2260,-9670)
export const NEEDLE=V(-44,0,-JET)
export const EXIT=V(55,523,-4100)
export const EMBER=V(2.25,.54,.065),ICE=V(.13,1.29,2.67),WARM=V(1.7,1.12,.57)

// The artist's path is shared between the ice mesh, contact solver and flight
// director. Keep the canyon flying smoothly around the tighter hairpins.
export function axis(s:number){
  return -44*smooth(310,690,s)+74*smooth(902,1160,s)+132*smooth(1200,1460,s)
    -260*smooth(1450,1862,s)+123*smooth(1862,2280,s)
    -247*smooth(2490,2900,s)+352*smooth(2900,3430,s)-75*smooth(3440,3750,s)
}
export function altitude(s:number){
  return 20*smooth(0,280,s)-52*smooth(380,805,s)+37*smooth(865,1220,s)
    +65*smooth(1250,1500,s)+42*smooth(1510,1862,s)-47*smooth(1900,2260,s)
    +94*smooth(2410,2700,s)-104*smooth(2700,2990,s)+382*smooth(3010,3710,s)
}
export function width(s:number){
  return 214+53*Math.sin(s*.0108)+87*smooth(60,320,s)-120*smooth(910,1180,s)*(1-smooth(1190,1460,s))
    +81*smooth(1320,1610,s)+225*smooth(2960,3830,s)
}
export function bed(s:number){
  return altitude(s)-118-12*Math.sin(s*.015)-54*smooth(1290,1580,s)+67*smooth(3020,3610,s)
}
export function center(s:number,p:Vector3){
  return p.set(axis(s),altitude(s),-s)
}
export function guide(s:number,side:number,p:Vector3){
  center(s,p)
  p.x+=side*115*smooth(515,807,s)*(1-smooth(886,1097,s))
  p.y+=27*smooth(555,840,s)*(1-smooth(835,1150,s))
  return p
}
export function leader(t:number,p:Vector3){
  return p.set(-67*Math.sin(t*.276-.37),33+23*Math.sin(t*.41-.64),-322-76*Math.sin(t*.243-.17))
}
export function clinic(t:number,p:Vector3){
  return p.set(155+34*Math.sin(t*.189),55+32*Math.cos(t*.337),-1470+22*Math.cos(t*.244))
}
export function scar(u:number,p:Vector3){
  return p.set(axis(SCAR)+(u-.5)*266,altitude(SCAR)+23*Math.sin(Math.PI*1.4*u)-4,-SCAR)
}
export function jetRadius(t:number,age:number){
  return (age===0?43:age===1?51:56)+Math.sin(t*1.32)*2.8
}
export function shockPosition(t:number,p:Vector3){
  const s=3049+13*Math.sin(.682*t)-5.7*Math.cos(1.11*t)
  return escape(s,p)
}
export function ventRadius(t:number){
  return 54+4.7*Math.sin(t*.94)
}

// Flight assistance tracks a point ahead along the route, remaining on the
// player's side of the column. A navigator can take either channel.
export function escape(s:number,p:Vector3){
  center(s,p)
  p.y+=22+38*smooth(2770,3050,s)
  if(s>RIM)p.lerp(EXIT,clamp((s-RIM)/470))
  return p
}

// Recently detached slabs still cross the approach to the rim. A compact
// orbital prescription lets the contact solver and renderer reconstruct
// the same tumbling bodies in either direction of time.
function driftIce(){
  const r=rng(10857)
  const belt:number[][]=[
    // Along route, lateral and vertical offsets, collision radius in metres.
    [2458,-244,-58,63],[2500,284,94,102],[2573,-81,213,78],
    [2624,-263,52,111],[2648,188,-42,46],[2688,124,191,57],
    [2754,-182,-102,76],[2842,199,-16,66],[2886,-113,207,89],
    [2927,-219,68,114],[2950,105,255,83],[3023,-145,-109,53],
    [3075,236,-42,78],[3112,189,145,43],[3140,-245,102,62],
    [3201,-116,232,88],[3238,306,35,117],[3257,-221,-72,92],
    [3344,34,279,111],[3374,-184,103,45],[3416,201,-56,79],
    [3467,-222,-21,97],[3573,164,136,57],[3600,-136,-129,63],
    [3791,253,-103,164],[3819,-337,92,187],
    [3950,-77,226,102],[3995,199,-165,69]
  ]
  return belt.map(([s,x,y,radius])=>{
    const base=escape(s,V()).add(V(x,y,0))
    const axis=V(r(-1,1),r(-1,1),r(-1,1)).normalize()
    const phase=r(0,tau),speed=r(.77,2.13)/Math.sqrt(radius)
    const drift=V(r(4,14),r(8,19),r(-23,16))
    return {base,drift,axis,phase,speed,radius}
  })
}
// Upper terminals rise out of the two banks at the entrance to the canyon.
export const moorings=[
  {base:V(-132,bed(218),-218),hand:1},
  {base:V(198,bed(341)+21,-341),hand:-1}
]
export const floes=driftIce()
export function floe(index:number,t:number,p:Vector3){
  const f=floes[index],a=f.phase+f.speed*t
  p.copy(f.base).addScaledVector(f.drift,Math.sin(a))
  p.y+=Math.cos(a*.77)*11
  return p
}
