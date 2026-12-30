import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {Form} from './harbour-form'
import {canopy} from './launch-route'
import {V,tau} from './math'
import {q,shapes} from './forge'

// Share vertices within each bevel, keeping UV splits and hard edges.
const rounded=mergeVertices(shapes.armor),bolt=mergeVertices(shapes.shaft)
type Vec=ReturnType<typeof V>
type Profile=[number,number][]
type Axis=(angle:number,r:number,depth:number)=>Vec

// The first twenty addresses belong to the original dispatch and the two
// pressure suits. Hull materials end at 39, leaving a separate crew range.
export enum Finish {
  Carbon,Enamel,Brass,Ice,Honey,Pulse,Lamp,Cloth,Scarf,Skin,Hair,Tint,Seat,Glove,White,Glass,Adult,Child,Locks,Visor,
  Steel,Seal,Shell,LeadingEdge,Stator,Field,Fin,Shield,Window,Nameplate,Cabin,Cushion,Display,Trim,Plate,Emitter,Grille,Petal
}
const {Carbon,Brass,Ice,Honey,White,Steel,Seal,Shell,LeadingEdge,Stator,Field,Fin,Shield,Window,
       Nameplate,Cabin,Cushion,Display,Trim,Plate,Emitter,Grille,Petal}=Finish

// Each station is [x, centre height, half height, half beam, offset].
// Superelliptic cross-sections give the pressure vessel broad flanks and
// rolled shoulders without an abrupt change in normal at the waterline.
function loft(f:Form,m:number,stations:number[][],sides=16,power=.62){
  const unit=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x)<1e-9?0:Math.abs(x),power)
  const at=(i:number,a:number)=>{
    const [x,y,h,w,z=0]=stations[i]
    return V(x,y+h*unit(Math.sin(a)),z+w*unit(Math.cos(a)))
  }
  for(let i=0;i<stations.length;i++)for(let j=0;j<=sides;j++){
    const u=j/sides,a=tau*u,p=at(i,a)
    const dx=at(Math.min(i+1,stations.length-1),a).sub(at(Math.max(i-1,0),a))
    const n=dx.cross(at(i,a+.005).sub(at(i,a-.005))).normalize()
    const k=f.point(p,n,u,p.x,m)
    if(i&&j)f.face(k-sides-2,k-1,k,k-sides-1)
  }
}

// Turn a profile about a local spindle. The same operation cuts the
// injector throats, service rings, docking lock and part-circle fairings.
function turn(f:Form,at:Axis,m:number,profile:Profile,n:number,start=0,arc=tau){
  for(let j=0;j<=n;j++){
    const u=j/n,a=start+arc*u
    const tangent=at(a+.001,1,0).sub(at(a-.001,1,0))
    for(let i=0;i<profile.length;i++){
      const [r,d]=profile[i],prev=profile[Math.max(0,i-1)],next=profile[Math.min(profile.length-1,i+1)]
      const normal=at(a,...next).sub(at(a,...prev)).cross(tangent).normalize()
      const k=f.point(at(a,r,d),normal,u,i/(profile.length-1),m)
      if(i&&j)f.face(k-profile.length-1,k-1,k,k-profile.length)
    }
  }
}

// Rolled strips and concentric seals fitted to a closed, mitred outline.
// Keep a separate normal either side of every corner.
function trim(f:Form,m:number,outline:Vec[],profile:Profile,axis:Vec){
  const n=outline.length
  const dirs=outline.map((p,i)=>outline[(i+1)%n].clone().sub(p).cross(axis).normalize())
  const mitres=dirs.map((d,i)=>{
    const bisector=dirs[(i+n-1)%n].clone().add(d).normalize()
    return bisector.divideScalar(Math.max(.14,d.dot(bisector)))
  })
  for(let i=0;i<n;i++){
    for(let j=0;j<profile.length;j++){
      const [r,z]=profile[j],prev=profile[Math.max(0,j-1)],next=profile[Math.min(j+1,profile.length-1)]
      const normal=axis.clone().multiplyScalar(next[0]-prev[0]).addScaledVector(dirs[i],prev[1]-next[1]).normalize()
      for(let h=0;h<2;h++){
        const index=(i+h)%n
        const point=outline[index].clone().addScaledVector(mitres[index],r).addScaledVector(axis,z)
        const k=f.point(point,normal,h,j/(profile.length-1),m)
        if(h&&j)f.face(k-3,k-2,k,k-1)
      }
    }
  }
}

function octagon(at:(x:number,y:number)=>Vec,w:number,h:number,r:number){
  return [at(-w+r,-h),at(w-r,-h),at(w,-h+r),at(w,h-r),at(w-r,h),at(-w+r,h),at(-w,h-r),at(-w,-h+r)]
}

// The same four corner coordinates are used by the sweep solver. The
// rim and frit sit outside the two glass triangles and hide their edges.
function ports(f:Form,glass:Form,k:number){
  const {a,b,c,d,e,h}=canopy(k)
  const axis=V(0,0,1)
  const rim=[a,b,c,d]
  glass.quad(Finish.Glass,a,b,c,d)
  f.quad(Window,b,e,h,c)
  f.level('far')
  trim(f,Carbon,rim,[[-.017,0],[.043,k*.028]],axis)
  f.level('near')
  const shape=(m:number,p:Profile)=>trim(f,m,rim,p.map(([r,z])=>[r,k*z]),axis)
  shape(Seal,[[-.022,-.015],[-.024,.004],[-.018,.015],[.054,.027],[.066,-.018]])
  shape(Brass,[[-.017,.011],[-.014,.021],[-.009,.022],[-.006,.017]])
  shape(Steel,[[.004,.016],[.015,.036],[.046,.045],[.059,.036],[.069,-.016]])
  shape(LeadingEdge,[[.019,.036],[.023,.04],[.034,.042]])
  for(const [u,v] of [[a,b],[b,c],[c,d],[d,a],[e,h],[c,h],[b,e]]){
    const delta=v.clone().sub(u),length=delta.length()
    const edge=V(delta.y,-delta.x,0).normalize()
    const p=(s:number,r:number,z:number)=>V().lerpVectors(u,v,s).addScaledVector(edge,r).addScaledVector(axis,k*z)
    if(u===e||v===e||v===h){
      f.pipe(Carbon,u,v,.038,.034,9)
      f.pipe(Brass,p(0,0,.033),p(1,0,.031),.007,.007,5)
      continue
    }
    for(const s of [.084,.5,.916]){
      const r=.031
      f.pipe(Seal,p(s,r,.039),p(s,r,.042),.016,.013,9)
      f.part(Brass,bolt,p(s,r,.044),V(.017,.006,.017),q(tau/4))
    }
    const offset=u===c?.058:.05
    f.pipe(Seal,p(.09,offset,.031),p(.91,offset,.031),.009,.009,6)
    if(length>1)f.pipe(u===c?Honey:Ice,p(.21,offset,.039),p(.79,offset,.039),.005,.005,6)
  }
  // Tapered corner gussets carry the pressure load at the junctions.
  for(const [i,x] of rim.entries()){
    const prev=rim[(i+3)%4],next=rim[(i+1)%4]
    const point=(u:number,v:number,z:number)=>x.clone().lerp(prev,u).addScaledVector(next.clone().sub(x),v).addScaledVector(axis,k*z)
    const w=i%2===0?.141:.107
    f.quad(Carbon,point(-.02,-.02,.049),point(w,-.021,.044),point(w*.78,.037,.04),point(-.021,w*.91,.044))
    f.pipe(Trim,point(.112,-.016,.048),point(-.016,.094,.048),.008,.008,7)
    f.part(Brass,bolt,point(.022,.023,.052),V(.021,.012,.021),q(tau/4))
  }
  // Clamps at the base of the aft and forward mullions.
  for(const t of [.07,.24,.821,.929]){
    const v=V().lerpVectors(b,c,t)
    f.box(Shield,v.clone().add(V(.036,0,.017*k)),V(.112,.034,.069),q(0,.039*k,.241))
    f.box(Trim,v.clone().add(V(.034,0,.053*k)),V(.064,.007,.009),q(0,.039*k,.241))
  }
  f.level('both')
}

function cabin(f:Form){
  // Warm light wells in a curved pressure bulkhead behind the seats.
  // Blue light comes from below the sill, amber light from the ceiling.
  f.box(Cabin,V(.03,.104,-.318),V(1.46,.866,.081))
  f.box(Cabin,V(-.021,.529,.01),V(1.361,.084,.854))
  f.box(Cabin,V(.044,-.337,.013),V(1.636,.091,.917))
  f.box(Cabin,V(-.667,.103,0),V(.094,.829,.64))
  f.box(Finish.Lamp,V(-.07,.374,-.219),V(1.016,.171,.041))
  f.level('near')
  for(const s of [-1,1]){
    f.quad(Cabin,V(-.62,-.277,.301*s),V(-.62,.495,.301*s),V(-.629,.495,.45*s),V(-.618,-.277,.471*s))
    f.pipe(Trim,V(-.607,-.279,.339*s),V(-.607,.487,.339*s),.015,.015,7)
  }
  for(let i=-3;i<=3;i++){
    const x=i*.173,y=.026,z=-.235+.005*i*i
    f.part(Cushion,rounded,V(x,y,z),V(.154,.683,.081),q(0,-i*.09))
    f.pipe(Cabin,V(x-.081,-.308,z+.023),V(x-.081,.508,z+.023),.017,.017,7)
    f.pipe(Trim,V(x-.078,-.298,z+.037),V(x-.078,.503,z+.037),.006,.006,7)
    f.box(Seal,V(x,.306,z+.041),V(.111,.031,.011))
    f.box(Trim,V(x,.305,z+.048),V(.067,.007,.009))
  }
  // Tensioned floor slats tie into the fore and aft sills.
  for(let i=0;i<9;i++){
    const z=-.228+.081*i
    f.box(Finish.Seat,V(.034,-.293,z),V(1.327,.016,.076))
    f.pipe(Seal,V(-.622,-.283,z+.039),V(.731,-.283,z+.039),.004,.004,5)
  }
  f.pipe(Trim,V(-.629,-.271,.469),V(.829,-.271,.435),.019,.021,8)
  f.pipe(Seal,V(-.624,-.278,.438),V(.802,-.277,.407),.021,.02,9)
  f.part(Finish.Seat,rounded,V(-.076,-.281,.381),V(.873,.055,.131))
  f.pipe(Trim,V(-.521,-.276,.447),V(.365,-.276,.447),.005,.005,7)
  for(let i=0;i<8;i++){
    const x=-.564+i*.171
    f.box(Cabin,V(x,.474,-.04),V(.147,.023,.346))
    f.box(Trim,V(x,.46,-.165),V(.052,.009,.016))
  }
  f.box(Cabin,V(-.016,.052,-.261),V(1.237,.163,.11))
  f.box(Trim,V(-.016,.364,-.176),V(1.231,.012,.017))
  f.box(Cabin,V(-.019,.474,-.161),V(1.244,.058,.093))
  for(const x of [-.296,.132]){
    const lean=q(-.19)
    f.part(Finish.Seat,rounded,V(x,-.038,-.042),V(.354,.465,.108),lean)
    f.part(Cushion,rounded,V(x,.127,-.058),V(.311,.261,.116),lean)
    for(const sign of [-1,1]){
      const u=x+sign*.166
      f.beam(Trim,V(u,.18,-.083),V(u,-.261,.011),.021,.066)
      f.box(Brass,V(u,.107,-.043),V(.028,.019,.027))
    }
  }
  for(const s of [-1,1]){
    f.box(Seal,V(.004,.487,.256*s),V(1.214,.027,.1))
    f.box(Finish.Lamp,V(.003,.472,.256*s),V(1.17,.015,.045))
    f.pipe(Trim,V(-.563,.473,.306*s),V(.601,.473,.306*s),.007,.007,6)
  }
  // Brake console, louvred readouts and a row of recessed keys beside
  // the emergency lock. Keep clear of the crane and the moving wrist.
  f.part(Cabin,rounded,V(.934,-.184,.012),V(.332,.241,.664),q(0,0,.133))
  const panel=(v:number,d:number,z:number)=>V(.768+v*.277-d,-.136+v,z)
  for(let i=-1;i<=1;i++){
    const z=.184*i
    f.box(Seal,panel(0,.015,z),V(.042,.154,.167),q(0,0,-.269))
    f.quad(Display,panel(-.052,.039,z-.071),panel(-.052,.039,z+.071),
      panel(.054,.039,z+.071),panel(.054,.039,z-.071))
    for(let j=0;j<4;j++){
      f.box(j===i+1?Honey:Steel,panel(-.068,.035,z+.024*(j-1.5)),V(.017,.013,.018))
    }
    f.pipe(Trim,panel(.072,.029,z-.073),panel(.072,.029,z+.073),.005,.005)
  }
  // Isolate the fore bulkhead display from the silhouette of the raised
  // glove. Warm light from the well is visible around its brass frame.
  f.part(Cabin,rounded,V(.594,.091,-.146),V(.231,.814,.129))
  f.box(Seal,V(.595,.213,-.072),V(.176,.244,.039))
  f.box(Cabin,V(.596,.225,-.049),V(.148,.19,.011))
  f.box(Trim,V(.596,.101,-.047),V(.136,.009,.009))
  for(const x of [.551,.626]){
    f.box(Seal,V(x,-.064,-.067),V(.062,.189,.062))
    for(let j=0;j<5;j++)f.box(j===1?Honey:Steel,V(x,.001-j*.03,-.036),V(.039,.014,.012))
  }
  for(const x of [.489,.697]){
    f.pipe(Trim,V(x,-.279,-.102),V(x,.494,-.102),.012,.012,7)
    f.pipe(Cabin,V(x,-.112,-.104),V(x,.202,-.104),.017,.017,7)
  }
  for(let i=0;i<5;i++){
    const y=.159+i*.031
    f.box(Seal,V(.625,y,-.042),V(.086,.017,.012))
    f.box(Cabin,V(.629,y+.006,-.034),V(.073,.006,.004))
  }
  f.box(Trim,V(.621,.343,-.06),V(.076,.008,.009))
  // A narrow maintenance gallery behind the reverse window.
  for(const y of [-.139,.319]){
    f.pipe(Brass,V(-.692,y,-.387),V(.697,y,-.39),.011,.011,7)
    f.pipe(Steel,V(-.692,y-.036,-.388),V(.697,y-.036,-.387),.014,.014,7)
    f.box(Ice,V(.045,y+.021,-.38),V(1.206,.006,.016))
  }
  for(let j=0;j<6;j++){
    const x=-.46+.2*j
    f.part(Cabin,rounded,V(x,.086,-.363),V(.173,.376,.047))
    if(j===0||j===5){
      f.box(Seal,V(x,.077,-.396),V(.152,.241,.022))
      f.box(Display,V(x,.104,-.412),V(.136,.172,.013))
      f.box(Honey,V(x,-.017,-.409),V(.047,.005,.012))
      continue
    }
    // The four oxygen cartridges stay below a common pressure rail.
    const mount:Axis=(a,r,y)=>V(x+r*Math.sin(a),y,-.361-r*Math.cos(a))
    turn(f,mount,Steel,[[.032,-.108],[.056,-.086],[.062,-.052],[.062,.162],[.048,.198],[.02,.221]],12)
    turn(f,mount,Trim,[[.018,.212],[.025,.222],[.023,.248],[.029,.256],[.013,.26]],10)
    f.pipe(Trim,V(x,.238,-.361),V(x,.312,-.387),.012,.011,7)
    f.pipe(Carbon,V(x,-.103,-.361),V(x,-.141,-.386),.023,.021,7)
    for(const y of [-.043,.142]){
      turn(f,mount,Carbon,[[.046,y-.027],[.07,y-.021],[.07,y+.011],[.057,y+.025]],12)
      turn(f,mount,Brass,[[.071,y-.017],[.071,y-.011]],12)
    }
    f.box(Seal,V(x,.044,-.421),V(.064,.064,.015))
    f.box(j===3?Honey:Ice,V(x,.052,-.434),V(.031,.005,.012))
    f.box(Trim,V(x,.037,-.434),V(.041,.004,.012))
  }
  f.level('both')
}

// Transverse field drives. A bed of twisted cooling vanes is fixed to the
// casing. A narrow field circulates in the channel above them on Aster time.
function drive(f:Form,k:number){
  const at:Axis=(a,r,z)=>V(-1.062+r*Math.cos(a),.062+r*Math.sin(a),k*z)
  const ring=(m:number,p:Profile,n=56)=>turn(f,at,m,p,n)
  f.level('far')
  ring(Carbon,[[.604,.284],[.581,.496],[.097,.556]],20)
  ring(Brass,[[.589,.489],[.538,.524]],20)
  ring(Ice,[[.384,.539],[.357,.551]],18)
  ring(Emitter,[[.114,.588],[0,.599]],16)
  f.level('near')
  // Combustion chamber, throat and the annular magnetic yoke.
  ring(Seal,[[.543,.257],[.567,.352],[.51,.391],[.391,.361],[.14,.438]])
  ring(Shell,[[.471,.279],[.566,.294],[.599,.331],[.607,.366],[.603,.414],[.578,.462]])
  ring(Steel,[[.577,.429],[.584,.459],[.563,.48],[.518,.465],[.501,.414]])
  ring(Brass,[[.588,.443],[.586,.464],[.569,.481],[.556,.482]])
  ring(Seal,[[.553,.477],[.542,.484],[.518,.471],[.513,.45]])
  ring(Field,[[.539,.482],[.53,.488],[.52,.477]])
  ring(Steel,[[.52,.458],[.497,.434],[.496,.413],[.485,.397]])
  ring(Trim,[[.49,.403],[.483,.42],[.471,.413]])
  ring(Stator,[[.464,.401],[.437,.408],[.392,.411]])
  ring(Carbon,[[.398,.4],[.39,.411],[.381,.405],[.376,.38]])
  ring(Field,[[.364,.386],[.343,.39]])
  ring(Brass,[[.328,.39],[.328,.429],[.31,.449],[.29,.445]])
  ring(Seal,[[.306,.43],[.291,.446],[.242,.443],[.207,.491]])
  // A band of vanes with a sharp polished edge. The pressure and suction
  // faces meet at different depths and spiral at different rates.
  for(let i=0;i<36;i++){
    const a=i*tau/36
    const blade=(h:number,t:number)=>at(a+h*(.238-.046*h)+t*.124,.228+h*.283,
      .45-h*.071+.028*h*(1-h)-.062*t)
    for(let j=0;j<3;j++){
      const u=j/3,v=(j+1)/3
      f.quad(Fin,blade(u,0),blade(u,1),blade(v,1),blade(v,0))
      f.quad(i%6===0?Brass:Steel,blade(u,-.071),blade(u,0),blade(v,0),blade(v,-.071))
    }
  }
  // Curved fairings clamp the yoke to its heat shield. Exposed pin bolts
  // and etched balance marks lie between the fairings on the silver lip.
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12
    turn(f,at,i%3?Shield:Steel,[[.553,.475],[.567,.493],[.601,.47],[.608,.422]],5,a-.219,.438)
    turn(f,at,i%3?Brass:Honey,[[.567,.494],[.577,.488]],5,a-.157,.314)
    f.pipe(Seal,at(a,.591,.463),at(a,.591,.482),.018,.012,7)
    f.part(Brass,bolt,at(a,.591,.482),V(.015,.004,.015),q(tau/4))
    if(i%2===0){
      const b=a+.052,c=a+.263
      f.beam(Carbon,at(b,.211,.499),at(c,.504,.45),.036,.047)
      f.beam(Brass,at(b,.211,.521),at(c,.502,.471),.009,.011)
      f.pipe(LeadingEdge,at(b-.046,.246,.49),at(c-.049,.492,.451),.016,.008,7)
    }
  }
  // Metallic iris around a high-radiance plasma focus.
  ring(Carbon,[[.251,.399],[.254,.48],[.236,.535],[.207,.552],[.14,.55]],48)
  ring(LeadingEdge,[[.25,.503],[.252,.519],[.236,.54],[.224,.546]],48)
  ring(Brass,[[.223,.545],[.209,.561],[.204,.574],[.198,.58],[.178,.568]],48)
  ring(Grille,[[.197,.579],[.174,.573],[.149,.574]],48)
  ring(Steel,[[.157,.569],[.151,.583],[.14,.592],[.132,.59],[.113,.548]],44)
  ring(Field,[[.142,.593],[.133,.593]],44)
  ring(Seal,[[.126,.574],[.112,.556],[.086,.553]],40)
  ring(Emitter,[[.113,.555],[.103,.566],[.067,.583],[.036,.588],[0,.589]],40)
  for(let i=0;i<8;i++){
    const a=i*tau/8
    turn(f,at,i%2?Shell:Steel,[[.164,.564],[.167,.591],[.185,.59],[.193,.572]],3,a-.083,.166)
    turn(f,at,i%2?Ice:White,[[.17,.593],[.18,.592]],3,a-.048,.096)
  }
  f.level('both')
}

// Aft verniers with an expansion bell, fuel lines and petal heat shields.
// The exhaust plane sits under the turbine, exactly at the rear capsule.
function vernier(f:Form,k:number){
  const at:Axis=(a,r,d)=>V(-d,-.257+r*Math.sin(a),k*(.421+r*Math.cos(a)))
  const ring=(m:number,p:Profile,n=28)=>turn(f,at,m,p,n)
  f.level('both')
  loft(f,Carbon,[[-1.557,-.257,.128,.137,k*.421],[-1.47,-.26,.164,.158,k*.438],
    [-1.292,-.291,.169,.157,k*.452],[-.87,-.351,.138,.165,k*.441],
    [-.631,-.385,.09,.113,k*.407],[-.526,-.407,.01,.02,k*.363]],12)
  f.level('far')
  ring(Steel,[[.141,1.487],[.149,1.707],[.109,1.714]],12)
  ring(Emitter,[[.117,1.706],[0,1.711]],12)
  f.level('near')
  ring(Steel,[[.145,1.454],[.165,1.482],[.164,1.518],[.122,1.564]])
  ring(Brass,[[.16,1.515],[.162,1.531],[.14,1.547]])
  ring(Seal,[[.135,1.528],[.121,1.579],[.132,1.654],[.149,1.706]])
  ring(LeadingEdge,[[.139,1.693],[.151,1.702],[.143,1.721],[.121,1.72]])
  ring(Petal,[[.126,1.719],[.118,1.701],[.086,1.601],[.071,1.586]])
  ring(Emitter,[[.088,1.613],[.069,1.607],[0,1.605]])
  ring(Ice,[[.122,1.635],[.135,1.644],[.132,1.653]])
  for(let j=0;j<12;j++){
    const a=tau*j/12
    turn(f,at,j%3?Shield:Trim,[[.127,1.56],[.151,1.583],[.145,1.617],[.131,1.632]],2,a+.015,.469)
    turn(f,at,Steel,[[.136,1.66],[.145,1.674],[.149,1.704]],2,a+.015,.469)
    if(j%2===0)f.pipe(Brass,at(a,.146,1.581),at(a,.156,1.698),.008,.006,5)
  }
  loft(f,Shield,[[-1.46,-.289,.055,.081,k*.513],[-1.409,-.298,.094,.099,k*.531],
    [-1.206,-.32,.116,.093,k*.555],[-.893,-.35,.113,.096,k*.534],
    [-.658,-.4,.064,.085,k*.496],[-.582,-.434,.011,.023,k*.494]],12)
  const p=(x:number,y:number,z:number)=>V(x,y,k*z)
  f.part(Carbon,rounded,p(-1.193,-.328,.627),V(.337,.165,.044),q(0,-.068*k,-.081))
  f.pipe(Trim,p(-1.414,-.248,.59),p(-1.065,-.261,.629),.007,.007,6)
  f.pipe(Steel,p(-1.394,-.406,.592),p(-1.061,-.421,.615),.008,.008,7)
  for(let j=0;j<6;j++){
    const x=-1.347+j*.047
    f.box(Seal,p(x,-.325,.648+.026*(j-3)*.1),V(.028,.127,.027),q(0,-.097*k,.387))
    f.box(j===0?Brass:Steel,p(x+.016,-.325,.656+.026*(j-3)*.1),V(.01,.113,.019),q(0,-.097*k,.387))
  }
  f.pipe(Brass,p(-1.411,-.398,.562),p(-.74,-.449,.536),.009,.013,7)
  f.pipe(Ice,p(-1.365,-.416,.545),p(-.81,-.456,.519),.005,.005,6)
  f.level('both')
}

// Flight recorder readout. Keep the trace in its own [0,1] chart so the
// second half can run on borrowed time without disturbing the first.
function recorder(f:Form,k:number){
  const axis=V(0,0,1)
  const p=(x:number,y:number,z=.572)=>V(.071+x,-.454+y,z*k)
  const rim=octagon((x,y)=>p(x,y),.465,.082,.023)
  f.level('both')
  f.box(Carbon,p(0,0,.497),V(1.013,.241,.174))
  f.quad(Finish.Pulse,p(-.469,-.085,.591),p(.469,-.085,.591),p(.469,.085,.591),p(-.469,.085,.591))
  f.level('near')
  const edge=(m:number,profile:Profile)=>trim(f,m,rim,profile.map(([r,z])=>[r,z*k]),axis)
  edge(Seal,[[-.008,.018],[-.005,.026],[.028,.034],[.043,.018],[.054,-.089]])
  edge(Trim,[[-.003,.025],[.003,.03],[.009,.03]])
  edge(Shield,[[.011,.029],[.025,.041],[.035,.038],[.048,.021],[.051,-.057]])
  for(const s of [-1,1]){
    for(const y of [-.049,0,.049]){
      f.part(y===0?Brass:Seal,bolt,p(.493*s,y,.617),V(.018,.014,.018),q(tau/4))
    }
    f.pipe(Trim,p(-.323,.112*s,.614),p(.323,.112*s,.614),.004,.004,5)
  }
  f.level('both')
}

function chassis(f:Form){
  // Rear pressure vessel, keel and undertray.
  loft(f,Carbon,[[-1.599,.047,.017,.075],[-1.56,.051,.209,.327],[-1.459,.06,.348,.369],
    [-1.266,.07,.487,.36],[-1.007,.065,.557,.349],[-.798,.103,.499,.319],
    [-.636,.114,.406,.305],[-.621,.111,.383,.298]],16,.8)
  loft(f,Shell,[[-1.579,-.309,.018,.065],[-1.385,-.361,.121,.348],[-1.085,-.411,.166,.403],
    [-.683,-.462,.159,.486],[-.435,-.471,.166,.528],[.286,-.47,.166,.52],
    [.819,-.46,.151,.478],[1.189,-.369,.134,.404],[1.438,-.317,.114,.309],
    [1.642,-.298,.072,.183],[1.697,-.288,.014,.013]],16)
  loft(f,Carbon,[[-1.43,-.411,.01,.02],[-1.1,-.536,.066,.268],[-.829,-.578,.114,.378],
    [-.373,-.602,.113,.401],[.385,-.578,.118,.405],[.942,-.516,.091,.349],
    [1.313,-.423,.061,.222],[1.563,-.349,.027,.03]],12)
  // The hood and visor overlap the top edge of the front windscreen.
  loft(f,Shell,[[-1.487,.218,.02,.12],[-1.294,.393,.118,.392],[-1.015,.534,.143,.449],
    [-.719,.617,.137,.479],[-.391,.642,.139,.49],[-.026,.641,.127,.482],
    [.454,.596,.101,.452],[.661,.553,.086,.419],[.867,.48,.071,.367],
    [.972,.427,.027,.325],[.994,.416,.008,.304]],16)
  loft(f,Carbon,[[-1.044,.536,.073,.363],[-.69,.532,.038,.488],
    [-.093,.539,.033,.469],[.628,.521,.031,.449],[.961,.417,.039,.343]],12)
  const fore=canopy(1),back=canopy(-1)
  f.quad(Window,back.e,fore.e,fore.h,back.h)
  f.pipe(Carbon,fore.h,back.h,.04,.04,10)
  f.pipe(Carbon,fore.e,back.e,.05,.05,10)
  f.level('near')
  // Dorsal instrument crown with a top-access hatch and static wicks.
  loft(f,Shield,[[-1.361,.32,.041,.116],[-1.171,.521,.082,.16],[-.817,.689,.098,.206],
    [-.478,.738,.078,.221],[-.069,.723,.079,.214],[.346,.669,.078,.181],
    [.716,.568,.05,.101],[.94,.453,.014,.064]],16)
  const lock:Axis=(a,r,h)=>V(-.372+r*Math.cos(a),h,-r*Math.sin(a))
  turn(f,lock,Carbon,[[.178,.736],[.19,.789],[.18,.817],[.161,.822]],36)
  turn(f,lock,Brass,[[.173,.817],[.169,.829],[.155,.829],[.143,.823]],36)
  turn(f,lock,Plate,[[.151,.815],[.142,.83],[.101,.841],[0,.844]],36)
  turn(f,lock,Steel,[[.117,.835],[.115,.845],[.083,.851],[.074,.842]],28)
  turn(f,lock,Seal,[[.067,.841],[.062,.849],[.052,.849],[.043,.841]],24)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    f.part(i%3?Seal:Brass,bolt,lock(a,.133,.837),V(.021,.012,.021))
    if(i%3===0)turn(f,lock,Steel,[[.147,.818],[.159,.84],[.179,.836],[.193,.799]],4,a-.133,.266)
  }
  f.box(Seal,V(-.37,.85,0),V(.132,.018,.038))
  f.box(Trim,V(-.37,.857,0),V(.117,.01,.012))
  for(const s of [-1,1]){
    f.pipe(Trim,V(-.179,.786,.107*s),V(.393,.713,.082*s),.008,.008,7)
    f.pipe(Carbon,V(-.117,.79,.132*s),V(.39,.715,.101*s),.022,.021,9)
    for(let i=0;i<7;i++){
      const x=-.043+i*.06
      f.box(Seal,V(x,.794-.145*x,.046*s),V(.031,.023,.065),q(s*.066,.22*s,-.152))
      f.box(i===0?Trim:Steel,V(x+.011,.809-.145*x,.046*s),V(.012,.011,.063),q(s*.066,.22*s,-.152))
    }
  }
  // A sealed rear hardpoint between the verniers.
  const dock:Axis=(a,r,z)=>V(-z,.038+r*Math.sin(a),r*Math.cos(a))
  turn(f,dock,Carbon,[[.309,1.384],[.308,1.517],[.294,1.56],[.268,1.591]],32)
  turn(f,dock,Shield,[[.27,1.585],[.268,1.612],[.246,1.639],[.204,1.645]],32)
  turn(f,dock,Brass,[[.235,1.637],[.228,1.651],[.214,1.652]],32)
  turn(f,dock,Seal,[[.207,1.644],[.201,1.607],[0,1.609]],32)
  turn(f,dock,Steel,[[.172,1.605],[.159,1.62],[.153,1.62],[.149,1.616]],32)
  turn(f,dock,Grille,[[.143,1.614],[.116,1.619],[.052,1.616]],32)
  turn(f,dock,Carbon,[[.078,1.599],[.069,1.642],[.059,1.648],[0,1.65]],24)
  turn(f,dock,Trim,[[.062,1.644],[.06,1.654],[.046,1.654],[.039,1.64]],24)
  f.box(Trim,V(-1.642,.038,0),V(.025,.021,.278))
  for(const k of [-1,1]){
    f.pipe(Carbon,V(-1.621,.038,.143*k),V(-1.673,.038,.143*k),.031,.024,9)
    f.pipe(Brass,V(-1.673,.038,.143*k),V(-1.676,.038,.143*k),.025,.001,9)
    for(let j=0;j<7;j++){
      const y=-.171+.073*j,r=Math.sqrt(.319*.319-y*y)
      f.beam(Steel,V(-1.474,.038+y,r*k),V(-1.575,.042+y*.916,r*.893*k),.023,.017)
    }
  }
  for(let i=0;i<8;i++){
    const a=tau*i/8
    turn(f,dock,i%2?Steel:Brass,[[.215,1.634],[.216,1.658],[.245,1.646],[.25,1.625]],3,a+.18,.153)
    f.box(i%2?Honey:Ice,dock(a,.183,1.627),V(.018,.024,.018),q(-a))
  }
  // Forward shield, nose lamps and a centreline optical reference.
  f.pipe(Trim,V(.943,.435,-.34),V(.943,.435,.34),.012,.012,9)
  f.pipe(Ice,V(.956,.417,-.186),V(.956,.417,.186),.006,.006,7)
  loft(f,Shield,[[1.169,-.231,.009,.223],[1.311,-.259,.044,.34],[1.446,-.251,.052,.299],
    [1.612,-.264,.032,.186],[1.689,-.289,.007,.045]],12)
  f.part(Seal,rounded,V(1.582,-.293,0),V(.212,.098,.344))
  f.part(Carbon,rounded,V(1.522,-.262,0),V(.276,.076,.211),q(0,0,-.16))
  for(let i=0;i<5;i++){
    const x=1.428+.031*i,y=-.193-.0045*i
    f.box(Seal,V(x,y,0),V(.021,.019,.151-.009*i),q(0,0,-.138))
    f.box(i===0?Trim:Steel,V(x+.006,y+.007,0),V(.008,.009,.148-.009*i),q(0,0,-.138))
  }
  const radar:Axis=(a,r,d)=>V(d,-.298+r*Math.sin(a),r*Math.cos(a))
  turn(f,radar,Steel,[[.069,1.642],[.061,1.687],[.049,1.707],[.037,1.697]],24)
  turn(f,radar,Trim,[[.046,1.706],[.041,1.71],[.034,1.698]],24)
  turn(f,radar,Window,[[.039,1.696],[.023,1.708],[0,1.711]],24)
  turn(f,radar,Ice,[[.009,1.71],[0,1.715]],16)
  f.level('both')
  f.pipe(Steel,V(-.697,.687,0),V(-.879,1.008,0),.042,.013,9)
  f.part(Honey,shapes.gem,V(-.879,1.008,0),V(.064,.068,.064))
  f.level('near')
  f.pipe(Carbon,V(-.709,.689,0),V(-.787,.838,0),.089,.039,12)
  f.pipe(Brass,V(-.76,.805,0),V(-.776,.829,0),.056,.047,10)
  f.pipe(Seal,V(-.853,.961,0),V(-.871,1,0),.029,.033,10)
  f.level('both')
}

function fairings(f:Form,k:number){
  const p=(x:number,y:number,z:number)=>V(x,y,k*z)
  const rail=(m:number,r:number,points:number[][])=>{
    for(let j=1;j<points.length;j++){
      const [x,y,z]=points[j-1],[ax,ay,az]=points[j]
      f.pipe(m,p(x,y,z),p(ax,ay,az),r,r,7)
    }
  }
  f.level('both')
  // Recessed highlights follow the taper of the prow, curling back under
  // the cabin toward the cabin recorder.
  rail(Brass,.013,[[.58,-.367,.519],[.89,-.354,.487],[1.258,-.313,.402],[1.479,-.281,.303]])
  f.box(White,p(1.534,-.262,.248),V(.154,.032,.04),q(0,.536*k,-.04))
  f.level('near')
  rail(Honey,.006,[[.647,-.391,.529],[.891,-.378,.49],[1.269,-.332,.403],[1.455,-.305,.317]])
  rail(Steel,.013,[[.567,-.527,.45],[.969,-.456,.435],[1.321,-.394,.351],[1.576,-.303,.221]])
  rail(Trim,.009,[[1.27,-.24,.347],[1.489,-.206,.248],[1.638,-.246,.157]])
  rail(Carbon,.013,[[1.257,-.249,.144],[1.316,-.215,.14],[1.462,-.202,.123],[1.61,-.233,.074],[1.63,-.267,.062]])
  rail(Steel,.006,[[1.27,-.229,.145],[1.314,-.205,.14],[1.459,-.192,.124],[1.61,-.223,.074],[1.634,-.259,.063]])
  // Pressure fittings behind the scanner, with a small landing light
  // above the leading edge of each folding runner.
  f.part(Shield,rounded,p(.936,-.531,.133),V(.493,.083,.206),q(0,-.078*k,.223))
  f.part(Carbon,rounded,p(.952,-.567,.142),V(.304,.056,.139),q(0,-.089*k,.223))
  f.box(Trim,p(.938,-.599,.143),V(.203,.013,.034),q(0,-.089*k,.223))
  f.box(Honey,p(1.082,-.567,.144),V(.046,.015,.091),q(0,-.089*k,.223))
  // Optical nacelles mirrored either side of the beaked prow.
  f.part(Carbon,rounded,p(1.485,-.275,.248),V(.284,.103,.095),q(0,.534*k,-.052))
  f.box(White,p(1.498,-.255,.299),V(.193,.029,.025),q(0,.53*k,-.032))
  f.box(Ice,p(1.486,-.292,.295),V(.106,.009,.013),q(0,.53*k,-.032))
  for(let j=0;j<7;j++){
    const x=.694+j*.062
    f.box(Seal,p(x,-.461+.0096*j,.496-.0118*j),V(.04,.111,.039),q(0,.18*k,-.423))
    f.box(j===0?Brass:Steel,p(x+.013,-.462+.0096*j,.513-.0118*j),V(.014,.099,.019),q(0,.18*k,-.423))
  }
  // Sliding keel runners and a heat exchanger on the belly.
  loft(f,Shield,[[-1.07,-.466,.042,.031,k*.293],[-.912,-.614,.064,.072,k*.346],
    [-.71,-.664,.054,.076,k*.351],[.401,-.64,.068,.071,k*.374],
    [.799,-.577,.05,.064,k*.344],[1.117,-.466,.019,.021,k*.259]],12)
  rail(Trim,.008,[[-.832,-.679,.387],[-.66,-.689,.412],[.372,-.67,.427],[.736,-.593,.403]])
  rail(Seal,.017,[[-.721,-.709,.352],[.374,-.691,.377],[.82,-.616,.332]])
  f.part(Seal,rounded,p(-.175,-.692,.169),V(.955,.074,.213),q(0,0,.021))
  rail(LeadingEdge,.014,[[-.691,-.695,.297],[-.573,-.724,.297],[.312,-.697,.297],[.399,-.632,.289]])
  rail(Brass,.006,[[-.694,-.702,.047],[-.564,-.749,.045],[.303,-.717,.046],[.401,-.672,.039]])
  for(let i=0;i<13;i++){
    const x=-.58+i*.067
    f.box(i%4===0?Trim:Steel,p(x,-.731+.021*x,.168),V(.031,.021,.185),q(0,-.168*k,.086))
  }
  f.part(Shield,rounded,p(.536,-.62,.141),V(.39,.096,.216),q(0,0,.188))
  f.box(Trim,p(.558,-.663,.141),V(.211,.011,.012),q(0,0,.178))
  f.box(Seal,p(.436,-.671,.141),V(.071,.03,.136),q(0,0,.178))
  f.box(Ice,p(.437,-.685,.141),V(.029,.009,.1),q(0,0,.178))
  // Swept heat sinks on the hood, with a service plate on the brow.
  loft(f,Carbon,[[-1.097,.531,.038,.021,k*.364],[-.749,.635,.092,.086,k*.417],
    [-.404,.635,.089,.104,k*.419],[.252,.607,.066,.092,k*.397],
    [.683,.548,.06,.048,k*.41],[.957,.431,.017,.017,k*.347]],12)
  rail(Brass,.01,[[-1.192,.522,.39],[-.758,.668,.489],[-.416,.668,.517],[.261,.626,.485],[.664,.563,.458],[.94,.446,.354]])
  rail(Steel,.013,[[-.797,.707,.438],[-.397,.719,.46],[.117,.681,.452],[.547,.621,.406],[.815,.517,.37]])
  rail(Trim,.009,[[-1.213,.503,.212],[-.827,.721,.25],[-.394,.756,.283],[.268,.701,.251],[.657,.595,.198],[.892,.479,.138]])
  for(let i=0;i<6;i++){
    const x=-.992+i*.061,y=.645+.033*i-.0022*i*i
    f.box(Seal,p(x,y,.293),V(.032,.026,.148),q(.168*k,0,.273))
    f.box(i===5?Brass:Steel,p(x+.012,y+.013,.293),V(.01,.011,.132),q(.168*k,0,.273))
  }
  const plate=(x:number,y:number,d:number)=>p(x,.606-.045*x+y,.523-.053*x+d)
  loft(f,Carbon,[[-.527,.623,.017,.018,k*.501],[-.376,.623,.053,.037,k*.505],
    [.343,.594,.054,.041,k*.464],[.603,.564,.017,.026,k*.429]],12)
  f.quad(Nameplate,plate(k*-.269,-.041,.009),plate(k*.269,-.041,.009),plate(k*.269,.041,.009),plate(k*-.269,.041,.009))
  for(const s of [-1,1]){
    f.part(Trim,bolt,plate(.298*s,0,.006),V(.017,.009,.017),q(tau/4))
    f.pipe(Steel,plate(-.344,.046*s,.003),plate(.344,.046*s,.003),.004,.004,6)
    f.pipe(Carbon,plate(.282*s,-.019,.004),plate(.282*s,.019,.004),.005,.005,5)
  }
  f.level('both')
}

export function airframe(f:Form,glass:Form){
  chassis(f)
  for(const k of [-1,1]){
    ports(f,glass,k)
    drive(f,k)
    vernier(f,k)
    recorder(f,k)
    fairings(f,k)
  }
  cabin(f)
}
