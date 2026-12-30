import type {Vector3} from 'three'
import {approach,capsuleTime,triangleTime} from './swept'
import type {Game} from './game'
import {V,clamp,smooth,tau} from './math'

// Placement, dimensions and the individual phase of the cloth belong to
// the figures themselves. The renderer and the flight solver use this list.
export const witnesses=(()=>{
  const values:{p:Vector3,yaw:number,s:number,co:number,si:number,seed:number,central:boolean}[]=[]
  function add(x:number,y:number,z:number,yaw:number,s:number){
    values.push({p:V(x,y,z),yaw,s,co:Math.cos(yaw),si:Math.sin(yaw),
      seed:(values.length*.13517)%1,central:!values.length})
  }
  add(0,-1.44,-79.3,0,1.68)
  for(const k of [-1,1]){
    for(let i=0;i<6;i++){
      const a=i/5
      add(k*(13+a*17),1+Math.sin(i*1.6)*2.73,-73+24*i,-k*(.54+a*1.34),1.09-i*.056)
    }
    // At the turn, the first pair face the keeper. Their long shoulder
    // bands stream away from both legs of Aster's route to the harbour.
    add(k*25,4,-95,-k*Math.atan2(25,95-79.3),1.96)
    for(let i=1;i<5;i++)add(k*(25+16*i),4+i*.77,-95-Math.sin(i*.88)*20,-k*.47,1.96-i*.16)
  }
  return values
})()
type Witness=typeof witnesses[number]
export const witnessLift=(g:Game)=>.29*Math.sin((g.harbourAge)*.84)
export const sectors=56,rows=22,mantleRows=16
export const drapeTime=(w:Witness,g:Game)=>g.world*.37+w.seed*33
export const opening=(g:Game)=>g.stage===9?smooth(0,7,g.harbourTime):0

// Parametric surface in metres before the figure's scale and yaw. Torsion
// is periodic across the seam. The collar stays fixed while the weighted
// hem trails the neck and spreads as the last second opens.
export function robePoint(out:Vector3,a:number,f:number,t:number,dawn:number){
  const sway=(.14+dawn*.47)*f*f
  const u=a+f*.43+.58*sway*Math.cos(a*2+t)
  const fold=Math.cos(12*u)*.17+Math.sin(17*a+f*3.8)*.073
  const swell=.44*Math.sin(f*Math.PI)+.21*Math.sin(3*Math.PI*f)
  const r=1.44-.99*f+swell*.58+f*f*f*(1.78+dawn*1.3)+fold
  const y=5.03-9.2*f+f*f*(.71*Math.cos(u)+.79*fold+sway*Math.sin(u*3+t*.67))
  return out.set(r*Math.sin(u)+sway*1.3*Math.cos(t+4*f),y,r*.73*Math.cos(u)-f*f*(.7+1.7*sway))
}

// A separate weighted band hangs from each shoulder. Its spine lags the
// primary wave. A raised centre fold catches the edge light on both faces.
export function mantlePoint(out:Vector3,k:number,across:number,f:number,t:number,dawn:number){
  const f2=f*f,sway=(.14+dawn*.47)*f2
  const wave=.61*Math.cos(.89*t-1.5*f+k)+.39*Math.sin(1.53*t-2.16*f+2*k)
  const swing=f2*(.085+.135*dawn)*wave
  const a=1.495*k-.244*f+.64*swing,u=a+f*.43+.58*sway*Math.cos(2*a+t)
  const drape=Math.sin(Math.PI*f),w=.072*(1-f)+.234*Math.sqrt(Math.max(0,drape))
  const r=1.44-.99*f+(.44*drape+.21*Math.sin(3*Math.PI*f))*.58+f2*f*(1.78+dawn*1.3)
       +.39+.218*drape+.17*swing+(1-Math.abs(across))*.12*w/.27
  const y=5.03-9.2*f+f2*(.71*Math.cos(u)+sway*Math.sin(u*3+t*.67)-.47*f+.11*wave)
  const side=across*w
  return out.set(r*Math.sin(u)+side*Math.cos(u)+sway*1.3*Math.cos(t+4*f),
    y+side*.21*wave,r*.73*Math.cos(u)-side*Math.sin(u)-f2*(.7+1.7*sway))
}

function armature(central:boolean){
  const parts:{a:Vector3,b:Vector3,r:number}[]=[]
  const beam=(a:Vector3,b:Vector3,r:number)=>parts.push({a,b,r})
  beam(V(0,1.66,.035),V(0,4.59,.035),1.23)
  beam(V(0,5.19,0),V(0,6.78,0),.833)
  beam(V(0,4.01,1.61),V(0,4.66,1.61),.254)
  for(const k of [-1,1]){
    beam(V(k*.76,4.77,.44),V(k*1.59,5.13,.19),.756)
    beam(V(k*.17,1.86,1.27),V(k*.89,5.13,1.06),.547)
    const elbow=V(2.16*k,2.31,.89),wrist=central?V(2.8*k,2.24,4.1):V(1.18*k,3.78,2.35)
    beam(V(1.39*k,4.82,.46),elbow,.456)
    beam(elbow,wrist,.318)
    beam(wrist,central?V(k*2.8,2.82,5):V(k*.79,4.1,2.63),.25)
  }
  return parts
}

const council=armature(false),keeper=armature(true)
const from=V(),goal=V(),velocity=V(),delta=V(),touch=V(),n=V(),normal=V(),previous=V()
let first=Infinity,depth=0,radius=0,x0=0,x1=0,y0=0,y1=0,z0=0,z1=0
function local(out:Vector3,p:Vector3,w:Witness,lift:number){
  const x=p.x-w.p.x,z=p.z-w.p.z
  return out.set(x*w.co-z*w.si,p.y-w.p.y-lift,z*w.co+x*w.si).divideScalar(w.s)
}
function world(out:Vector3,p:Vector3,w:Witness){
  return out.set(p.x*w.co+p.z*w.si,p.y,p.z*w.co-p.x*w.si)
}
function hit(t:number,d:number){
  if(t===first&&d<=depth)return
  first=t;depth=d
  normal.copy(n)
}
function body(central:boolean){
  if(y1<.28||y0>7.63||x0>3.13||x1< -3.13||z0>(central?5.26:2.89)||z1< -1.2)return
  for(const {a,b,r} of central?keeper:council){
    const clear=r+radius,t=capsuleTime(from,goal,a,b,clear)
    if(t>1||t>first)continue
    n.lerpVectors(from,goal,t).sub(a)
    delta.subVectors(b,a)
    n.addScaledVector(delta,-clamp(n.dot(delta)/delta.lengthSq()))
    const size=n.length()
    if(size>1.e-8)n.divideScalar(size)
    else n.set(0,0,from.z<0?-1:1)
    hit(t,Math.max(0,clear-size))
  }
}
function face(a:Vector3,b:Vector3,c:Vector3){
  const t=triangleTime(from,goal,a,b,c,radius,touch,n)
  if(t<=1&&t<=first)hit(t,t===0?Math.max(0,radius-from.distanceTo(touch)):0)
}

// Only sample rows reached by this sweep. Cache them for subsequent slide
// tests within the same substep. Each quad's diagonal matches the GPU grid.
class Panel{
  private readonly cache:Vector3[][]=[]
  private readonly sampled:number[]=[]
  private serial=0
  constructor(private columns:number,private rows:number,private side=0){}
  reset(){this.serial++}
  private row(j:number,t:number,dawn:number){
    const p=this.cache[j]??=[]
    if(this.sampled[j]!==this.serial){
      this.sampled[j]=this.serial
      const f=j/this.rows
      for(let i=0;i<=this.columns;i++){
        const v=p[i]??=V()
        if(this.side)mantlePoint(v,this.side,i-1,f,t,dawn)
        else robePoint(v,tau*i/this.columns,f,t,dawn)
      }
    }
    return p
  }
  sweep(t:number,dawn:number){
    if(y0>5.12||y1< -6.19||x0>4.96||x1< -4.96||z0>3.3||z1< -4.96)return
    for(let j=0;j<this.rows;j++){
      const h=j/this.rows,f=(j+1)/this.rows,sway=(.14+.47*dawn)*f*f
      const reach=f*f*(.91+sway)+(this.side?.07+.47*f*f*f:0)
      if(5.03-9.2*f-reach>y1||5.03-9.2*h+reach<y0)continue
      // Bound the row before evaluating any of its angular samples. Most
      // close passes are still several metres outside the narrow upper folds.
      const width=this.side?.306:0
      const r=1.44-.99*h+.377+f*f*f*(1.78+1.3*dawn)+(this.side?.783:.243)
      const rx=r+1.3*sway+width,rz=.73*r+width
      if(x0>rx||x1< -rx||z0>rz||z1< -rz-f*f*(.7+1.7*sway))continue
      const top=this.row(j,t,dawn),bottom=this.row(j+1,t,dawn)
      for(let i=0;i<this.columns;i++){
        const a=top[i],b=top[i+1],c=bottom[i+1],d=bottom[i]
        if(Math.min(a.x,b.x,c.x,d.x)>x1||Math.max(a.x,b.x,c.x,d.x)<x0||
           Math.min(a.y,b.y,c.y,d.y)>y1||Math.max(a.y,b.y,c.y,d.y)<y0||
           Math.min(a.z,b.z,c.z,d.z)>z1||Math.max(a.z,b.z,c.z,d.z)<z0)continue
        face(d,a,c)
        face(a,b,c)
      }
    }
  }
}
const panels=[new Panel(sectors,rows),new Panel(2,mantleRows,-1),new Panel(2,mantleRows,1)]

// A direct Follow from behind a robe can settle into a pleat. Bend only
// an unassisted radial approach toward the nearer clear side. The suit
// retains its speed and pitch, and a manual orbit always takes priority.
function guide(g:Game,lift:number){
  const {focus,forward,lift:climb,strafe}=g.input
  if(!focus||forward||climb||strafe)return
  const a=g.prev,b=g.pos,v=g.vel,target=g.objective
  const dx=target.x-a.x,dz=target.z-a.z,range=Math.hypot(dx,dz)
  const speed=Math.hypot(v.x,v.z)
  if(range<19||speed<.1)return
  const ux=dx/range,uz=dz/range
  const ahead=v.x*ux+v.z*uz
  if(ahead<speed*.21)return
  let nearest=range,turn=0
  const dawn=opening(g)
  for(const w of witnesses){
    const x=w.p.x-a.x,z=w.p.z-a.z,along=x*ux+z*uz
    const margin=(w.central?5.79:3.22+2.26*dawn)*w.s+.49
    if(along<=0||along>=nearest||along>3.4*margin+.073*speed)continue
    const side=z*ux-x*uz
    const y=a.y+(target.y-a.y)*along/range-w.p.y-lift
    if(Math.abs(side)>=margin||y< -6.31*w.s-.42||y>7.72*w.s+.42)continue
    nearest=along
    const sign=side<0?-1:1
    const desired=Math.atan2(1.74*(margin-Math.abs(side)),Math.max(.1,along-.83*margin))
    const actual=Math.atan2(sign*(v.x*uz-v.z*ux),ahead)
    const dt=Math.min(.01,Math.hypot(b.x-a.x,b.z-a.z)/speed)
    turn=sign*clamp(desired-actual,0,4.74*dt)
  }
  if(!turn)return
  const c=Math.cos(turn),s=Math.sin(turn),x=b.x-a.x,z=b.z-a.z
  b.set(a.x+c*x+s*z,b.y,a.z+c*z-s*x)
  v.set(c*v.x+s*v.z,v.y,c*v.z-s*v.x)
}

// Sweep an eye volume through the actual open pleats. The maximum 10 ms
// flight substep keeps the cloth's own motion shorter than the eye radius.
// Resolving initial overlap at the new pose gently displaces a still pilot.
// Preserve tangent travel, without inheriting an impulse from the drapery.
export function resolveWitnesses(g:Game){
  if(!g.beyond)return
  const lift=witnessLift(g)
  guide(g,lift)
  for(const w of witnesses){
    if(approach(g.prev,g.pos,w.p)>(9*w.s+.8)**2)continue
    local(from,g.prev,w,lift)
    local(goal,g.pos,w,lift)
    radius=.267/w.s+.06
    if(Math.min(from.y,goal.y)>7.63+radius||Math.max(from.y,goal.y)< -6.19-radius)continue
    velocity.set(g.vel.x*w.co-g.vel.z*w.si,g.vel.y,g.vel.z*w.co+g.vel.x*w.si)
    for(const panel of panels)panel.reset()
    const t=drapeTime(w,g),dawn=opening(g)
    let changed=false,buried=false
    previous.setScalar(0)
    for(let pass=0;pass<18;pass++){
      first=Infinity;depth=0
      x0=Math.min(from.x,goal.x)-radius;x1=Math.max(from.x,goal.x)+radius
      y0=Math.min(from.y,goal.y)-radius;y1=Math.max(from.y,goal.y)+radius
      z0=Math.min(from.z,goal.z)-radius;z1=Math.max(from.z,goal.z)+radius
      body(w.central)
      for(const panel of panels)panel.sweep(t,dawn)
      if(first>1){from.copy(goal);break}
      changed=true
      // A restored pose may already be buried between two layers with
      // less than a visor's width free. Trace back from the open side of
      // that band. Ordinary sweeps and the hem's own 10 ms travel cannot
      // begin this deep inside it.
      if(!pass)buried=first===0&&depth*w.s>.077&&from.y<.4&&Math.abs(from.x)>.85
      if(pass===8&&buried&&first===0&&depth*w.s>.001){
        goal.copy(from)
        from.x+=from.x<0?-1.64:1.64
        previous.setScalar(0)
        continue
      }
      from.lerp(goal,first)
      delta.subVectors(goal,from)
      // In a narrowing pleat, satisfying one contact can violate the
      // opposite one. Slide along the previous face to clear both planes.
      const cosine=normal.dot(previous),denom=1-cosine*cosine
      const gap=depth+.00083/w.s
      if(first===0&&cosine<-.29&&denom>.003&&gap*gap<.042*denom){
        n.copy(normal).addScaledVector(previous,-cosine)
        from.addScaledVector(n,gap/denom)
      }else from.addScaledVector(normal,gap)
      previous.copy(normal)
      delta.addScaledVector(normal,-Math.min(0,delta.dot(normal)))
      velocity.addScaledVector(normal,-Math.min(0,velocity.dot(normal)))
      goal.copy(from).add(delta)
    }
    if(!changed)continue
    world(g.pos,from,w).multiplyScalar(w.s).add(w.p);g.pos.y+=lift
    world(g.vel,velocity,w)
  }
}
