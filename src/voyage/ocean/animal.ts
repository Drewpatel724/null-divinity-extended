import * as T from 'three'
import type {Game} from '../../game'
import {V,smooth} from '../../math'
import type {Ocean} from './sim'
import {procession} from './course'

// Generate the organ domains once. Skinning and the delayed response of
// distal filaments happen on the GPU, including when local time reverses.
function anatomy(coarse:boolean,solid:boolean){
  const uv:number[]=[],fold:number[]=[],indices:number[]=[]
  function panel(nx:number,ny:number,kind:number,id:number){
    if(coarse){nx=Math.max(8,nx>>1);ny=Math.max(1,ny>>1)}
    const start=uv.length/2
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      uv.push(i/nx,j/ny);fold.push(kind,id,0)
      if(i<nx&&j<ny){
        const a=start+j*(nx+1)+i,b=a+nx+1
        indices.push(a,b,b+1,a,b+1,a+1)
      }
    }
  }
  if(solid){
    panel(coarse?86:132,coarse?66:102,0,0)
    for(let i=1;i<=16;i++)for(const side of [-1,1])panel(31,1,4,i*side)
  }else{
    panel(91,22,2,1)
    for(const side of [-1,1]){
      panel(96,32,1,side)
      for(let i=1;i<17;i+=coarse?2:1)panel(37,1,3,i*side)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('position',new T.Float32BufferAttribute(fold,3))
  geo.setAttribute('fold',geo.getAttribute('position'))
  geo.setIndex(indices)
  geo.boundingSphere=new T.Sphere(V(-39,0,0),390)
  return geo
}
export class Colony{
  readonly root=new T.Group()
  readonly bodies:T.Group[]=[]
  readonly skins=[anatomy(false,true),anatomy(false,false),anatomy(true,true),anatomy(true,false)]
  readonly clocks:{value:number}[]=[]
  constructor(uniforms:Record<string,T.IUniform>,vertexShader:string,fragmentShader:string){
    for(let j=0;j<5;j++){
      const clock={value:0};this.clocks.push(clock)
      const body=new T.Group()
      for(let i=0;i<2;i++){
        const material=new T.ShaderMaterial({
          uniforms:{...uniforms,uBreath:clock},vertexShader,
          fragmentShader,transparent:i===1,depthWrite:i===0,side:T.DoubleSide
        })
        material.forceSinglePass=true
        const mesh=new T.Mesh(this.skins[i],material)
        mesh.name=i===0?'Bell and ribs':'Sail and filaments'
        mesh.renderOrder=i===0?0:2
        body.add(mesh)
      }
      body.name=j===2||j===3?'Glass kite · nymph':'Glass kite · adult'
      this.bodies.push(body);this.root.add(body)
    }
  }
  update(g:Game,m:Ocean,coarse:boolean){
    const t=g.world
    for(const [j,body] of this.bodies.entries()){
      const young=j===2||j===3
      for(let i=0;i<2;i++){
        const mesh=body.children[i] as T.Mesh
        mesh.geometry=this.skins[i+((coarse||young)?2:0)]
      }
      this.clocks[j].value=young?g.loan.clock('nursery')+j:t+j*7.14
      if(j===0){
        const a=(t-24)*.11
        body.position.set(516*Math.sin(a)+103,161+29*Math.cos(a),-1571+71*Math.cos(a))
        body.rotation.set(.08,-.21+.39*Math.sin(a),.08*Math.sin(.57*a))
        body.scale.setScalar(1.34)
      }else if(j===1){
        const a=(t-68)*.073
        body.position.set(344*Math.cos(a),-24+77*Math.sin(a)-m.split*26,-3047+123*Math.cos(a))
        body.rotation.set(-.19,2.89+.17*Math.cos(a),-.047+.141*Math.cos(a*2.17))
        body.scale.setScalar(1.53)
      }else if(j===4){
        procession(m.approach,body.position)
        body.rotation.set(.16,Math.PI-.31*Math.cos(m.approach*.51),.22+.04*Math.sin(t))
        body.scale.setScalar(.87)
      }else{
        const swing=this.clocks[j].value*1.18+j
        const free=smooth(0,5,m.launched)
        body.position.copy(m.nursery)
        body.position.x+=(j===2?-1:1)*(21+31*free)+Math.sin(swing)*4
        body.position.y+=13*Math.sin(swing*.72)-9
        body.position.z+=14*Math.cos(swing)+free*11
        const turn=smooth(0,2.9,m.approach)
        body.rotation.set(.12,.5*Math.PI*(1+turn)+.35*Math.cos(swing),-.21+.41*turn)
        body.scale.setScalar(.084+.031*free)
      }
      body.visible=g.pos.distanceTo(body.position)<(young?638:1190)
    }
  }
  dispose(){for(const s of this.skins)s.dispose()}
}
