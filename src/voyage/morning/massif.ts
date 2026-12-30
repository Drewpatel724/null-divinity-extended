import * as T from 'three'
import {V,rng,tau,smooth} from '../../math'
import {Forge,q,Mat as M} from '../../forge'
import type {FrameContext} from '../types'
import {shore,sea,sites,sectors,sector,axisX,axisZ} from './coast'
import vertexShader from './massif.vert'
import fragmentShader from './massif.frag'

const steps=sectors
// Vertex density is highest around the open basin. Axes follow the sun
// so each column is a horizon profile. Store the elevation of the highest
// eastern occluder at every vertex. This lets the terminator move smoothly
// across the entire valley without rendering another shadow map each frame.
export function massif(ctx:FrameContext){
  const g=new T.BufferGeometry(),side=steps+1
  const pos=new Float32Array(side*side*3)
  const ridge=new Float32Array(side*side),pars=new Float32Array(side)
  const coarse:number[]=[],fine:number[]=[]
  for(let i=0;i<=steps;i++){
    pars[i]=sector(i)
  }
  for(let i=0;i<=steps;i++)for(let j=0;j<=steps;j++){
    const u=pars[i],v=pars[j]
    const x=axisX*u+axisZ*v,z=axisX*v-axisZ*u-159
    const index=i*side+j,y=shore(x,z)
    pos.set([x,y,z],index*3)
    let slope=-.1
    for(let k=j-1;k>=0;k-=j-k>70?4:1){
      const rise=pos[(i*side+k)*3+1]-y
      if(rise>0)slope=Math.max(slope,rise/(v-pars[k]))
    }
    ridge[index]=Math.min(1,slope)
  }
  const add=(n:number,out:number[])=>{
    for(let i=0;i<steps;i+=n)for(let j=0;j<steps;j+=n){
      const a=i*side+j,b=a+side*n
      if(Math.max(pos[a*3+1],pos[b*3+1],pos[(a+n)*3+1],pos[(b+n)*3+1])<sea-1)continue
      out.push(a,a+n,b,b,a+n,b+n)
    }
  }
  add(1,fine);add(2,coarse)
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('horizon',new T.BufferAttribute(ridge,1))
  g.setIndex(fine.concat(coarse))
  g.computeVertexNormals()
  const rock=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{...ctx.u},vertexShader,fragmentShader,side:T.DoubleSide
  }))
  rock.name='Aurelia • basalt floodplain'
  function detail(low:boolean){g.setDrawRange(low?fine.length:0,low?coarse.length:fine.length)}
  detail(false)
  return {rock,detail}
}

// The original inhabitants have built their houses into the cliff face,
// with only a crown of pressure spires and amber windows above the rock.
export function villages(ctx:FrameContext){
  const f=new Forge(ctx.steel,16)
  for(const {x,y,z,turn,h,w,steel,floors,base} of sites){
    const top=y+h*.92+4
    f.put('flute',steel?M.Steel:M.Dark,V(x,(base+top)*.5,z),V(w,top-base,w),q(0,turn))
    f.put('spire',M.Brass,V(x,y+h*1.12+2,z),V(w*.713,.4*h+6,w*.713),q(0,turn))
    for(const [k,{lit,energy}] of floors.entries()){
      const diameter=w*(.693+.293*k/floors.length)
      f.put('shaft',lit?M.Amber:M.Cyan,V(x,y+h+2.6-k*4.61,z),V(diameter,.58,diameter),q(0,turn),energy)
    }
  }
  return f.bake('Cliffside pressure spires')
}

export function windsails(ctx:FrameContext){
  const rand=rng(8912),data:number[]=[]
  // Triangular pairs share a root, while a small translucent dorsal fin
  // breaks the silhouette of each swimmer. No CPU pose buffer updates.
  const n=156
  for(let i=0;i<n;i++){
    const school=i%3
    data.push(i%17+rand(),Math.floor(i/17)*1.04+rand(),school,rand(.28,1.27))
  }
  const mesh=new T.InstancedBufferGeometry()
  const p:number[]=[]
  const vertex=(s:number,u:number,v:number)=>[s*u,.2*u*u+.29*(1-u)*Math.sin(v*Math.PI),v*(1-u*.83)+u*.174+.481*u*u]
  for(const s of [-1,1])for(let a=0;a<9;a++)for(let b=0;b<4;b++){
    const x=a/9,y=b/4,d=(i=0,j=0)=>vertex(s,x+i/9,y+j/4)
    p.push(...d(),...d(1),...d(1,1),...d(),...d(1,1),...d(0,1))
  }
  mesh.setAttribute('position',new T.Float32BufferAttribute(p,3))
  mesh.setAttribute('hatch',new T.InstancedBufferAttribute(new Float32Array(data),4))
  mesh.instanceCount=n
  const material=new T.ShaderMaterial({
    uniforms:{...ctx.u},side:T.DoubleSide,
    vertexShader:`attribute vec4 hatch;
      uniform float uTime;
      varying vec3 vLocal,vP;
      void main(){
        float t=.101*uTime+hatch.x*.035+hatch.z*1.13;
        float a=t-.401*hatch.z+.077*hatch.y;
        float r=84.+hatch.x*3.+hatch.z*31.;
        vec3 home=vec3(r*cos(a)-17.,-21.+.72*hatch.y+5.1*sin(t*4.+hatch.x),-316.-hatch.z*61.+r*sin(a));
        home.y+=12.*sin(t*.41+hatch.z*3.)+31.*smoothstep(.13,.481,sin(t*.71-hatch.z));
        vLocal=position;
        vec3 p=position;
        p.y+=abs(p.x)*.41*sin(2.72*uTime+hatch.w*11.-1.42*abs(p.x));
        p*=hatch.w*(.76+1.39*hatch.z);
        p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        vP=home+p;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
    fragmentShader:`varying vec3 vLocal,vP;
      uniform float uMorning;
      void main(){
        if(vP.y< -19.61)discard;
        vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
        float r=abs(vLocal.x);
        float stripe=smoothstep(.861,.942,r);
        float web=.5+.5*cos(34.*r+vLocal.z*3.);
        vec3 c=vec3(.018,.034,.061)*(.6+.61*n.y+uMorning);
        c+=vec3(.143,.752,.793)*(stripe*.426+.051*web+.19*exp(-11.*r));
        gl_FragColor=vec4(c,1.);
      }`
  })
  const school=new T.Mesh(mesh,material)
  school.name='The rescued nursery • morning flight'
  school.frustumCulled=false
  return school
}
