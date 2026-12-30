import * as T from 'three'
import {V,tau,rng} from './math'
import {Forge,Mat as M,q} from './forge'
import type {Game} from './game'
import type {Effects} from './fx'
import type {Shared} from './sky'

// Vesper's reservoirs. An ocean suspended in an exoskeleton of piers,
// a burnt-out strut, then a machine printing copies of the lost shell.
import {cisterns,refuge,cisternAge,cisternRotation} from './cisterns'
const disk=q(Math.PI*.5),down=q(Math.PI)
function place(a:number,r:number,h:number){return V(Math.sin(a)*r,h,Math.cos(a)*r)}
function bell(m:T.ShaderMaterial){
  const intact=new Forge(m,709),remains=new Forge(m,81),halo=new Forge(m),r=rng(138)
  intact.band(V(),1,.071,.172,M.Porcelain,disk,48,.981)
  intact.band(V(0,-.079),1,.073,.029,M.Amber,disk,48,.95)
  intact.band(V(0,-.21),.888,.051,.056,M.Gold,disk,42,.997)
  intact.band(V(0,.26),.733,.028,.062,M.Gold,disk,36,.984)
  intact.band(V(0,.22),.732,.021,.015,M.Amber,disk,40,.87)
  intact.band(V(0,-.978),.19,.031,.089,M.Gold,disk,16,.984)
  intact.put('spire',M.Porcelain,V(0,-1.17),V(.33,.49,.33),down)
  intact.put('jewel',M.Cyan,V(0,-1.35),V(.062,.39,.062))
  for(let i=0;i<24;i++){
    const a=i*tau/24,form=q(0,a),h=r(.42,1.47)+(i%6===0?.7:0)
    const spire=place(a,.59,h*.5+.019)
    intact.put('flute',i%3===0?M.Porcelain:M.City,spire,V(.153,h,.18),form)
    intact.put('spire',M.Gold,place(a,.59,h+.28),V(.122,.64,.135),form)
    intact.box(i%5?M.Amber:M.Cyan,place(a,.673,h*.42+.031),V(.017,h*.79,.045),form,.67)
    if(i%2===0){
      intact.beam(place(a,.976,.05),place(a,.59,h*.83),.033,M.Porcelain)
      intact.put('jewel',M.Gold,place(a,.95,-.087),V(.082,.424,.091),form)
    }
    if(i%4===0){
      const arc=(k:number)=>place(a+.29*k,.981-.822*Math.pow(k,1.82),-.077-k*.936)
      for(let j=0;j<7;j++)intact.beam(arc(j/7),arc((j+1)/7),.039,M.Gold,'block',.053)
      intact.put('jewel',M.Amber,place(a,.98,-.26),V(.055,.16,.059))
    }
    if(i%3===0){
      const height=r(.59,2.4),start=place(a,.65,height)
      const tip=place(a,.82+r(-.33,.19),r(-.32,.43))
      remains.beam(start,tip,.139,M.Dark,'flute')
      remains.beam(start.clone().multiplyScalar(1.09),tip.clone().multiplyScalar(1.07),.021,i%2?M.Gold:M.Neon)
      remains.put('jewel',i%2?M.Fire:M.City,tip,V(.073,.16,.073))
    }
    if(i%4!==3)halo.box(M.Amber,place(a,1.26,.07),V(.27,.018,.025),form,.7)
    halo.box(M.Steel,place(a,1.255,.09),V(.33,.019,.035),form)
  }
  remains.band(V(),.87,.076,.091,M.Rib,q(1.31,0,.36),27,.95,1.02,4.4)
  remains.band(V(.04,-.044),.87,.018,.039,M.Brass,q(1.31,0,.36),23,.93,1.32,4.29)
  return {intact,remains,halo}
}

function engine(m:T.ShaderMaterial){
  const e=new Forge(m),lens=new Forge(m)
  for(let i=0;i<8;i++){
    const a=tau*i/8
    const u=(r:number,h:number)=>place(a,r,h)
    e.beam(u(.33,1.41),u(.83,0),.124,M.Black)
    e.beam(u(.83,0),u(.24,-1.31),.16,M.Dark)
    e.beam(u(.92,0),u(.32,-1.35),.021,M.Violet)
    e.put('jewel',M.Mirror,u(1,0),V(.26,1.26,.26),q(0,a))
    e.put('jewel',M.Violet,u(1.097,0),V(.05,.76,.13),q(0,a))
    for(let j=0;j<5;j++){
      const s=.16*(1-j*.149)
      const pivot=a+j*.43
      const r=1.14+.14*Math.sin(j*.78)
      lens.box(M.Dark,place(pivot,r,j*.21-.62),V(s,s,s),q(.21,pivot,.27))
      lens.put('jewel',M.Violet,place(pivot,r+.061,j*.21-.62),V(.038,s,.073),q(.21,pivot,.27))
    }
  }
  e.put('jewel',M.Violet,V(),V(.92,2.31,.92))
  e.put('jewel',M.Black,V(),V(.81,3.85,.81),q(0,.78))
  return {armature:e,rotor:lens}
}

// Give the water a top surface. The sharp edge of the meniscus has two
// normals but only one position. Collision and the image use this mesh.
function pressureGlass(){
  const n=36,depth=14
  const body=new T.SphereGeometry(.89,n,depth,0,tau,Math.PI*.46,Math.PI*.54)
  const {position,normal}=body.attributes
  const vertices=Array.from(position.array),normals=Array.from(normal.array)
  const triangles=Array.from(body.index!.array),centre=position.count
  vertices.push(0,position.getY(0),0);normals.push(0,1,0)
  for(let i=0;i<n;i++){
    vertices.push(position.getX(i),position.getY(i),position.getZ(i))
    normals.push(0,1,0)
    triangles.push(centre,centre+1+i,centre+1+(i+1)%n)
  }
  body.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  body.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  body.deleteAttribute('uv')
  body.setIndex(triangles)
  return body
}

export function cisternDesign(m:T.ShaderMaterial){
  return {...bell(m),...engine(m),surface:pressureGlass()}
}

function water(s:Shared){
  return new T.ShaderMaterial({
    vertexShader:`varying vec3 vSphere,vNormal,vPoint;
    void main(){
      vSphere=position;
      vec4 w=modelMatrix*vec4(position,1.);
      vPoint=w.xyz;vNormal=normalize(mat3(modelMatrix)*normal);
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader:`varying vec3 vSphere,vNormal,vPoint;
    uniform sampler2D uNoise,uStars;uniform float uTime;
    uniform vec3 uEye,uSun;
    void main(){
      vec3 p=normalize(vSphere),n=normalize(vNormal),v=normalize(vPoint-uEye);
      float rim=clamp(1.+dot(v,n),0.,1.);
      vec2 face=n.y>.999?vSphere.xz:p.xz;
      vec2 uv=face*.66+vec2(uTime*.024,p.y*.2);
      vec2 vapor=texture2D(uNoise,uv+p.y*.83).rg;
      vec2 foam=texture2D(uNoise,face*1.05+vapor*.23+uTime*.027).rg;
      float light=pow(max(0.,1.-abs(foam.y*.57+vapor.x-.72)),9.);
      float shade=.26+.62*abs(p.y);
      vec3 sea=vec3(.005,.16,.24)*shade+vec3(.019,.42,.61)*light*foam.x;
      vec3 reflection=reflect(v,normalize(n+.083*(vapor.xyx-.5)));
      float sun=max(0.,dot(reflection,normalize(uSun-uEye)));
      vec3 tint=texture2D(uStars,vapor*.63+reflection.xy*.13).rgb;
      vec3 col=sea+vec3(.048,1.6,1.9)*pow(rim,2.4)+tint*tint;
      col+=vec3(1.6,1.32,.69)*(.39*pow(sun,12.)+2.4*pow(sun,69.));
      gl_FragColor=vec4(col,1.);
    }`,uniforms:{...s}
  })
}
const ice=V(.12,1.19,2.11),hot=V(1.79,1.19,.51),pink=V(.92,.1,1.9),at=V(),tail=V()
export class Reservoirs {
  root=new T.Group()
  past;present;future;saved:T.Group[]=[]
  wheels:T.Group[]=[]
  rings:T.Group[]=[]
  constructor(m:T.ShaderMaterial,s:Shared,plans:ReturnType<typeof cisternDesign>){
    const {intact,remains,armature,surface}=plans
    const halo=plans.halo.bake('Vesper • flight lanes')
    const rotor=plans.rotor.bake('Vesper • repeating elements')
    const a=new Forge(m),b=new Forge(m),c=new Forge(m)
    for(const [i,{p,r}] of cisterns.entries()){
      if(i===refuge){
        for(const template of [intact,remains,armature]){
          const station=template.bake('Vesper • refuge')
          station.position.copy(p);station.scale.setScalar(r)
          this.saved.push(station)
          this.root.add(station)
        }
        continue
      }
      a.stamp(intact,p,q(),r)
      b.stamp(remains,p,q(),r)
      c.stamp(armature,p,q(),r)
    }
    this.past=a.bake('Vesper • ocean galleries')
    this.present=b.bake('Vesper • burnt piers')
    this.future=c.bake('Vesper • the printer')
    const liquid=water(s)
    for(const [i,{p,r}] of cisterns.entries()){
      const home=i===refuge?this.saved[0]:this.past
      const machine=i===refuge?this.saved[2]:this.future
      const loc=i===refuge?V():p,scale=i===refuge?1:r
      const drop=new T.Mesh(surface,liquid)
      drop.position.copy(loc);drop.scale.setScalar(scale)
      home.add(drop)
      const ring=halo.clone()
      ring.position.copy(loc);ring.scale.setScalar(scale)
      this.rings.push(ring);home.add(ring)
      const wheel=rotor.clone()
      wheel.position.copy(loc);wheel.scale.setScalar(scale)
      this.wheels.push(wheel);machine.add(wheel)
    }
    this.root.add(this.past,this.present,this.future)
  }
  update(g:Game,fx:Effects){
    this.past.visible=g.age===0;this.present.visible=g.age===1;this.future.visible=g.age===2
    const t=g.world
    this.saved.forEach((group,j)=>group.visible=cisternAge(g,refuge)===j)
    for(let i=0;i<cisterns.length;i++){
      const {p,r}=cisterns[i]
      const era=cisternAge(g,i)
      if(era===0){
        cisternRotation(this.rings[i].quaternion,i,era,t)
        for(let j=0;j<48;j++){
          const a=t*(.431+j%2*.1)+j*2.145,h=.29*Math.cos(a*1.8+i)+.049
          const radius=(j%2?1.33:1.41)*r,x=Math.sin(a),z=Math.cos(a)
          at.set(radius*x,h*r,radius*z).add(p)
          tail.copy(at);tail.x-=z*1.3;tail.z+=x*1.3
          const color=j%3?hot:ice
          fx.point(at,color,2.14,.83)
          fx.line(at,tail,color,1.2,0)
        }
      }else if(era===2){
        cisternRotation(this.wheels[i].quaternion,i,era,t)
        for(let j=0;j<81;j++){
          const a=j*2.3999
          const h=(j*.131+t*.217+2)%1
          at.set(Math.sin(a)*.53,h*1.65-2.26,Math.cos(a)*.53).multiplyScalar(r).add(p)
          tail.copy(at);tail.y-=3.6
          fx.line(at,tail,pink,h*.93,0)
        }
      }
    }
  }
}
