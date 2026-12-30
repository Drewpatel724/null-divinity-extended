import * as T from 'three'
import {V,Y,tau,rng} from './math'
import type {Shared} from './sky'
import fragmentShader from './shaders/orrery.frag'

type Point = T.Vector3
const polar=(a:number,r:number,z=0)=>V(-Math.sin(a)*r,Math.cos(a)*r,z)
const radius=[10.72,12.3,13.88],giant=.732
const axis=V(-.38,.32,.879).normalize()

// Three inclined orbits share one indexed mesh. The instrument's hands,
// the little worlds and even their ridge lines turn around the same pivot.
function spheres(){
  const p:number[]=[],n:number[]=[],sun:number[]=[],uv:number[]=[],id:number[]=[],indices:number[]=[],sparse:number[]=[]
  const add=(v:Point,h:Point,d:Point)=>{p.push(v.x,v.y,v.z);n.push(h.x,h.y,h.z);sun.push(d.x,d.y,d.z)}
  function grid(i:number,kind:number,width:number,height:number,write:(s:number,t:number)=>void){
    const base=p.length/3,sphere=kind>0&&kind<6
    for(let j=0;j<=height;j++)for(let k=0;k<=width;k++){
      const s=k/width,t=j/height
      write(s,t)
      uv.push(s,t);id.push(i,kind)
    }
    // One set of positions for both detail levels. Keep the cross sections
    // of the narrow rails and omit the collapsed triangles at the poles.
    function quads(out:number[],dx:number,dy:number){
      for(let j=0;j<height;j+=dy)for(let k=0;k<width;k+=dx){
        const a=base+(width+1)*j+k,b=a+(width+1)*dy
        if(!sphere||j+dy<height)out.push(a,b,b+dx)
        if(!sphere||j>0)out.push(b+dx,a+dx,a)
      }
    }
    quads(indices,1,1)
    quads(sparse,2,sphere?2:1)
  }
  for(let i=0;i<3;i++){
    grid(i,0,88,4,(s,t)=>{
      const a=s*tau,b=t*tau
      const normal=polar(a,Math.cos(b),Math.sin(b))
      add(polar(a,radius[i]).addScaledVector(normal,i?.114:.088),normal,polar(a,-1))
    })
    for(let j=0;j<i+2;j++){
      const a=.43+j*tau/(i+2),c=polar(a,radius[i]),sun=polar(a,-1)
      const kind=j===0?1:i===2&&j===2?2:i===0||j===3?3:j===2?4:5
      const world=kind===2?giant:kind===1?.34:kind===3?.652:.552
      const pole=kind===2?axis:V(Math.sin(a)*.4,1,.7).normalize()
      const tilt=new T.Quaternion().setFromUnitVectors(Y,pole)
      grid(i,kind,kind===2?28:kind===1?12:16,kind===2?16:kind===1?8:10,(s,t)=>{
        const h=(t-.5)*Math.PI
        const radial=V(Math.sin(s*tau)*Math.cos(h),Math.sin(h),Math.cos(s*tau)*Math.cos(h)).applyQuaternion(tilt)
        add(c.clone().addScaledVector(radial,world),radial,sun)
      })
      if(kind===2){
        // An actual gap in the ring lets the spindle show through.
        for(const [inner,outer] of [[1.14,1.62],[1.71,1.97]])grid(i,6,48,1,(s,t)=>{
          const r=(inner+(outer-inner)*t)*world
          const point=V(Math.sin(s*tau)*r,0,Math.cos(s*tau)*r).applyQuaternion(tilt)
          add(point.add(c),pole,sun)
        })
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  geo.setAttribute('toCore',new T.Float32BufferAttribute(sun,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('element',new T.Float32BufferAttribute(id,2))
  geo.setIndex(indices.concat(sparse))
  geo.boundingSphere=new T.Sphere(V(),15.6)
  return {geo,full:indices.length,low:sparse.length}
}

const vertexShader=`
uniform mat3 uOrbit[3];
uniform vec3 uAxis;
uniform vec2 uGiant;
attribute vec3 toCore;
attribute vec2 element;
varying vec3 vEye,vNormal,vLight;
varying vec2 vUv,vId;
varying vec4 vRing;
void main(){
  mat3 plane=uOrbit[int(element.x)];
  mat3 axes=mat3(modelMatrix)*plane;
  vec4 w=modelMatrix*vec4(plane*position,1.);
  vEye=cameraPosition-w.xyz;
  vNormal=normalize(axes*normal);
  vLight=normalize(axes*toCore);
  vUv=uv;
  vId=element;
  vRing.xyz=axes*(position+toCore*uGiant.x)/(uGiant.y*length(modelMatrix[0].xyz));
  vRing.w=dot(toCore,uAxis);
  gl_Position=projectionMatrix*viewMatrix*w;
}`

// Six braids wind into the glass. Sampling world time freezes each
// grain during stasis and retraces the same path during rewind.
function threads(u:Shared){
  const r=rng(731),data=[]
  for(let i=0;i<1420;i++)data.push(r(),r(-1,1),r())
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
  geo.boundingSphere=new T.Sphere(V(),25)
  const m=new T.ShaderMaterial({
    uniforms:{uTime:u.uTime,uTint:u.uTint,uSize:{value:500}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float uTime,uSize;
      uniform vec3 uTint;
      varying vec3 vLight;
      void main(){
        float f=fract(position.x-.287*uTime);
        float s=position.y,k=position.z;
        float stream=mod(float(gl_VertexID),6.);
        float width=.17+1.36*pow(abs(s),5.);
        float a=stream*1.0471976+uTime*.125+f*.87+s*width*.12;
        float r=8.35+13.3*f;
        float z=-7.*f+(2.21+.4*s)*sin(f*3.3+uTime*.52)+width*sin(k*124.);
        vec3 p=vec3(r*cos(a),r*sin(a),z);
        vec4 view=modelViewMatrix*vec4(p,1.);
        float size=uSize*length(modelMatrix[0].xyz)*(.081+.24*k)/max(.05,-view.z);
        gl_PointSize=clamp(size,1.,6.);
        float power=(.45+.55*sin(f*17.+stream+uTime))*(.13+1.91*pow(k,5.));
        vLight=mix(vec3(.65,.83,1.36),uTint,.46)*(.34+power)
          *smoothstep(0.,.13,f)*(1.-smoothstep(.83,1.,f))*min(1.,size);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec3 vLight;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(vLight*exp(-dot(p,p)*4.2),1.);
      }`
  })
  return new T.Points(geo,m)
}

export class Epicycles{
  private train=spheres()
  private planes=[new T.Matrix3(),new T.Matrix3(),new T.Matrix3()]
  private angles=new T.Euler()
  private transform=new T.Matrix4()
  bodies
  streams
  constructor(u:Shared){
    this.bodies=new T.Mesh(this.train.geo,new T.ShaderMaterial({
      uniforms:{...u,uOrbit:{value:this.planes},uAxis:{value:axis},uGiant:{value:new T.Vector2(radius[2],giant)}},
      vertexShader,fragmentShader,side:T.DoubleSide
    }))
    this.bodies.name='Orrery • nine worlds'
    this.streams=threads(u)
    this.streams.name='Orrery • infall'
  }
  update(t:number,scale:number,coarse:boolean,d:number){
    for(let i=0;i<3;i++){
      this.angles.set((i-1)*.96+.23,.65*Math.cos(i+t*.26),t*(i%2?.48:-.35),'YXZ')
      this.planes[i].setFromMatrix4(this.transform.makeRotationFromEuler(this.angles))
    }
    const {geo,full,low}=this.train
    const distant=coarse||d>91
    geo.setDrawRange(distant?full:0,distant?low:full)
    this.streams.material.uniforms.uSize.value=scale
    this.streams.geometry.setDrawRange(0,coarse?650:1420)
  }
}
