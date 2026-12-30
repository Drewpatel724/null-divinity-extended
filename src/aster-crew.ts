import type {Vector3 as Vec} from 'three'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {V,Y,basis,smooth,tau} from './math'
import {q,shapes} from './forge'
import type {Form} from './harbour-form'

// Share the ship's two draws, even for the visor and the waving fingers.
const enum Part {
  Suit=7,Signal=8,Adult=16,Child=17,Visor=19,
  Rubber=40,Ceramic,Brass,Liner,Steel,Light,Glove,Pad,Webbing,Panel,Stripe,Patch,Shoulder,Hose,Scarf,Grip,Cuff
}
const enum Joint {Body,Shoulder,Elbow,Palm,Head,Parent,Thumb,Index,Middle,Ring,Little,Support,SupportThumb}
const armor=mergeVertices(shapes.armor),hub=mergeVertices(shapes.bar)
const shaft=mergeVertices(shapes.shaft)
const parent=V(-.241,.293,.145),child=V(.105,.209,.236)
const shoulder=V(.242,.004,.205),elbow=V(.405,.021,.248),wrist=V(.418,.193,.314)

type Surface=(u:number,row:number)=>Vec
type UV=(u:number,row:number,p:Vec)=>[number,number]
// Central differences across a ring give one continuous highlight. The
// final column is duplicated for UVs only. Rows run heel to crown.
function loft(f:Form,part:Part,joint:Joint,n:number,h:number,at:Surface,map?:UV,closed=true){
  const points:Vec[]=[],tangent=V(),normal=V(),stride=n+1
  for(let j=0;j<=h;j++)for(let k=0;k<=n;k++)points.push(at(k/n,j))
  for(let j=0,i=0;j<=h;j++)for(let k=0;k<=n;k++,i++){
    tangent.subVectors(points[k<n?i+1:closed?i+1-n:i],points[k?i-1:closed?i+n-1:i])
    normal.subVectors(points[j<h?i+stride:i],points[j?i-stride:i])
    normal.crossVectors(tangent,normal).normalize()
    const p=points[i],uv=map?.(k/n,j,p)
    const b=f.point(p,normal,uv?uv[0]:k/n,uv?uv[1]:j/h,part,joint)
    if(k&&j)f.face(b-1-stride,b-stride,b,b-1)
  }
}

// Thin walls of the helmet close behind a padded communications hood.
// Sweep the pressure seal up over the brow and forward under the chin.
// The visor shares the last gasket ring with the hard shell.
function helmet(f:Form,glass:Form,young:boolean){
  const origin=young?child:parent,s=young?1:1.044,j=young?Joint.Head:Joint.Parent
  const at=(x:number,y:number,z:number)=>V(x,y,z).multiplyScalar(s).add(origin)
  const seal=(a:number,r:number,z:number)=>{
    // Flatten the crown and temples like the chamfers on Aster's nose.
    const x=r*Math.sin(a)*(1+.129*Math.cos(a)**2),y=-r*Math.cos(a)*(1+.129*Math.sin(a)**2)
    return at(.121*x*(1+.078*y-.041*y*y),.14*y+.002,z+.028*y*y-.004*y)
  }
  const rings=(id:Part,rows:number[][],steps=40)=>{
    loft(f,id,j,steps,rows.length-1,(u,k)=>seal(u*tau,rows[k][0],rows[k][1]))
  }
  rings(Part.Ceramic,[[.001,-.144],[.53,-.131],[.796,-.092],[1,-.049],[1.087,-.013],[1.097,.012],[1.081,.029]])
  rings(Part.Rubber,[[1.081,.028],[1.101,.033],[1.086,.053],[1.065,.059],[.962,.063],[.923,.052]])
  rings(Part.Steel,[[1.098,.035],[1.107,.04],[1.097,.045]])
  rings(Part.Brass,[[1.054,.056],[1.035,.064],[.998,.065],[.979,.061]])
  rings(Part.Liner,[[.96,.058],[.914,.048],[.853,.019],[.872,-.024],[.75,-.092],[.001,-.112]])
  // Soft cuffs inside the seal support the temples and the neck.
  rings(Part.Liner,[[.855,.009],[.821,.018],[.814,.032],[.817,.039],[.871,.042]])
  // Black interference glass with a second uninterrupted shell just
  // behind it. Keep the virtual reticle coordinates radial across the
  // facet lines. Even the oblique port view must see a closed volume.
  for(const coat of [false,true]){
    const dome=(k:number)=>1.555*(1-k/20)+.0003
    loft(coat?glass:f,coat?Part.Visor:young?Part.Child:Part.Adult,j,64,20,(u,k)=>{
      const stem=Math.sin(dome(k)),r=stem*(coat?.994:.983)
      return seal(u*tau,r,.062+(coat?.106:.101)*Math.cos(dome(k)))
    },(u,k)=>[.5+.5*Math.sin(u*tau)*Math.sin(dome(k)),.5-.5*Math.cos(u*tau)*Math.sin(dome(k))])
  }
  // The locking cams, front-mounted work lamps and recessed adjuster.
  const box=(part:Part,p:Vec,w:number,h:number,d:number,y=0,z=0)=>
    f.box(part,p,V(w,h,d).multiplyScalar(s),q(0,y,z),j)
  for(const sign of [-1,1]){
    const pin=(x:number)=>at(sign*x,-.006,-.009)
    f.pipe(Part.Rubber,pin(.105),pin(.143),.049*s,.055*s,16,j)
    f.pipe(Part.Steel,pin(.143),pin(.151),.055*s,.048*s,16,j)
    f.part(Part.Ceramic,hub,pin(.15),V(.087,.018,.087).multiplyScalar(s),q(0,0,Math.PI/2),j)
    f.part(Part.Rubber,hub,pin(.16),V(.052,.006,.052).multiplyScalar(s),q(0,0,Math.PI/2),j)
    f.part(Part.Brass,shaft,pin(.164),V(.023,.005,.023).multiplyScalar(s),q(0,0,Math.PI/2),j)
    box(Part.Signal,at(.145*sign,-.003,.027),.019,.043,.028,.23*sign)
    box(Part.Steel,at(.145*sign,-.004,.042),.026,.046,.013,.23*sign)
    box(Part.Rubber,at(.146*sign,-.004,.046),.024,.038,.016,.23*sign)
    box(Part.Light,at(.148*sign,-.004,.055),.007,.026,.003,.23*sign)
    for(const y of [-.027,.018]){
      box(Part.Brass,at(.149*sign,y,.049),.008,.003,.003,.23*sign)
    }
    for(const angle of [.22,.73,1.19,1.996,2.43,2.86]){
      const a=angle*sign,p=seal(a,1.063,.061)
      box(Part.Steel,p,.01,.007,.007,0,a)
      box(Part.Rubber,p.clone().add(V(0,0,.004)),.004,.002,.001,0,a+.21)
    }
    box(Part.Rubber,seal(.488*sign,1.03,.066),.024,.018,.011,.21*sign,.488*sign)
    box(Part.Brass,seal(.488*sign,1.03,.073),.013,.012,.006,.21*sign,.488*sign)
    for(let i=0;i<3;i++){
      box(Part.Light,seal((1.134+.055*i)*sign,.916,.054),.0036,.003,.004,0,1.174*sign)
    }
  }
  // The ribs all follow the pressure membrane so the enamel doesn't
  // cut into it when the wearer looks up. A family keel carries a star.
  function crest(part:Part,start:number,end:number,r0:number,r1:number,lip:number,rows=7){
    loft(f,part,j,Math.max(6,Math.ceil((end-start)*18)),rows,(u,k)=>{
      const a=start+(end-start)*u,t=k/rows
      const b=.86+.14*Math.cos(tau*(u-.5)),taper=.54+.46*b
      const r=r0+(r1-r0)*t*taper+.043*(1-b)+.011*Math.sin(a*4)**2
      return seal(a,r,.063+lip+.107*Math.sqrt(Math.max(.00045,1-(r*.996)**2)))
    },undefined,false)
  }
  for(const mid of [0,Math.PI]){
    const brow=mid!==0,h=brow?.99:.81
    const r=brow?(young?.824:.726):(young?.752:.669)
    crest(Part.Rubber,mid-h-.048,mid+h+.048,r-.04,1.035,.001)
    crest(Part.Steel,mid-h,mid+h,r-.032,.976,.003)
    crest(Part.Ceramic,mid-h+.02,mid+h-.02,r,.987,.005)
    crest(Part.Brass,mid-h+.048,mid+h-.048,r+.014,r+.039,.008,2)
    if(brow){
      crest(Part.Webbing,mid-.163,mid+.163,r-.073,.994,.011,5)
      crest(Part.Brass,mid-.041,mid+.041,r-.061,.993,.015,4)
      crest(Part.Light,mid-.021,mid+.021,r-.073,r+.027,.018,3)
    }else{
      for(let k=-3;k<=3;k++)crest(Part.Rubber,k*.086-.022,k*.086+.022,r+.068,.939,.011,4)
      crest(Part.Light,-.174,.174,r-.025,r+.005,.011,2)
    }
  }
  for(const sign of [-1,1]){
    const a=sign*1.49
    crest(Part.Rubber,a-.256,a+.229,.759,.998,.002)
    crest(Part.Steel,a-.235,a+.221,.782,.973,.005)
    crest(Part.Ceramic,a-.203,a+.215,.792,.971,.008)
    for(let i=-1;i<=1;i++){
      const k=a+i*.081
      crest(i===0?Part.Light:Part.Brass,k-.021,k+.021,.804,.925-.034*Math.abs(i),.012,3)
    }
  }
}

// The collar is fixed to the suit. A gathered neck seal under the moving
// helmet prevents an open seam on a nod or a sideways glance.
function collar(f:Form,young:boolean){
  const head=young?child:parent,s=young?1:1.054
  const at=(x:number,y:number,z:number)=>V(x,y-.15,z-.007).multiplyScalar(s).add(head)
  const ring=(part:Part,profile:number[][],fold=0)=>{
    loft(f,part,Joint.Body,32,profile.length-1,(u,k)=>{
      const [height,r]=profile[k],a=u*tau
      const y=height+fold*(.005*Math.sin(2*a+k*.46)-.011*Math.cos(a))
      return at(Math.sin(a)*r,y,Math.cos(a)*r)
    })
  }
  ring(Part.Liner,[[.002,.087],[.025,.078],[.042,.065],[.073,.059],[.084,.002]])
  ring(Part.Rubber,[[-.022,.112],[-.011,.131],[.007,.137],[.014,.106],[.027,.094]])
  ring(Part.Steel,[[.004,.134],[.009,.132],[.012,.123],[.011,.114]])
  ring(Part.Steel,[[-.011,.131],[-.008,.137],[.003,.137],[.006,.133]])
  ring(Part.Brass,[[-.006,.1375],[.001,.1375]])
  ring(Part.Scarf,[[-.067,.065],[-.052,.118],[-.042,.131],[-.036,.128],[-.033,.138],
    [-.026,.139],[-.023,.136],[-.019,.141],[-.013,.134],[-.009,.119]],1)
  for(const sign of [-1,1]){
    const yaw=sign*.755,rot=q(0,yaw)
    const latch=(part:Part,d:number,w:number,h:number,b:number)=>
      f.box(part,at(d*Math.sin(yaw),-.002,d*Math.cos(yaw)),V(w,h,b).multiplyScalar(s),rot)
    latch(Part.Rubber,.136,.026,.024,.008)
    latch(Part.Steel,.141,.021,.018,.005)
    latch(Part.Brass,.144,.011,.017,.003)
  }
}

function suit(f:Form,young:boolean){
  const origin=young?V(.105,.058,.205):V(-.256,.14,.106)
  const size=young?V(1,1,1):V(1.38,1.31,1.34)
  const at=(x:number,y:number,z:number)=>V(x+(young?0:.115*y),y,z).multiply(size).add(origin)
  const rows=[
    [-.459,.136,.09],[-.247,.136,.108],[-.213,.134,.114],[-.183,.134,.107],
    [-.158,.135,.11],[-.143,.137,.11],[-.129,.132,.107],[-.113,.137,.112],
    [-.081,.145,.114],[-.056,.151,.106],[-.047,.157,.094],[-.042,.162,.091],
    [-.032,.159,.083],[-.019,.141,.071],[-.004,.113,.063],[.015,.071,.054]
  ]
  loft(f,Part.Suit,Joint.Body,28,rows.length-1,(u,k)=>{
    const [y,w,d]=rows[k],a=tau*u
    const dart=.0039*Math.cos(9*a+.26*k)+.0013*Math.sin(6*a-.37*k)
    return at(w*Math.sin(a),y+dart,(d+dart)*Math.cos(a))
  },(u,k)=>[u,rows[k][0]])
  // Sealed centre zip and a pair of pull tabs under the collar.
  f.beam(Part.Webbing,at(0,-.254,.114),at(0,-.063,.114),.016*size.x,.009)
  f.beam(Part.Steel,at(0,-.249,.12),at(0,-.066,.12),.0032*size.x,.003)
  for(const y of [-.119,-.082]){
    f.box(Part.Rubber,at(0,y,.12),V(.014,.023,.01).multiply(size))
    f.box(Part.Brass,at(0,y,.126),V(.007,.016,.003).multiply(size))
  }
  // Tail of the child's flight scarf tucks under the chest strap.
  if(young){
    loft(f,Part.Scarf,Joint.Body,10,7,(u,k)=>{
      const a=u*tau,t=k/7
      return at(-.023+.031*t+.025*Math.sin(a),-.155+.131*t,.115+.021*t+.006*Math.cos(a)+.004*Math.sin(a*3+3*t))
    })
  }
  // Two curved, stitched webs hug the padded chest. The lower belt and
  // equipment pouch meet them just above the sill.
  for(const sign of [-1,1]){
    const path=[[-.288,.048,.104],[-.194,.052,.112],[-.139,.061,.109],[-.087,.078,.104],
      [-.054,.094,.088],[-.027,.106,.069],[-.004,.115,.035],[-.015,.116,-.024]]
    loft(f,Part.Webbing,Joint.Body,8,path.length-1,(u,k)=>{
      const [y,x,z]=path[k],a=tau*u
      const across=.018*Math.sign(Math.sin(a))*Math.sqrt(Math.abs(Math.sin(a)))
      return at(sign*x+across,y,z-across*.55*sign+.006*Math.cos(a))
    })
    const buckle=q(0,.43*sign,-.26*sign)
    const plate=(part:Part,x:number,y:number,z:number,w:number,h:number,d:number)=>
      f.box(part,at(x*sign,y,z),V(w,h,d).multiply(size),buckle)
    plate(Part.Steel,.072,-.106,.115,.041,.026,.009)
    plate(Part.Webbing,.072,-.106,.121,.032,.014,.006)
    plate(Part.Brass,.076,-.095,.121,.032,.004,.006)
    plate(Part.Webbing,.087,-.062,.102,.036,.034,.008)
    plate(Part.Stripe,.087,-.062,.106,.029,.012,.005)
  }
  // Manual regulator with a separate feed hose, a brass bail and a tiny
  // three-bar pressure readout next to the mission patch.
  const sign=young?1:-1
  const rotation=q(0,.218*sign,-.048*sign)
  const block=(part:Part,x:number,y:number,z:number,w:number,h:number,d:number,round=false)=>{
    const p=V(sign*x,y,z).applyQuaternion(rotation)
    f.part(part,round?armor:shapes.block,at(.038*sign+p.x,-.147+p.y,.127+p.z),V(w,h,d).multiply(size),rotation)
  }
  block(Part.Rubber,0,0,0,.089,.069,.025,true)
  block(Part.Steel,0,0,.012,.085,.066,.008,true)
  block(Part.Panel,0,.002,.017,.076,.052,.006,true)
  block(Part.Light,.009,.014,.021,.034,.003,.001)
  block(Part.Brass,-.024,.011,.021,.014,.009,.004)
  for(let i=-1;i<=1;i++)block(Part.Steel,-.024+.005*i,-.011,.021,.002,.009,.002)
  for(let i=0;i<3;i++)block(i===2?Part.Light:Part.Stripe,.01+i*.008,-.005,.021,.003,.006+i*.003,.002)
  block(Part.Brass,.002,-.03,.019,.06,.006,.007)
  block(Part.Rubber,-.005,-.051,.001,.021,.029,.015)
  block(Part.Steel,-.005,-.061,.004,.028,.006,.015)
  const hose=[at(.033*sign,-.205,.132),at(.033*sign,-.225,.13),at(.025*sign,-.246,.128),
    at(.007*sign,-.261,.125),at(-.048*sign,-.272,.119),at(-.099*sign,-.26,.094),at(-.13*sign,-.218,.021)]
  const axis=V(),normal=V(0,0,1),across=V()
  loft(f,Part.Hose,Joint.Body,9,hose.length-1,(u,k)=>{
    axis.subVectors(hose[Math.min(k+1,hose.length-1)],hose[Math.max(k-1,0)]).normalize()
    across.crossVectors(axis,normal).normalize()
    normal.crossVectors(across,axis).normalize()
    const r=.008*size.x
    return hose[k].clone().addScaledVector(across,r*Math.sin(u*tau)).addScaledVector(normal,r*Math.cos(u*tau))
  })
  // The embroidered star echoes the hull stencil. A thin gasket and
  // silver studs pick up light around the regulator's perimeter.
  const patch=at(-sign*.041,-.142,young?.134:.131)
  const patchAngle=q(0,-.13*sign,.067*sign)
  f.part(Part.Webbing,armor,patch,V(.037,.043,.011).multiply(size),patchAngle)
  f.box(Part.Patch,patch.clone().add(V(0,0,.007*size.z)),V(.031,.036,.004).multiply(size),patchAngle)
  for(const i of [-1,1])for(const j of [-1,1]){
    block(Part.Steel,.034*i,.002+.022*j,.02,.003,.003,.002)
  }
  collar(f,young)
}

// Shoulder bladder, compression band, stacked elbow folds and wrist
// closure follow the bone axis. Put seams in sleeve coordinates so their
// position is independent of the bend of the arm.
function sleeve(f:Form,a:Vec,b:Vec,upper:boolean,s:number,j=Joint.Body){
  const axis=b.clone().sub(a),length=axis.length()
  const turn=q().setFromUnitVectors(Y,axis.normalize())
  const profile=upper?[
    [-.347,.001],[-.32,.027],[-.259,.046],[-.153,.059],[-.023,.064],[.131,.065],
    [.202,.061],[.246,.057],[.269,.061],[.301,.062],[.461,.061],[.48,.059],[.49,.055],
    [.553,.056],[.614,.057],[.684,.052],[.756,.053],[.807,.047],[.872,.051],[.924,.047],
    [.983,.047],[1.084,.043],[1.162,.032],[1.228,.015],[1.24,.001]
  ]:[
    [-.204,.001],[-.176,.021],[-.096,.037],[-.016,.046],[.034,.048],[.098,.042],
    [.141,.051],[.21,.05],[.253,.046],[.324,.05],[.418,.049],[.511,.047],
    [.566,.043],[.606,.045],[.655,.041],[.695,.042],[.719,.039],[.739,.044],
    [.886,.04],[.913,.036],[.96,.035],[1.006,.033],[1.021,.026],[1.027,.001]
  ]
  const at=(t:number,r:number,angle:number)=>V(r*Math.sin(angle)*s,t*length,r*Math.cos(angle)*s).applyQuaternion(turn).add(a)
  loft(f,upper?Part.Shoulder:Part.Cuff,j,16,profile.length-1,(u,k)=>{
    const [t,r]=profile[k],angle=u*tau
    const fold=upper?smooth(.529,.71,t):smooth(.742,.568,t)
    const knot=1+.027*Math.sin(3*angle+.7)+fold*.048*Math.sin(4*angle+21*t)
    return at(t+.036*fold*Math.sin(2*angle+t*8),r*knot,angle)
  },(u,k)=>[u,profile[k][0]])
  if(!upper){
    f.pipe(Part.Rubber,at(.888,0,0),at(1.019,0,0),.04*s,.0355*s,16,j)
    loft(f,Part.Grip,j,16,4,(u,k)=>{
      const [h,r]=[[.989,.036],[1.011,.037],[1.034,.034],[1.053,.028],[1.059,.003]][k]
      return at(h,r,u*tau)
    })
    f.pipe(Part.Steel,at(.923,0,0),at(.976,0,0),.04*s,.0379*s,16,j)
    f.pipe(Part.Brass,at(.964,0,0),at(.983,0,0),.039*s,.038*s,16,j)
    for(let k=0;k<4;k++){
      const angle=k*tau/4+.143,orientation=turn.clone().multiply(q(0,angle))
      f.box(Part.Rubber,at(.937,.04,angle),V(.014,.022,.004).multiplyScalar(s),orientation,j)
      f.box(Part.Steel,at(.939,.043,angle),V(.009,.017,.003).multiplyScalar(s),orientation,j)
      f.box(Part.Brass,at(.965,.045,angle),V(.006,.005,.002).multiplyScalar(s),orientation,j)
    }
  }
}

// Local +Y runs from wrist to knuckles. The pressure glove has a thicker
// thenar pad, an opposable thumb and gussets over the creases. Static
// hands use the same pattern curled around the shoulder or the sill.
function glove(f:Form,base:Vec,s:number,right:boolean,along:Vec,palm:Vec,waving=false){
  const z=V().crossVectors(along,palm).cross(along).normalize()
  const rotation=basis(z,along)
  const at=(x:number,y:number,z:number)=>
    V(right?-x:x,y,z).multiplyScalar(s).applyQuaternion(rotation).add(base)
  const rows=[
    [-.013,.024,.017],[.001,.029,.022],[.017,.034,.023],[.032,.041,.023],
    [.043,.043,.021],[.056,.043,.02],[.069,.042,.018],[.077,.039,.014],
    [.082,.036,.011],[.084,.028,.001]
  ]
  const cradle=!right&&!waving
  loft(f,Part.Glove,waving?Joint.Palm:cradle?Joint.Support:Joint.Body,16,rows.length-1,(u,k)=>{
    const [y,w,d]=rows[k],a=u*tau,x=w*Math.sin(a)
    const pad=Math.exp(-(((x+.019)/.016)**2+((y-.035)/.019)**2))
    return at(x,y-.006*(x/.041)**2,(d+.009*pad)*Math.cos(a)-.002)
  })
  // Root, spread, length and base radius. Knuckles roll forward a little
  // even at full extension. The little finger flexes furthest.
  const fingers=[
    [-.023,.031,-1.016,.066,.016],[-.029,.066,-.227,.08,.0115],
    [-.0095,.069,-.054,.086,.0117],[.011,.066,.131,.079,.0112],[.03,.061,.337,.065,.0106]
  ]
  const taper=[[-.123,.24],[-.058,.907],[0,1.072],[.15,1.044],[.307,.934],[.365,.98],[.39,.86],[.42,.976],
    [.572,.909],[.65,.896],[.675,.798],[.714,.88],[.805,.823],[.92,.771],[.982,.478],[1,.021]]
  fingers.forEach(([x,y,spread,length,r],i)=>{
    const cup=!right&&!waving
    const angle=waving?spread:i===0?cup?-.254:-.79:spread*.302
    const curl=waving?.231:cup?i===0?1.697:.664:i===0?.636:.827+i*.068
    const sin=Math.sin(angle),cos=Math.cos(angle)
    loft(f,Part.Pad,waving?Joint.Thumb+i:cradle?Joint.SupportThumb+i:Joint.Body,waving?10:7,taper.length-1,(u,k)=>{
      const [t,w]=taper[k],a=u*tau
      const bend=t*curl,reach=length*Math.sin(bend)/curl
      const dx=r*w*Math.sin(a),dz=r*w*Math.cos(a)
      const dy=reach-dz*Math.sin(bend)
      return at(x+dx*cos+dy*sin,y-dx*sin+dy*cos,
        (i===0?.007:0)+length*(1-Math.cos(bend))/curl+dz*Math.cos(bend))
    },(u,k)=>[u,taper[k][0]])
  })
}

function arms(f:Form){
  const arm=(a:Vec,b:Vec,c:Vec,s:number,wave=false,cradle=false)=>{
    sleeve(f,a,b,true,s,wave?Joint.Shoulder:Joint.Body)
    sleeve(f,b,c,false,s,wave?Joint.Elbow:cradle?Joint.Support:Joint.Body)
    return c
  }
  // The parent braces one hand on the sill and cups the small shoulder.
  const brace=arm(V(-.446,.065,.123),V(-.476,-.146,.267),V(-.244,-.184,.333),1.38)
  glove(f,brace,1.229,true,V(1,-.12,.278),V(-.07,-1,-.17))
  const hug=arm(V(-.083,.064,.089),V(-.021,-.115,.102),V(-.111,.023,.221),1.18,false,true)
  glove(f,hug,1.188,false,V(.468,-.512,.747),V(.598,-.082,-.762))
  const sill=arm(V(-.026,.002,.203),V(-.059,-.163,.251),V(.018,-.194,.341),1)
  glove(f,sill,1,true,V(.701,-.095,.529),V(.112,-.891,-.408))
  arm(shoulder,elbow,wrist,1,true)
  glove(f,wrist,1,false,Y,V(0,0,1),true)
}

export function family(f:Form,glass:Form){
  for(const young of [true,false]){
    helmet(f,glass,young)
    suit(f,young)
  }
  arms(f)
}
