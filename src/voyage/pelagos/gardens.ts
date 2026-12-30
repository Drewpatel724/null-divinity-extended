import * as T from 'three'
import { Forge,Mat as M,q,spin,Swarm } from '../../forge'
import { V,Z,rng,tau,smooth } from '../../math'
import type { Game } from '../../game'
import type { Effects } from '../../fx'
import { floor,deckWidth,light,honey,polar,orbit } from './frame'
import { length,blocks,angleOf,canal,channel,district,type Block } from './plots'
import type { Finish } from './materials'
import type { Pelagos } from './sim'
import valleyFS from './valley.frag'

type Tree={u:number,z:number,height:number,crown:number,species:number}
const local=(u:number,z:number,height=0)=>polar(angleOf(u),floor-height,z)
const up=(u:number)=>spin(Z,angleOf(u)+Math.PI*.5)
const half=deckWidth*.5

// The grain of each field, crosswalks, bicycle paths, hedge rows and
// the long shadows of the settlements all follow the cylindrical map.
function allotments(){
  const map=document.createElement('canvas')
  map.width=4096;map.height=320
  const c=map.getContext('2d',{alpha:false})!,random=rng(1756)
  c.scale(map.width/length,map.height/deckWidth)
  c.translate(0,half)
  c.fillStyle='#4b8439';c.fillRect(0,-half,length,deckWidth)
  const fill=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  const fields=['#91a640','#789135','#497a3d','#935f2b','#71913e','#578736','#95a341','#5c862e','#397348','#aa954a']
  for(let row=0;row<8;row++){
    const y=row*18.5-74
    for(let x=0;x<length;){
      const w=random(15,56)
      fill(x+.5,y+.4,w-1,17.7,fields[Math.floor(random(0,fields.length))])
      const along=random()>.42,step=random(1.3,2.36)
      for(let j=1;j<(along?17:w-1);j+=step){
        if(along)fill(x+1,y+j,w-2,.66,'rgba(27,55,9,.57)')
        else fill(x+j,y+1,.64,16.5,'rgba(31,46,13,.46)')
      }
      if(random()<.41)fill(x+1.4,y+1,w-2.8,1.17,'#566552')
      x+=w
    }
  }
  const trees:Tree[]=[]
  const plant=(u:number,z:number,height:number,species:number)=>{
    if(u<3||u>length-3||Math.abs(z)>66)return
    if(Math.abs(z-canal(u))<channel(u)+.63)return
    if(Math.abs(Math.abs(z)-57)<3.73)return
    const centre=(Math.floor(u/district)+.5)*district
    if(Math.abs(u-centre)<48&&Math.abs(z)>25&&Math.abs(z)<54)return
    if(Math.abs(u-centre)>district*.5-4)return
    const w=height*random(.56,1.04)
    trees.push({u,z,height,crown:w,species})
    c.fillStyle='rgba(10,22,9,.45)'
    c.beginPath()
    c.ellipse(u+height*.28,z-w*.21,w*.7,w*.429,-.31,0,tau);c.fill()
  }
  // Groves along the canal banks alternate with orchards by the sea wall.
  for(let j=0;j<211;j++){
    const centre=random(7,length-6),side=random()>.5?1:-1
    const z=random(13,59)*side,pine=random()<.53
    for(let i=0;i<27;i++){
      plant(centre+random(-21,21),z+random(-8,8),random(2.8,pine?10.3:7.92),Math.floor(random(0,3.999))+(pine?4:0))
    }
  }
  for(const side of [-1,1]){
    fill(0,side*57-2.4,length,4.8,'#424947')
    fill(0,side*57-2.27,length,.4,'#cac7b1')
    fill(0,side*57+2.01,length,.4,'#bbbba8')
    for(let x=0;x<length;x+=5)fill(x,side*57-.12,2.91,.27,'#e4d695')
    for(let k=0;k<2;k++)for(let x=1;x<length;x+=5.2){
      plant(x+random(-.31,.31),side*(61.7+k*3.83),random(3.31,6.38),k===1?4:2)
    }
    for(let x=0;x<length;x+=3.2){
      plant(x,canal(x)+side*(channel(x)+random(.65,5.73)),random(3,8.9),Math.floor(random(0,8)))
    }
  }
  for(let j=1;j<14;j++){
    fill(j*district-2.18,-57,4.36,114,'#52524a')
    fill(j*district-1.95,-57,.3,114,'#bfbba4')
    fill(j*district+1.61,-57,.3,114,'#bfbba4')
  }
  for(const b of blocks){
    const x=b.u-b.wide*.5,y=b.z-b.deep*.5
    fill(x-1.2,y-1.6,b.wide+2.4,b.deep+3.2,'#74705e')
    const dx=b.height*.63,dy=b.height*-.36
    c.beginPath()
    c.moveTo(x,y);c.lineTo(x,y+b.deep);c.lineTo(x+b.wide,y+b.deep)
    c.lineTo(x+b.wide+dx,y+b.deep+dy);c.lineTo(x+b.wide+dx,y+dy);c.lineTo(x+dx,y+dy)
    c.fillStyle='rgba(5,14,16,.53)';c.fill()
  }
  const texture=new T.CanvasTexture(map)
  texture.anisotropy=4
  return {trees,texture}
}

function fields(finish:Finish,map:T.CanvasTexture){
  const segments=250,rows=17
  const position:number[]=[],normal:number[]=[],uv:number[]=[],faces:number[]=[]
  for(let i=0;i<=segments;i++)for(let j=0;j<=rows;j++){
    const u=length*i/segments,z=-half+j/rows*deckWidth
    const terrain=.51*Math.sin(u*.023+z*.11)+.28*Math.sin(u*.13)+.41*Math.cos(z*.173-u*.05)
    const bank=smooth(4,22,Math.abs(z-canal(u)))
    const h=.43+terrain*bank
    position.push(...local(u,z,h).toArray())
    normal.push(...polar(angleOf(u),-1,0).toArray())
    uv.push(u,z)
    if(i&&j){
      const d=i*(rows+1)+j,a=d-rows-2,b=d-1,c=d-rows-1
      faces.push(a,c,b,b,c,d)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(faces)
  const m=new T.ShaderMaterial({
    uniforms:{...finish.uniforms,uMap:{value:map},span:{value:length}},
    vertexShader:`
      varying vec2 vPlot;
      varying vec3 vWorld,vNormal;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vWorld=w.xyz;vNormal=normalize(mat3(modelMatrix)*normal);
        vPlot=uv;
        gl_Position=projectionMatrix*viewMatrix*w;
      }
    `,fragmentShader:valleyFS
  })
  const mesh=new T.Mesh(g,m)
  mesh.name='Pelagos • hydroponic valley'
  return mesh
}

// A small procedural atlas of native trees. Each tree has a real branching
// skeleton under its leaf clusters. The plane is oriented in the wheel's
// gravity frame, with a shortened trunk when the pilot looks down at it.
function leaves(){
  const c=document.createElement('canvas')
  c.width=1024;c.height=512
  const ctx=c.getContext('2d')!,r=rng(68365)
  const twig=(a:number,b:number,x:number,y:number,w:number,color:string)=>{
    ctx.strokeStyle=color;ctx.lineWidth=w
    ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(x,y);ctx.stroke()
  }
  for(let i=0;i<8;i++){
    ctx.save();ctx.translate(256*(i%4)+128,256*Math.floor(i/4))
    const pine=i>3
    twig(0,254,1,pine?26:79,7,'#635144')
    const leaf=['67,158,58','81,123,39','119,161,59','181,162,51','49,123,78','41,94,47','47,126,67','37,109,65'][i].split(',').map(Number)
    const n=pine?48:37
    for(let j=0;j<n;j++){
      const t=j/n
      const a=j*2.399
      const max=pine?86*(1.-t)+4:91*Math.sqrt(1.-Math.pow(2*t-1,2))
      const x=Math.sin(a)*max*r(.73,1)
      const y=(pine?218:178)*(1.-t)+26+r(-7,7)
      twig(0,y+7,x,y,2,'#3c4f2f')
      for(let k=0;k<125;k++){
        const dist=Math.sqrt(r())*(pine?19:27)
        const b=r(0,tau)
        const f=(.45+.49*t+.17*Math.cos(a-1.51))*r(.69,1.38)
        const red=~~(leaf[0]*f),green=~~(leaf[1]*f),blue=~~(leaf[2]*f)
        ctx.fillStyle='rgb('+red+','+green+','+blue+')'
        ctx.fillRect(x+Math.cos(b)*dist,y+Math.sin(b)*dist*.72,r(1.3,7.5),r(1.5,6.2))
      }
    }
    ctx.restore()
  }
  const texture=new T.CanvasTexture(c)
  texture.premultiplyAlpha=true
  return texture
}
function grove(finish:Finish,trees:Tree[]){
  const atlas=leaves()
  finish.surfaces.push(atlas)
  const geo=new T.InstancedBufferGeometry()
  const plane=new T.PlaneGeometry(1,1)
  geo.setIndex(plane.index)
  geo.setAttribute('position',plane.attributes.position)
  geo.setAttribute('uv',plane.attributes.uv)
  const centres:number[]=[],crowns:number[]=[]
  const random=rng(53143)
  for(const tree of trees){
    centres.push(...local(tree.u,tree.z,tree.height*.5+.031).toArray())
    crowns.push(tree.crown,tree.height,tree.species,random())
  }
  geo.instanceCount=trees.length
  geo.setAttribute('stem',new T.InstancedBufferAttribute(new Float32Array(centres),3))
  geo.setAttribute('kind',new T.InstancedBufferAttribute(new Float32Array(crowns),4))
  const m=new T.ShaderMaterial({
    uniforms:{...finish.uniforms,canopy:{value:atlas}},
    vertexShader:`
      attribute vec3 stem;attribute vec4 kind;
      uniform vec3 uEye,sun;
      uniform float birth,uAge,drive;
      varying vec2 mapUV;
      varying vec3 shade;
      void main(){
        vec3 up=normalize(mat3(modelMatrix)*vec3(-stem.xy,0.));
        vec3 mid=(modelMatrix*vec4(stem,1.)).xyz;
        vec3 eye=normalize(uEye-mid);
        vec3 x=normalize(cross(up,eye)+vec3(.00001));
        vec3 y=normalize(cross(eye,x));
        float down=max(0.,dot(eye,up));
        float height=mix(kind.y,kind.x,down*down);
        mid+=position.x*x*kind.x+position.y*y*height;
        gl_Position=projectionMatrix*viewMatrix*vec4(mid,1.);
        float mirror=step(kind.w,.5);
        vec2 st=vec2(mix(uv.x,1.-uv.x,mirror),uv.y);
        mapUV=(vec2(mod(kind.z,4.),1.-floor(kind.z*.25))+.5+(st-.5)*.994)*vec2(.25,.5);
        float polar=mod(atan(stem.y,stem.x)+.112+6.2831853,6.2831853)/6.2831853;
        float wave=smoothstep(polar*.741,polar*.741+.16,birth);
        float day=uAge<.5?.77:wave;
        shade=vec3(.205,.244,.31)*(.67+.42*kind.w)+max(0.,dot(sun,up))*.135+day*vec3(.775,.57,.416);
        shade+=vec3(.047,.037,.029)*drive;
      }
    `,
    fragmentShader:`
      uniform sampler2D canopy;
      varying vec2 mapUV;
      varying vec3 shade;
      void main(){
        vec4 leaf=texture2D(canopy,mapUV);
        if(leaf.a<.32)discard;
        vec3 base=leaf.rgb/max(.001,leaf.a);
        gl_FragColor=vec4(mix(base*base,vec3(dot(base*base,vec3(.21,.69,.1))),.197)*shade,1.);
      }
    `
  })
  const mesh=new T.Mesh(geo,m)
  mesh.name='Pelagos • riverbank forest'
  mesh.frustumCulled=false
  return mesh
}

function homes(f:Forge,near:Forge){
  for(const [i,b] of blocks.entries()){
    const {u,z,height:h,wide:w,deep:d}=b,r=up(u)
    f.box(M.City,local(u,z,h*.5),V(w,h+1.3,d),r)
    f.box(i%6===0?M.Brass:M.Porcelain,local(u,z,h+1),V(w+.97,1.4,d+1.12),r)
    if(i%3===0)f.box(M.Glass,local(u,z,h+1.7),V(w*.67,.44,d*.62),r)
    if(h>19){
      f.box(M.Porcelain,local(u-w*.44,z,h*.54),V(w*.22,h+2,d+.89),r)
      f.box(M.Cyan,local(u+w*.527,z,h*.78),V(.44,h*.46,.41),r,.53)
      f.box(M.Dark,local(u,z,h+3),V(w*.41,3,d*.68),r)
      near.box(M.Dark,local(u,z,h+6.4),V(.44,7.3,.44),r)
      near.box(M.Amber,local(u,z,h+10.1),V(.49,.49,.49),r)
    }
    if(h>9){
      near.box(M.Porcelain,local(u,z,h*.33),V(w+1.04,.64,d+.78),r)
      near.box(M.Porcelain,local(u,z,h*.66),V(w+1.04,.64,d+.78),r)
      near.box(M.Window,local(u,z+Math.sign(z)*d*.51,h*.42),V(w*.7,.61,.54),r,.92)
    }
  }
}

// Each inhabited block carries its own air filters, glazing and power
// plant. Local detail is batched by district so a low pass over the river
// does not also draw the louvres on the other side of the wheel.
function roof(f:Forge,b:Block,i:number){
  const {u,z,height,wide:w,deep:d}=b
  const center=local(u,z,height+1.72),rot=up(u)
  const place=(x:number,y:number,z:number)=>V(x,y,z).applyQuaternion(rot).add(center)
  const unit=(m:M,x:number,y:number,z:number,a:number,h:number,c:number,e=1)=>
    f.box(m,place(x,y,z),V(a,h,c),rot,e)
  const s=i%2?1:-1
  // A narrow parapet surrounds two different service roof designs.
  for(const side of [-1,1]){
    unit(M.Steel,side*w*.5,.21,0,.29,.52,d+.95)
    unit(M.Steel,0,.21,side*d*.5,w,.52,.29)
  }
  if(height>19){
    for(const side of [-1,1]){
      unit(M.Rib,w*.34*side,.87,0,w*.16,1.73,d*.61)
      unit(M.Steel,w*.34*side,1.74,0,w*.19,.14,d*.62)
      for(const end of [-1,1])unit(M.Black,w*.34*side,1.84,end*d*.151,w*.164,.16,d*.21)
      unit(M.Amber,0,.81,d*.376*side,w*.36,.44,.32,.31)
    }
  }else if(i%3===1){
    unit(M.Black,0,.38,0,w*.81,.79,d*.71)
    for(const side of [-1,1]){
      const angle=rot.clone().multiply(q(s*.27))
      f.box(M.Glass,place(0,1.1,d*.183*side),V(w*.78,.16,d*.32),angle)
      unit(M.Steel,0,.91,d*.189*side,.18,.58,d*.33)
    }
  }else{
    unit(M.Black,w*.22*s,.29,0,w*.33,.59,d*.74)
    for(let j=-2;j<=2;j++)unit(M.Steel,w*.22*s,.72,j*d*.13,w*.29,.34,d*.084)
    unit(M.Rib,-w*.18*s,.42,-d*.13,w*.33,.86,d*.36)
    unit(M.Glass,-w*.18*s,.83,-d*.13,w*.29,.31,d*.31)
  }
  // Projecting winter gardens face the water.
  const floors=Math.floor(height/5.8)
  for(let j=0;j<floors;j++){
    const y=-4.7-4.97*j,side=Math.sign(z)
    unit(M.Steel,0,y,-d*.527*side,w*.81,.29,1.24)
    unit(M.Glass,0,y+.39,-side*(d*.527+.52),w*.8,.69,.13)
    if((j+i)%4===0)unit(M.Amber,0,y+.81,-side*(d*.527+.52),w*.79,.11,.13,.32)
  }
}

function waterways(f:Forge,near:Forge){
  for(let i=1;i<14;i++){
    const x=i*district,z=canal(x),R=up(x)
    f.box(M.Dark,local(x,z,1.1),V(5.26,1.12,38),R)
    for(const s of [-1,1]){
      f.box(M.Porcelain,local(x+s*2.47,z,2.41),V(.4,2.35,37),R)
      f.box(M.Window,local(x+s*2.47,z,3.64),V(.36,.26,31),R)
      if(i%3===1){
        const curve=(t:number)=>local(x+s*3.1,z+t*16,2.21+(1.-t*t)*9.7)
        for(let j=0;j<8;j++){
          const t=j*.25-1
          f.beam(curve(t),curve(t+.25),.87,M.Porcelain)
          if(j>0)near.beam(curve(t),local(x+s*2.3,z+t*16,2.2),.19,M.Steel)
        }
      }
    }
    const side=i%3?1:-1
    const rot=R.clone().multiply(q(0,0,Math.PI*.5))
    for(let k=0;k<3;k++){
      const u=x+21,Z=side*(29+k*8.8)
      f.put('shaft',M.Glass,local(u,Z,1.61),V(8.8,24,8.8),rot)
      f.box(M.Porcelain,local(u,Z,5.21),V(24,.93,.48),R)
      for(const v of [-12,0,12])near.put('shaft',M.Steel,local(u+v,Z,1.61),V(9,.41,9),rot)
    }
  }
  for(let i=0;i<90;i++){
    const x=(i+.5)*length/90,R=up(x)
    for(const s of [-1,1]){
      f.box(M.Steel,local(x,s*62.5,8.72),V(27.18,.82,3.42),R)
      f.box(M.Gold,local(x,s*62.5,9.18),V(27.18,.29,.61),R)
      if(i%2===0)f.box(M.Porcelain,local(x,s*62.5,4.47),V(1.76,9,1.76),R)
    }
  }
}
const car=V(8,2.77,3.13),glass=V(6.11,1.92,3.37),lamp=V(.39,.62,2.69)
const position=V(),other=V(),heading=new T.Quaternion()
export class Gardens{
  root=new T.Group()
  details
  trains
  trees
  count
  rooftops:T.Group[]
  constructor(finish:Finish){
    const {trees,texture}=allotments()
    finish.surfaces.push(texture)
    const surface=fields(finish,texture)
    const m=finish.steel,outline=new Forge(m),near=new Forge(m)
    homes(outline,near)
    const terraces=Array.from({length:14},()=>new Forge(m))
    for(const [i,b] of blocks.entries())roof(terraces[Math.floor(b.u/district)],b,i)
    this.rooftops=terraces.map((f,i)=>f.bake('Pelagos • growing rooms '+(i+1)))
    waterways(outline,near)
    this.details=near.bake('Pelagos • upper terraces')
    this.trains=new Swarm('block',m,117)
    this.trains.name='Pelagos • express trams'
    this.trees=grove(finish,trees)
    this.count=trees.length
    this.root.add(surface,outline.bake('Pelagos • riverside districts'),this.details,this.trains,this.trees,...this.rooftops)
  }
  update(g:Game,m:Pelagos,fx:Effects,coarse:boolean){
    this.details.visible=!coarse
    for(let i=0;i<this.rooftops.length;i++){
      const a=angleOf((i+.5)*district)+m.angle
      this.rooftops[i].visible=!coarse&&g.pos.distanceToSquared(orbit(a,413,0,position))<314*314
    }
    this.trees.geometry.instanceCount=coarse?Math.ceil(this.count*.64):this.count
    const t=g.world,railTime=g.age===0?t:.26*t+.74*m.traction
    const trains=this.trains
    trains.reset()
    for(let k=0;k<8;k++){
      const side=k%2?1:-1
      const travelled=(railTime*(14+1.38*k)+k*338)%((length-92)*2)
      const sign=travelled<(length-92)?1:-1
      const along=length-92-Math.abs(travelled-(length-92))
      const distance=46+along
      for(let j=0;j<4;j++){
        const a=angleOf(distance+(j-1.5)*8.48)
        heading.setFromAxisAngle(Z,a+Math.PI*.5)
        trains.draw(j%3===0?M.Brass:M.Porcelain,polar(a,419.4,side*62.5,position),car,heading)
        trains.draw(M.Glass,polar(a,419,side*62.5,position),glass,heading)
        if(j===(sign>0?3:0)){
          trains.draw(M.White,polar(a+.009*sign,419,side*62.5,position),lamp,heading,.52,.72)
          fx.point(orbit(a+m.angle+.012*sign,419,side*62.5,position),honey,3.4,.94)
        }
      }
    }
    trains.push()
    for(let i=0;i<(coarse?68:143);i++){
      const side=i%2?1:-1,x=((i*.8394+t*.0043*side+10)%1+1)%1
      const a=angleOf(x*length)
      const col=side===1?honey:light
      orbit(a+m.angle,428,side*57,position)
      orbit(a+m.angle-.004*side,428,side*57,other)
      fx.point(position,col,1.03,.94)
      fx.line(position,other,col,.61,0)
    }
  }
}
