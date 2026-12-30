import {V,clamp,smooth,tau,rng} from '../../math'
import type {Game} from '../../game'
export const sea=-19.6
export const home=V(-33,sea,-136)
export const lamp=V(22,8,-24)
export const openDeck=V(6.4,-13.32,-159)
export const jetty=V(5.7,-17.76,-155.4)
export const launch=V(-15.67,-11,-120)
export const windowPoint=launch.clone().add(V(.17,.19,.19))
export const dueEast=V(-.11,0,-1).normalize()
export const witnessMark=V().copy(openDeck).addScaledVector(dueEast,235).add(V(0,18,0))
export const radius=1470

// Triangulated slopes and the scalar suit contact field share coordinates.
// Peaks at the edges of the basin catch the direct beam ahead of the valley.
const noise=(x:number,z:number)=>{
  let n=Math.imul(x,0x1f34eb47)^Math.imul(z,0x5f071ad)
  n=Math.imul(n^n>>>17,0xed5ad4bb)
  n=Math.imul(n^n>>>11,0xac4c1b51)
  return ((n^n>>>15)>>>0)*2.32830643654e-10
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function half(x:number,z:number){
  const a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b
  const t=u*u*(3-2*u),k=v*v*(3-2*v)
  return mix(mix(noise(a,b),noise(a+1,b),t),mix(noise(a,b+1),noise(a+1,b+1),t),k)
}
export function shore(x:number,z:number,detail=6){
  const off=x-.11*(z+159)
  const r=Math.hypot(x,z+146)
  const clear=Math.min(smooth(67,275,r),smooth(41,280,Math.abs(off)+Math.max(0,z+132)*.95))
  const belt=.41+.59*smooth(160,775,r)
  if(clear===0)return sea-17
  let p=x/288+4,q=z/260+3,s=0,gain=.63
  for(let i=0;i<detail;i++){
    const a=half(p,q),t=p
    const ridge=1-Math.abs(a*2-1)
    s+=gain*(ridge*ridge+.28*a)
    gain*=.497
    p=p*1.68-1.18*q+6.43
    q=q*1.68+1.18*t+2.56
  }
  return sea-17+clear*((s-.314)*238*belt+6)
}
// Render and contact coordinates use the same rotated, stretched grid.
// The analytic high-octave function alone can underestimate a long triangle
// halfway between two peaks. Use the upper envelope of both mesh LODs.
export const sectors=320
export const axisX=.994, axisZ=.1094
const knots=Float64Array.from({length:sectors+1},(_,i)=>{
  const f=i*2/sectors-1
  return 701*f+1751*f**3
})
export const sector=(i:number)=>knots[i]
function lowerBound(s:number){
  let l=0,r=sectors
  while(r-l>1){
    const m=(l+r)>>1
    if(knots[m]>s)r=m
    else l=m
  }
  return l
}
function point(i:number,j:number){
  const u=knots[i],v=knots[j]
  return shore(axisX*u+axisZ*v,axisX*v-axisZ*u-159)
}
export function heightOnMesh(x:number,z:number,n=1){
  const inv=1/(axisX*axisX+axisZ*axisZ)
  const u=inv*(axisX*x-axisZ*(z+159)),v=inv*(axisZ*x+axisX*(z+159))
  const i=Math.floor(lowerBound(u)/n)*n,j=Math.floor(lowerBound(v)/n)*n
  const a=clamp((u-knots[i])/(knots[i+n]-knots[i])),b=clamp((v-knots[j])/(knots[j+n]-knots[j]))
  return a+b<=1?point(i,j)*(1-a-b)+point(i+n,j)*a+point(i,j+n)*b:
    point(i+n,j+n)*(a+b-1)+point(i+n,j)*(1-b)+point(i,j+n)*(1-a)
}

function settlement(){
  const rand=rng(7593),sites=[]
  let accepted=0
  for(let j=0;j<339&&accepted<58;j++){
    const a=rand(0,tau),r=rand(315,1542)
    const x=r*Math.sin(a),z=-156+r*Math.cos(a),y=shore(x,z)
    if(y<sea+2||y>sea+98||Math.abs(x-.11*(z+159))<126)continue
    accepted++
    const tall=rand(9,55)*(accepted%9===0?2.76:1)
    const steel=rand()>.4,count=Math.floor(rand(4,11))
    for(let i=0;i<count;i++){
      const turn=tau*i/count,rad=i?rand(8,23):0
      const X=x+Math.sin(turn)*rad,Z=z+Math.cos(turn)*rad,K=heightOnMesh(X,Z)
      if(K<sea+1.5)continue
      const h=i?rand(.17,.73)*tall:tall,w=rand(1.67,4.7)*(i?1:1.9)
      const floors=Array.from({length:Math.floor(h*.211)},()=>({lit:rand()<.78,energy:rand(.09,.64)}))
      const base=Math.min(K,heightOnMesh(X,Z,2))-9
      sites.push({x:X,y:K,z:Z,turn,h,w,steel,floors,base})
    }
  }
  return sites
}
export const sites=settlement()
const cell=(x:number,z:number)=>Math.floor(x/48)+256*Math.floor(z/48)
const blocks=new Map<number,typeof sites>()
for(const s of sites){
  for(const key of new Set([cell(s.x-8,s.z-8),cell(s.x+8,s.z-8),cell(s.x-8,s.z+8),cell(s.x+8,s.z+8)])){
    if(!blocks.has(key))blocks.set(key,[])
    blocks.get(key)!.push(s)
  }
}
const empty:typeof sites=[]

const column=V()
function post(g:Game,x:number,z:number,lo:number,hi:number,r:number){
  const p=g.pos
  if(Math.abs(p.x-x)>r||Math.abs(p.z-z)>r||p.y<lo-r||p.y>hi+r)return
  column.set(x,clamp(p.y,lo,hi),z)
  // Give the radial direction a defined sign at the exact centreline.
  if(Math.abs(x-p.x)+Math.abs(z-p.z)<.0001)column.x-=.0002
  g.solid(column,r)
}

export function coastContact(g:Game){
  const p=g.pos,v=g.vel
  const far=Math.hypot(p.x,p.z+147)
  if(far>radius){
    const x=p.x/far,z=(p.z+147)/far
    p.x=x*radius;p.z=z*radius-147
    const speed=Math.max(0,x*v.x+z*v.z)
    v.x-=x*speed;v.z-=z*speed
  }
  if(p.y>509){p.y=509;v.y=Math.min(0,v.y)}
  const dist=Math.hypot(p.x-jetty.x,p.z-jetty.z)
  if(far>245){
    for(const s of blocks.get(cell(p.x,p.z))??empty){
      if(Math.abs(p.x-s.x)>8||Math.abs(p.z-s.z)>8)continue
      const taper=clamp((p.y-s.y-.92*s.h-4)/(.4*s.h+1))
      post(g,s.x,s.z,s.base,s.y+s.h*1.32+5,.76+s.w*(.506-.43*taper))
    }
  }
  post(g,lamp.x,lamp.z,sea,lamp.y-11.91,2.25)
  post(g,lamp.x,lamp.z,sea,sea+1.34,5.32)
  post(g,lamp.x,lamp.z,lamp.y-11.9,lamp.y-2.6,1.65)
  post(g,lamp.x,lamp.z,lamp.y-2.9,lamp.y-2.39,2.15)
  post(g,lamp.x,lamp.z,lamp.y-.67,lamp.y+3.64,3.03-.771*clamp(p.y-lamp.y-.7,0,2.94))
  const floor=far<44?sea+1.85:Math.max(sea+1.85,shore(p.x,p.z)+2.9,heightOnMesh(p.x,p.z)+2.26,heightOnMesh(p.x,p.z,2)+1.42)
  if(p.y<floor){p.y=floor;v.y=Math.max(v.y,0)}
  if(dist<=8.68&&p.y<jetty.y+1.78){p.y=jetty.y+1.78;v.y=Math.max(v.y,0)}
  post(g,jetty.x-.36,jetty.z-2.29,jetty.y+.18,jetty.y+2.74,1.234)
}

export function lightHeight(time:number){
  // The first 31 seconds carry the entire disc up from behind the sea.
  // A slow continuation keeps the light moving for a long free flight.
  if(time<0)return -.119
  return -.119+.297*smooth(0,32,time)+.318*(1-Math.exp(-Math.max(time-32,0)*.005))
}
export function dayFactor(time:number){return smooth(-.115,.19,lightHeight(time))}
export function joined(s:number){return 1-(1-clamp(s))**3}
