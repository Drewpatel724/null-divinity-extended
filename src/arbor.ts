import * as T from 'three'
import {V,Y,mix,rng,tau} from './math'
import {Form} from './harbour-form'
import {stem,girth} from './harbour-contact'
import type {Shared} from './sky'
import vertexShader from './shaders/arbor.vert'
import fragmentShader from './shaders/arbor.frag'

type Vec=T.Vector3

// A spiral of main branches around a twisted trunk. Each of 128 twigs
// carries 16 individual leaves. A coprime stride distributes the gold buds
// of a partially rescued fleet throughout the canopy.
export function arbor(u:Shared,manifest:T.Vector4){
  const f=new Form(),random=rng(41692)
  const polar=(a:number,r:number,h:number)=>V(Math.sin(a)*r,h,Math.cos(a)*r)
  const wood=(path:Vec[],radii:number[],sides:number)=>{
    let normal=V(1,0,0)
    for(let j=0;j<path.length;j++){
      const axis=V().subVectors(path[Math.min(j+1,path.length-1)],path[Math.max(0,j-1)]).normalize()
      normal.addScaledVector(axis,-axis.dot(normal)).normalize()
      if(normal.lengthSq()<.9)normal=V().crossVectors(axis,Y).normalize()
      for(let k=0;k<=sides;k++){
        const a=k/sides*tau
        const n=normal.clone().applyAxisAngle(axis,a)
        const p=path[j].clone().addScaledVector(n,radii[j]*(1+.09*Math.sin(a*3+2.3*j)))
        const i=f.point(p,n,k/sides,j/(path.length-1),0)
        if(j&&k)f.face(i-sides-2,i-1,i,i-sides-1)
      }
    }
  }
  const trunk=Array.from({length:12},(_,j)=>stem(j/11))
  wood(trunk,trunk.map((_,i)=>girth(i)),10)
  for(let i=0;i<8;i++){
    const a=(i+.2*random())*tau/8
    wood([stem(.119),polar(a,.893,2.062),polar(a+.12,1.662,1.872),polar(a+.26,random(2.31,3.804),1.54)],
      [.391,.317,.181,.047],6)
  }
  for(let i=0;i<16;i++){
    const t=i/15,a=i*2.399963+.193
    const r=6.137*Math.sqrt(1.-t*t)+.493+random(-.732,.482)
    const h=mix(8.48,16.163,t)+random(-.487,.672)
    const start=stem(.241+.728*t)
    const end=polar(a,r,h)
    const c1=start.clone().add(polar(a+.27,r*.297,1.65))
    const c2=end.clone().add(polar(a-.371,-r*.241,random(-1.733,.91)))
    const bough=new T.CubicBezierCurve3(start,c1,c2,end)
    wood(bough.getPoints(4),[.338-.102*t,.238,.157,.104,.028],6)
    for(let j=0;j<8;j++){
      const s=.332+j*.09
      const base=bough.getPoint(s),angle=a+random(.534,1.851)*(j%2?1:-1)
      const tip=base.clone().add(polar(angle,random(1.16,2.732),random(.27,2.05)))
      f.pipe(0,base,tip,.082,.012,4)
      for(let k=0;k<16;k++){
        const id=((i*128+j*16+k)*1187)%2048
        const attach=V().lerpVectors(base,tip,.231+.769*k/15)
        const dir=polar(k*2.39996+angle,random(.633,1.16),random(-.712,1.01))
        const w=V().crossVectors(dir,Y).normalize()
          .applyAxisAngle(dir.clone().normalize(),random(-1.37,1.37)).multiplyScalar(random(.182,.369))
        const n=V().crossVectors(w,dir).normalize()
        const start=attach.clone().addScaledVector(w,-1),stop=attach.clone().add(dir)
        f.face(f.point(start,n,0,0,1,id),f.point(attach.add(w),n,1,0,1,id),
          f.point(stop.clone().add(w),n,1,1,1,id),f.point(stop.sub(w),n,0,1,1,id))
      }
    }
  }
  const mesh=new T.Mesh(f.geometry(),new T.ShaderMaterial({uniforms:{...u,uManifest:{value:manifest}},
    vertexShader,fragmentShader,side:T.DoubleSide}))
  mesh.name='Interval • the first tree'
  return mesh
}
