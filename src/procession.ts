import * as T from 'three'
import {Forge,Mat as M,q} from './forge'
import type {Shared} from './sky'
import type {Game} from './game'
import type {Effects} from './fx'
import {V,Y,clamp,mix,rng,smooth,tau} from './math'

// The ships reappear at the scale of the last universe. Neither its
// reflection nor this display of the manifest needs the flight simulation.
const capacity=2048
const ice=V(.18,.98,1.72),honey=V(1.95,.84,.22),heart=V(2.48,1.61,.38)
const p=V(),tail=V(),end=V(),euler=new T.Euler(),attitude=new T.Quaternion()
const size=V(),matrix=new T.Matrix4(),paint=new T.Color()

function hospital(m:T.ShaderMaterial){
  const f=new Forge(m)
  f.box(M.Rib,V(0,0,-.24),V(3.2,.29,.57))
  const axis=q(Math.PI/2)
  for(const k of [-1,1]){
    // Twin pressure hulls, open radiators and the two telemetry panels.
    f.box(M.Steel,V(k*.426,0,-.11),V(.808,.873,1.38))
    f.box(M.Brass,V(k*.312,.172,.594),V(.616,.558,.09))
    f.box(M.Dark,V(k*.312,.172,.615),V(.57,.518,.09))
    for(let j=0;j<7;j++){
      f.box(M.Alloy,V(k*.862,.04,-.714+j*.202),V(.089,.76,.172))
      for(let h=0;h<3;h++)f.box(h===1?M.Cyan:M.Amber,V(k*.909,.174-.082*h,-.714+j*.202),V(.021,.023,.112),q(),.43)
    }
    f.box(M.Cyan,V(k*.314,.439,.58),V(.455,.033,.09),q(),.56)
    for(let j=0;j<4;j++)f.box(M.Brass,V(k*.253,-.172-j*.065,.59),V(.32,.028,.034))
    const c=V(k*1.16,0,-.58)
    f.band(c,1.128,.057,.105,M.Gold,q(),22)
    f.band(V(k*1.16,0,-.514),1.131,.023,.013,M.Amber,q(),22,.84)
    for(let j=0;j<10;j++){
      const a=tau*j/10
      const d=V(Math.cos(a),Math.sin(a),0)
      const turn=q(0,0,a-Math.PI/2)
      if(d.x*k>-.63){
        f.box(M.Cyan,d.clone().multiplyScalar(.822).add(c),V(.318,.441,.027),turn,.118)
        f.box(M.Brass,d.clone().multiplyScalar(.811).add(c),V(.025,.5,.046),turn)
      }
      const hub=V(k*1.515,0,.148)
      f.box(j%2?M.Brass:M.Dark,d.clone().multiplyScalar(.303).add(hub),V(.135,.056,.468),turn)
      f.beam(V(k*1.515,0,-.37),d.multiplyScalar(1.13).add(c),.042,j%2?M.Brass:M.Alloy)
    }
    for(const [x,r,z] of [[1.515,.296,.39],[.638,.173,.54]]){
      const y=x>1?0:-.19
      f.put('bar',M.Steel,V(k*x,y,-.29),V(2*r,z*2+.58,2*r),axis)
      f.put('bar',M.Gold,V(k*x,y,z),V(1.89*r,.084,1.89*r),axis)
      f.put('bar',M.Dark,V(k*x,y,z+.044),V(1.68*r,.024,1.68*r),axis)
      f.put('bar',M.Cyan,V(k*x,y,z+.048),V(1.44*r,.039,1.44*r),axis)
      f.put('bar',M.White,V(k*x,y,z+.077),V(.91*r,.026,.91*r),axis)
    }
  }
  return f.bake('Interval • Aster')
}

// Eight triangles per family. The folded fins, pressurised cabin and twin
// motors are a second layer fitted only to the skiffs nearest the viewer.
function airframe(fittings:boolean){
  const geo=new T.BufferGeometry(),positions:number[]=[],parts:number[]=[]
  const nose=V(0,-.044,-1.43),rear=V(0,.006,.942),top=V(0,.28,-.21)
  function tri(a:T.Vector3,b:T.Vector3,c:T.Vector3,id=0){
    for(const v of [a,b,c])positions.push(v.x,v.y,v.z)
    parts.push(id,id,id)
  }
  for(const side of [-1,1]){
    const at=(x:number,y:number,z:number)=>V(side*x,y,z)
    const flank=at(.358,.01,.49),tip=at(1.29,.304,.85),root=at(.087,.019,-.743)
    if(!fittings){
      tri(nose,flank,top);tri(top,flank,rear)
      tri(nose,rear,flank);tri(root,tip,flank)
      continue
    }
    const brow=V(0,.325,-.53),seat=V(0,.354,-.14),visor=V(0,.114,-.96)
    const dent=at(.202,.217,-.39),door=at(.178,.19,.032),belly=V(0,-.23,-.16)
    tri(visor,brow,dent,3);tri(dent,brow,seat,3);tri(dent,seat,door,3)
    tri(visor,dent,root,2);tri(root,dent,door,2);tri(door,root,flank,1)
    tri(nose,belly,flank,4);tri(flank,belly,rear,4)
    tri(root,tip,at(1.02,.274,.18),1)
    tri(flank,tip,at(.744,.03,.83),2)
    const fin=at(.48,.49,.61),heel=at(.74,.09,.72)
    tri(fin,heel,at(.59,.327,1.04),1);tri(fin,heel,at(.432,.071,.115),1)
    // Separate nozzles and collars remain legible at arm's length in XR.
    const motor=(i:number,rear:boolean)=>{
      const a=tau*i/5,r=rear?.143:.089
      return at((rear?.433:.284)+r*Math.cos(a),.018+r*Math.sin(a),rear?.931:-.118)
    }
    for(let i=0;i<5;i++){
      const a=motor(i,false),b=motor(i,true),c=motor(i+1,true),d=motor(i+1,false)
      tri(a,b,c,4);tri(c,d,a,4);tri(b,c,at(.433,.018,.908),5)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('part',new T.Float32BufferAttribute(parts,1))
  geo.computeVertexNormals()
  return geo
}

function skiffs(shared?:T.ShaderMaterial){
  const material=shared??new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
    attribute float part;
    varying float vPart;
    varying vec3 vPlate,vLocal,vPaint;
    void main(){
      vec4 world=instanceMatrix*vec4(position,1.);
      vec3 n=normalize(mat3(instanceMatrix)*normal);
      vec3 eye=normalize(cameraPosition-world.xyz),sun=vec3(.14,.081,-.986);
      float edge=1.-abs(dot(n,eye));
      float gloss=pow(max(0.,dot(reflect(-eye,n),sun)),28.);
      vec3 key=vec3(1.,.74,.42)*(pow(abs(dot(n,sun)),3.)+gloss*2.4);
      vPlate=vec3(.085,.14,.21)+key*.91+vec3(.22,.42,.61)*edge*edge;
      vLocal=position;vPaint=instanceColor;vPart=part;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader:`
    varying float vPart;
    varying vec3 vPlate,vLocal,vPaint;
    void main(){
      float x=abs(vLocal.x),z=vLocal.z;
      vec3 tint=mix(vec3(.29,1.14,1.81),vec3(2.13,1.13,.35),vPaint.x);
      vec3 paint=mix(vec3(.67,.78,.89),vec3(.26,.42,.61),step(.189,x));
      if(x>.086&&x-.755*(z+.743)>-.034||z>.274&&x<.364)paint=vec3(1.78,1.04,.42);
      if(length(vec2(x,z*.32+.13))<.194)paint=vec3(.037,.092,.21);
      if(vPart>.5)paint=vec3(1.17,1.16,1.12);
      if(vPart>1.5)paint=vec3(1.62,.79,.23);
      if(vPart>2.5)paint=vec3(.041,.116,.21);
      if(vPart>3.5)paint=z>.73?vec3(1.27,.61,.18):vec3(.17,.27,.34);
      vec2 uv=vec2(7.21*x+vLocal.y,4.19*z);
      float detail=1.-smoothstep(.095,.61,length(fwidth(uv)));
      vec2 edge=abs(fract(uv)-.5);
      float seam=smoothstep(.428,.478,max(edge.x,edge.y))*detail;
      vec3 c=paint*vPlate*(.8+.51*vPaint.z-seam*.41);
      float nav=step(1.07,x)+step(.72,z)*step(x,.16);
      if(vPart>4.5)nav=1.-smoothstep(.076,.139,length(vec2(x-.433,vLocal.y-.018)));
      gl_FragColor=vec4(c+tint*nav*(.28+vPaint.y),1.);
    }`
  })
  const ships=new T.InstancedMesh(airframe(!!shared),material,shared?64:capacity)
  ships.frustumCulled=false
  ships.name=shared?'Interval • skiff fittings':'Interval • families'
  ships.instanceMatrix.setUsage(T.DynamicDrawUsage)
  ships.instanceColor=new T.InstancedBufferAttribute(new Float32Array(ships.count*3),3).setUsage(T.DynamicDrawUsage)
  ships.count=0
  return ships
}

function moorings(){
  const random=rng(1649)
  const arm=new T.CatmullRomCurve3([
    V(3.68,-3.55,-73),V(8.35,-4.1,-78),V(11.93,-3.58,-85.5),
    V(14,-.62,-94.4),V(15.91,3.9,-104),V(19,10.6,-115),V(24.4,19.8,-125),
    V(31.5,30,-136),V(43.9,40.8,-148),V(61.8,51.2,-161),V(89.8,63,-175)
  ])
  return Array.from({length:capacity},(_,i)=>{
    const side=i%2?1:-1,j=i>>1
    let pos:T.Vector3,t:number,scale:number,lane:number
    if(j<16){
      const file=j%4,row=j>>2
      lane=(file-1.5)/1.5
      pos=V(3.03+.94*file+.36*row,-2.63+.216*file-.347*row,-68.66-.36*file+.93*row)
      scale=.308+random(-.034,.035)
      t=row*.017
    }else{
      // 126 rows in eight files. A stride coprime to the row count spreads
      // a partial manifest evenly across both wings, all the way to the tips.
      const file=(j-16)%8,row=(((j-16)>>3)*79)%126
      lane=(file-3.5)/3.5
      t=(row+.32+.36*(file%2)+random(-.18,.18))/126
      pos=arm.getPoint(t)
      const depth=-pos.z-52,span=.4+.015*depth
      const rib=(file-3.5)*span,angle=t*8.84
      const tangent=arm.getTangent(t),across=V().crossVectors(tangent,Y).normalize()
      const up=V().crossVectors(across,tangent)
      pos.addScaledVector(across,rib*(.96+.19*Math.cos(angle))+random(-.23,.23)*span)
      pos.addScaledVector(up,rib*.89*Math.sin(angle)+random(-.28,.28)*span)
      scale=(.099+.00192*depth)*random(.79,1.14)
    }
    const phase=random(-.23,.23),splay=random(-1,1)
    const speed=(1+.061*lane+.024*Math.sin(t*7+lane*.87))*(1+2.66*t)
    const dx=(7.61+1.6*lane+.39*Math.cos(t*13+lane*.23))*speed
    const dy=(6.54-.88*lane+.91*Math.sin(t*18+lane*.23))*speed
    const dz=(7.68+.86*lane+.36*Math.sin(t*14+lane*.13))*speed
    return {side,t,pos,scale,phase,splay,dx,dy,dz,
      yaw:Math.atan2(dx,dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),
      delay:.4+2.46*t+.041*Math.sin(19*t+lane*.7)-.077*lane}
  })
}

const ECG=[[-.58,.096],[-.37,.096],[-.31,.047],[-.24,.312],[-.145,-.006],[-.078,.096]]
const travel=(d:number)=>d-.83*(1-Math.exp(-d/.83))

export class Procession {
  readonly root=new T.Group()
  readonly aster
  readonly fleet=skiffs()
  private readonly fittings=skiffs(this.fleet.material)
  private readonly berths=moorings()
  private readonly proximity=new Float32Array(capacity)
  private readonly near:number[]=[]
  constructor(m:T.ShaderMaterial,private u:Shared){
    this.aster=hospital(m)
    this.root.add(this.aster,this.fleet,this.fittings)
    this.root.visible=false
  }
  update(g:Game,fx:Effects){
    const count=clamp(Math.floor(g.journey.rescued),0,capacity)
    const dawn=g.stage===9?g.harbourTime:0
    this.root.visible=g.beyond&&count>0&&dawn<23
    this.fleet.count=this.root.visible?count:0
    this.fittings.count=this.near.length=0
    if(!this.root.visible)return
    const age=g.harbourAge,progress=clamp(g.patience/6.6),sway=this.u.uMotion.value
    this.tender(age,dawn,progress,sway,fx)
    // A signal passes from the hospital to the tips. Impatient inputs
    // can extinguish the wave without snapping any of the ships back.
    for(let i=0;i<count;i++){
      const {pos,side,t,scale,phase,splay,dx,dy,dz,yaw,pitch,delay}=this.berths[i]
      const d=Math.max(0,dawn-delay),takeoff=smooth(0,1.88,d)
      const spread=travel(d)*(1+.28*splay*smooth(1.67,6.82,d))
      const a=age*.79-t*10.75+phase
      const drift=sway*(.086+t*1.26)
      const q=progress-.86*t
      const light=smooth(0,.087,q),pulse=light*(1-smooth(.087,.195,q))
      const fade=1-smooth(13,19,d)
      const intensity=(.17+.13*Math.sin(a*1.17)+.4*light+1.24*pulse+.83*takeoff)*fade
      p.set(side*(pos.x+drift*Math.sin(a)+dx*spread),
        pos.y+drift*Math.cos(a)+dy*spread,pos.z-dz*spread)
      euler.set(mix(i<32?.48:.32+t*.34,pitch,takeoff),-side*mix(.37+t*.51,yaw,takeoff),
        side*(.27+.29*splay+.28*Math.sin(a)*sway+.46*takeoff),'YXZ')
      attitude.setFromEuler(euler)
      const distance=this.proximity[i]=p.distanceToSquared(g.pos)/(scale*scale)
      if(distance<42*42)this.near.push(i)
      size.setScalar(scale*fade)
      this.fleet.setMatrixAt(i,matrix.compose(p,attitude,size))
      this.fleet.setColorAt(i,paint.setRGB(side*.5+.5,intensity,splay*.5+.5))
      tail.set(0,.015,1).multiplyScalar(scale).applyQuaternion(attitude).add(p)
      const color=side>0?honey:ice
      const halo=mix(.41,i<32?1.67:2.26+.37*light,smooth(16,55,Math.sqrt(distance)))
      fx.point(tail,color,scale*halo,intensity*(i<32?.63:.87))
      if(takeoff>.001){
        end.copy(tail).sub(p).multiplyScalar((2.72+1.8*splay)*takeoff).add(tail)
        fx.line(tail,end,color,.49*intensity*takeoff,0)
      }
    }
    this.fleet.instanceMatrix.needsUpdate=true
    this.fleet.instanceColor!.needsUpdate=true
    const trim=this.fittings
    if(this.near.length>trim.instanceMatrix.count)this.near.sort((i,j)=>this.proximity[i]-this.proximity[j])
    trim.count=Math.min(this.near.length,trim.instanceMatrix.count)
    for(let j=0;j<trim.count;j++){
      trim.instanceMatrix.copyAt(j,this.fleet.instanceMatrix,this.near[j])
      trim.instanceColor!.copyAt(j,this.fleet.instanceColor!,this.near[j])
    }
    if(trim.count){
      trim.instanceMatrix.needsUpdate=true
      trim.instanceColor!.needsUpdate=true
    }
  }
  private tender(age:number,dawn:number,progress:number,sway:number,fx:Effects){
    const d=Math.max(0,dawn-1.36),s=travel(d),rise=1-Math.exp(-s*.52)
    const fade=1-smooth(13,19,d),power=smooth(0,1.84,d)
    const a=this.aster
    a.position.set(-10*s,11.33+.15*Math.sin(age*.82)*sway+5.2*s*rise,-69.2-5.8*s+5*(1-Math.exp(-s*.95)))
    a.rotation.set(.381+.116*rise,.081*Math.sin(age*.52)*sway+1.02*power,.045*Math.sin(age*.78)*sway-.31*power,'YXZ')
    a.scale.setScalar(fade*1.13);a.updateMatrix()
    const pulse=.5+.5*Math.cos(age*5.71)
    for(const side of [-1,1]){
      for(const [x,y,z,r] of [[1.515,0,.5,.286],[.638,-.19,.65,.16]]){
        p.set(x*side,y,z).applyMatrix4(a.matrix)
        fx.point(p,ice,r*(3.09+power*3.8),(.94+progress*.41+power)*fade)
      }
      const grid=.072*fade
      for(let i=0;i<8;i++){
        const y=-.05+.062*i,x=side*(.061+i*.071)
        p.set(.046*side,y,.666).applyMatrix4(a.matrix)
        tail.set(.578*side,y,.666).applyMatrix4(a.matrix)
        fx.line(p,tail,ice,grid)
        p.set(x,-.064,.666).applyMatrix4(a.matrix)
        tail.set(x,.404,.666).applyMatrix4(a.matrix)
        fx.line(p,tail,ice,grid)
      }
      for(let i=0;i<ECG.length;i++){
        p.set(ECG[i][0]*side,ECG[i][1],.682).applyMatrix4(a.matrix)
        if(i)fx.line(tail,p,heart,(.86+1.18*pulse)*fade)
        tail.copy(p)
      }
    }
  }
}
