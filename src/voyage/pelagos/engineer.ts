import {V,rng,tau} from '../../math'
import {q} from '../../forge'
import {CabinMesh,Joint as J,Surface as S,ink} from './cabin-mesh'

const cheek=ink(0xb27355,S.Skin),chin=ink(0x9e6046,S.Skin),lip=ink(0x904537,S.Skin)
const shadow=0x532623,hair=ink(0x291921,S.Hair),eyelash=0x211520
const cap=ink(0x334552,S.Fabric),seal=ink(0x151b23,S.Leather),seam=ink(0x6a7780,S.Fabric)
const orange=ink(0xd58f37,S.Fabric),indigo=ink(0x263642,S.Fabric),tape=ink(0xbcbca8,S.Fabric)
const leather=ink(0x9c5c36,S.Leather),suede=ink(0xd1a463,S.Leather),dark=ink(0x512f27,S.Leather)
const nickel=ink(0xa6adb1,S.Alloy),brass=ink(0xb37337,S.Alloy),black=ink(0x1b232b,S.Alloy)
const light=ink(0xa4e8f1,S.Light)
const half=Math.PI/2
const gauss=(x:number,y:number)=>Math.exp(-x*x-y*y)

type Landmark=[number,number,number,number]
const faceRows:Landmark[]=[
  [-.118,.009,.02,.053],[-.114,.021,.032,.05],[-.107,.036,.051,.035],
  [-.098,.046,.064,.024],[-.086,.056,.073,.014],[-.078,.061,.078,.009],
  [-.071,.065,.083,.006],[-.064,.069,.087,.002],[-.055,.071,.089,0],
  [-.049,.073,.089,0],[-.046,.074,.089,0],[-.043,.075,.089,0],
  [-.04,.076,.089,0],[-.037,.077,.089,0],[-.034,.078,.089,0],
  [-.03,.079,.089,0],[-.024,.08,.089,0],[-.017,.081,.089,0],
  [-.009,.082,.09,0],[-.003,.082,.09,0],[.003,.082,.09,0],
  [.008,.082,.09,0],[.014,.082,.09,0],[.02,.082,.091,0],
  [.028,.082,.092,0],[.041,.083,.092,0],[.064,.082,.091,0],
  [.083,.078,.088,0],[.104,.066,.076,0],[.122,.042,.057,0],[.13,.014,.023,0]
]
// Positive depth is toward the visitor. Build the soft tissue on top of
// a skull section, then attach lashes, freckles and lips to the same field.
function relief(x:number,y:number){
  x=Math.abs(x)
  return .0081*gauss((x-.046)/.022,(y+.024)/.022)
    +.0038*gauss((x-.031)/.024,(y-.02)/.01)
    -.0082*gauss((x-.031)/.017,(y-.003)/.012)
    +.0112*gauss(x/.0094,(y+.012)/.034)
    +.0187*gauss(x/.0103,(y+.033)/.009)
    +.0102*gauss((x-.0125)/.0061,(y+.039)/.0061)
    +.0042*gauss(x/.004,(y+.044)/.005)
    +.0038*gauss(x/.022,(y+.063)/.011)
    -.0018*gauss(x/.003,(y+.054)/.005)
    -.0031*gauss((x-.025)/.005,(y+.058)/.007)
    -.0023*gauss(x/.018,(y+.077)/.005)
}
function skin(x:number,y:number){
  let j=1
  while(j+1<faceRows.length&&faceRows[j][0]<y)j++
  const [ya,wa,ra,za]=faceRows[j-1],[yb,wb,rb,zb]=faceRows[j]
  const t=(y-ya)/(yb-ya)
  const w=wa+(wb-wa)*t
  return za+(zb-za)*t+(ra+(rb-ra)*t)*Math.sqrt(Math.max(0,1-(x/w)**2))+relief(x,y)
}
function eyes(b:CabinMesh,k:number){
  // Sclera and lid margins share the same almond-shaped curves. The iris
  // moves inside this aperture, which closes around the canthi on a blink.
  const point=(f:number,h:number)=>{
    const u=f*2-1,local=u*k,d=1-u*u
    const x=k*.031+u*.0165
    const y=.002+local*.00103+d*(.0009+h*.0053)
    return V(x,y,skin(x,y)+.00074+d*(.00394-.0017*h*h))
  }
  b.joint=J.Eyes
  b.patch(ink(0xcab4a7,S.Eye),14,4,(f,h)=>point(f,h*2-1))
  const rim=(h:number)=>Array.from({length:11},(_,i)=>point(i*.1,h))
  b.tube(eyelash,rim(1),Array.from({length:11},(_,i)=>.00038+.00089*Math.sin(i*Math.PI*.1)),5)
  b.tube(chin,rim(-1),.0008,4)
  b.joint=J.Lids
  const edge=rim(1).map(p=>{
    p.y+=.0026;p.z=skin(p.x,p.y)+.00088;return p
  })
  b.tube(chin,edge,.00077,4)
  b.joint=J.Brows
  const brow=(u:number)=>{
    const x=k*(.012+u*.049),y=.0219+.0048*Math.sin(u*2.94)-.0048*u+.00079*k
    return V(x,y,skin(x,y)+.00059)
  }
  b.tube(hair,Array.from({length:10},(_,j)=>brow(j/9)),
    [.0011,.0022,.00281,.00295,.00278,.00249,.00186,.0014,.0008,.00019],5)
}
function smile(b:CabinMesh){
  b.joint=J.Mouth
  const loc=(t:number)=>{
    const u=t*2-1
    return {x:u*.0255,lift:.00076*u+.00732*u*u,taper:1-u*u}
  }
  const edge=(f:number,h:number,z:number)=>{
    const {x,lift,taper}=loc(f),y=lift+h*taper
    return V(x,y,skin(x,y-.064)+z*taper+.00086)
  }
  b.patch(lip,18,3,(u,v)=>{
    const h=.0029+.00132*gauss((Math.abs(u-.5)-.114)/.063,0)
    return edge(u,v*h,.003-.0029*v*v)
  })
  b.patch(ink(0xab6953,S.Skin),18,4,(u,v)=>edge(u,(v-1)*.0059,.003*4*v*(1-v)+.0021*v))
  b.patch(shadow,18,1,(u,v)=>edge(u,(v-.43)*.00174,.00367))
}
function face(b:CabinMesh){
  b.joint=J.Head
  b.profile(cheek,faceRows,54,(p,t,j)=>{
    // Keep the silhouette economical and concentrate the samples over
    // the bridge, tip and alae of the nose.
    const [y,w,r,z]=faceRows[j],a=t-.563*Math.sin(t),c=Math.cos(a)
    p.x=w*Math.sin(a)
    p.z=z+r*c+(c>0?relief(p.x,y):.019*c)
  })
  b.ball(chin,V(0,-.134,-.013),.055,.105,.056)
  b.profile(hair,[[.018,.081,.096,-.007],[.085,.092,.107,-.01],[.135,.056,.064,0],[.139,.018]],22,
    (p,a,j)=>{if(j===0)p.y+=Math.cos(a)*.078-.022})
  b.ball(hair,V(.011,.027,-.12),.069,.063,.051,10,7)
  const random=rng(221)
  for(const k of [-1,1]){
    b.joint=J.Head
    b.ball(cheek,V(k*.082,-.015,-.005),.017,.034,.019,8,5)
    const x=k*.0086,y=-.0427
    b.ball(shadow,V(x,y,skin(x,y)-.0008),.0037,.00115,.00214,7,4,q(-.27,k*.07,k*.18))
    b.level=2
    for(let i=0;i<14;i++){
      const x=k*random(.019,.055),y=random(-.028,-.013),r=random(.00049,.00084)
      b.ball(0x814332,V(x,y,skin(x,y)+.00016),r,r*.89,r*.41,4,3)
    }
    b.level=0
    eyes(b,k)
  }
  smile(b)
}

function headphones(b:CabinMesh){
  b.joint=J.Head
  b.profile(cap,[[.069,.099,.117,-.008],[.086,.101,.118,-.008],[.119,.083,.091,-.014],
    [.148,.043,.058,-.016],[.153,.001,.002]],18,(p,a)=>{p.y+=.013*Math.cos(a)})
  const hem=Array.from({length:25},(_,j)=>{
    const a=j*tau/24
    return V(.097*Math.sin(a),.077+.013*Math.cos(a),.116*Math.cos(a)-.008)
  })
  b.tube(indigo,hem,.009,6)
  b.tube(orange,hem.map(p=>V(p.x,p.y-.006,p.z)),.0034,5)
  // Knitted cuff beneath the headband. Sweep the fringe across the brow
  // in unequal locks so a sideways glance still breaks the silhouette.
  b.tube(cap,hem.map(p=>V(p.x,p.y+.009,p.z+.001)),.008,5)
  b.box(seal,V(0,.157,-.02),.054,.012,.026)
  const random=rng(1241)
  for(let i=0;i<11;i++){
    const x=-.077+i*.0139
    const y=.068+.012*Math.sin(i*1.63)-.009*random()
    const s=(a:number,h:number,z:number)=>V(a,h,z-5.82*a*a)
    const points=[s(x+.023,.083,.089),s(x+.018,.079,.094),
      s(x+.008,(.085+y)*.5,.1003),s(x,y,.0981),s(x-.005,y-.0047,.093)]
    b.tube(hair,points,[.014,.014,.011,.008,.001],6)
    b.level=2
    b.tube(ink(0x503429,S.Hair),points.slice(1).map((v,j)=>
      v.clone().add(V(.004,0,[.012,.0098,.0075,.0016][j]))),[.0011,.0014,.0012,.0004],4)
    b.level=0
  }
  for(const s of [-1,1]){
    const side=(r:number)=>V(s*r,-.003,-.014)
    b.cylinder(seal,side(.079),side(.103),.052,14)
    b.cylinder(nickel,side(.103),side(.109),.048,14)
    b.cylinder(black,side(.109),side(.125),.043,12)
    b.cylinder(brass,side(.125),side(.13),.031)
    b.box(orange,V(s*.114,.006,-.014),.012,.029,.094,q(.21))
    b.tube(black,[side(.122),V(s*.123,.031,-.023),V(s*.109,.09,-.023),V(s*.088,.123,-.025),V(s*.047,.152,-.022),V(0,.161,-.022)],.009,7)
    b.level=2
    b.bar(nickel,V(s*.123,.012,.015),V(s*.103,.094,.014),.006,.008)
    b.box(black,V(s*.111,.026,.031),.027,.017,.013,q(0,0,s*.16))
    b.box(brass,V(s*.113,.026,.039),.015,.009,.004)
    b.cylinder(seal,V(s*.129,-.003,-.014),V(s*.133,-.003,-.014),.023,12)
    b.box(light,V(s*.108,-.013,.032),.012,.003,.009)
    for(let i=0;i<5;i++){
      b.box(seam,V(s*.134,.01-i*.0062,-.016),.003,.003,.036)
      b.tube(hair,[V(s*.072,.078,.034-i*.008),V(s*.081,.042,.044-i*.005),
        V(s*.084,.012,.042-i*.004),V(s*.078,-.013,.046-i*.005)],[.006,.006,.004,.0008],4)
    }
    b.level=0
  }
  b.level=1
  b.box(orange,V(.041,.106,.092),.031,.017,.006,q(-.34,.442,.079))
  b.box(seal,V(.042,.105,.095),.011,.014,.005,q(-.34,.442,.079))
  b.level=0
  b.tube(nickel,[V(.12,-.009,.003),V(.111,-.042,.024),V(.097,-.057,.073),V(.059,-.071,.113)],.0034)
  b.ball(seal,V(.055,-.071,.115),.017,.009,.009,10,5,q(0,.41))
  b.box(light,V(.045,-.07,.123),.003,.003,.002)
}

function jacket(b:CabinMesh){
  b.joint=J.Body
  b.profile(orange,[
    [-.16,.152,.128],[.082,.164,.13],[.16,.166,.121],[.187,.162,.119],
    [.202,.179,.129],[.226,.176,.129],[.251,.169,.128],[.28,.176,.138],
    [.309,.172,.133],[.357,.166,.129],[.39,.177,.139],[.421,.192,.147],
    [.461,.202,.151],[.49,.198,.144],[.526,.2,.137],[.559,.205,.131],
    [.582,.21,.115],[.606,.207,.101],[.625,.181,.097],[.648,.11,.084],[.644,.058,.052]
  ],24,(p,a,j)=>{
    const r=.0061*Math.sin(a*6+j*.82)+.0034*Math.cos(a*9+j*1.92)
    p.z+=.013*Math.sin(j*.145)+r*Math.cos(a)
    p.x+=r*Math.sin(a)
    p.y+=.012*Math.cos(a*3+j*.84)*Math.sin(a)
  })
  b.profile(indigo,[[.591,.128,.109],[.623,.122,.106],[.65,.115,.098],[.67,.109,.096],[.661,.056,.047]],18)
  b.profile(seal,[[.608,.132,.116],[.615,.137,.121],[.636,.135,.12],[.644,.121,.111]],18)
  b.profile(nickel,[[.619,.139,.123],[.629,.138,.123]],18)
  b.tube(black,[V(0,.086,.145),V(0,.321,.162),V(0,.454,.172),V(0,.536,.154),V(0,.623,.114)],.013)
  for(const k of [-1,1]){
    b.ball(orange,V(.192*k,.555,.005),.09,.091,.092)
    // Harness webbing folds back through the buckle and runs across the
    // shoulder behind the collar ring.
    b.bar(indigo,V(k*.123,.19,.117),V(k*.135,.382,.153),.053,.026)
    b.bar(seal,V(k*.135,.377,.15),V(k*.143,.54,.135),.058,.017)
    b.bar(indigo,V(k*.14,.527,.136),V(k*.127,.623,.084),.058,.021)
    b.bar(indigo,V(k*.126,.621,.085),V(k*.166,.632,-.038),.054,.026)
    b.bar(indigo,V(k*.164,.63,-.039),V(k*.141,.444,-.123),.051,.021)
    b.box(nickel,V(.136*k,.462,.158),.059,.044,.024,q(-.04,k*.28,-.063*k))
    b.box(seal,V(.136*k,.462,.166),.049,.034,.019,q(-.04,k*.28,-.063*k))
    b.box(brass,V(.135*k,.46,.172),.043,.007,.009,q(-.04,k*.28,-.063*k))
    b.box(tape,V(.135*k,.418,.158),.051,.011,.009,q(-.04,k*.19,-.064*k))
    b.box(dark,V(.131*k,.332,.159),.056,.114,.036,q(.154,k*.074,-.04*k))
    b.box(seal,V(.131*k,.369,.174),.061,.053,.031,q(.153,k*.13,-.051*k))
    b.level=1
    b.box(brass,V(.131*k,.364,.193),.014,.011,.007)
    b.box(0x483129,V(k*.141,.53,.152),.037,.029,.014)
    b.box(orange,V(k*.141,.532,.162),.025,.007,.009)
    b.tube(seam,[V(.016*k,.207,.149),V(k*.016,.352,.157),V(.016*k,.449,.174),V(.016*k,.568,.132)],.0028,4)
    b.level=2
    for(const j of [-1,1]){
      b.bar(seam,V(k*.136+j*.021,.386,.165),V(k*.141+j*.021,.54,.146),.0023)
      b.bar(seam,V(k*.14+j*.021,.538,.147),V(k*.126+j*.021,.63,.089),.0023)
    }
    for(let i=0;i<5;i++){
      b.bar(indigo,V(.017*k,.239+i*.016,.158),V(.091*k,.234+i*.016,.13),.006,.003)
    }
    b.level=0
  }
  b.level=1
  for(let i=0;i<16;i++){
    const y=.311+i*.014,depth=y>.45?.183-.191*(y-.45):.17+.091*(y-.31)
    b.box(gunzip,V((i%2-.5)*.004,y,depth),.012,.006,.003)
  }
  b.box(seal,V(0,.501,.169),.027,.046,.013,q(.1,0,-.13))
  b.box(nickel,V(0,.518,.179),.018,.008,.007)
  b.cylinder(black,V(.064,.498,.142),V(.065,.498,.167),.041)
  b.hoop(brass,V(.065,.498,.17),.033,.0038)
  for(let i=0;i<3;i++){
    const a=tau*i/3-.2
    b.bar(tape,V(.065,.498,.174),V(.065+.033*Math.cos(a),.498+.033*Math.sin(a),.174),.0046)
  }
  b.box(ink(0xffb451,S.Light),V(.063,.498,.174),.012,.012,.004)
  b.tube(seal,[V(.149,.568,.064),V(.171,.522,.143),V(.159,.46,.171),V(.135,.441,.165)],.009,7)
  b.box(indigo,V(-.064,.494,.157),.076,.034,.01,q(.046,-.182,.069))
  for(let j=0;j<3;j++){
    b.box(tape,V(-.086+j*.009,.493,.163),.004,.019,.008,q(.046,-.182,-.175))
  }
  b.box(ochre,V(-.046,.496,.168),.027,.014,.006)
  b.level=2
  b.box(orange,V(-.063,.415,.154),.077,.078,.023,q(.049,-.262,.097))
  b.box(ink(0xb86d23,S.Fabric),V(-.063,.439,.166),.082,.034,.017,q(.049,-.262,.097))
  b.box(brass,V(-.061,.434,.177),.013,.011,.007)
  b.tube(black,[V(-.152,.338,.157),V(-.181,.409,.151),V(-.172,.576,.117),V(-.171,.59,.058)],.005,5)
  b.level=0
}
const gunzip=ink(0x797974,S.Alloy),ochre=ink(0xe19737,S.Fabric)

export const upper=.322,lower=.29

function sleeves(b:CabinMesh){
  for(const right of [false,true]){
    b.joint=right?J.UpperR:J.UpperL
    b.profile(orange,[
      [-.073,.048],[-.044,.078],[.013,.091],[.047,.093],[.053,.085],[.079,.091],[.096,.086],[.13,.078],
      [.19,.068],[.236,.074],[.256,.07],[.276,.076],[.31,.061],[.349,.042]
    ],12,(p,a,j)=>{p.x+=.005*Math.cos(3*a+j*.85);p.y+=.0083*Math.sin(2*a+j*1.57)})
    b.cylinder(indigo,V(0,.106),V(0,.197),.085,14)
    b.level=1
    b.hoop(dark,V(0,.078),.089,.0038,12,4,q(half))
    b.hoop(seam,V(0,.11),.085,.0036,12,4,q(half))
    b.level=0
    b.cylinder(tape,V(0,.126),V(0,.145),.086,14)
    b.ball(seal,V(0,upper),.06,.06,.06)
    b.joint=right?J.LowerR:J.LowerL
    b.profile(indigo,[[-.025,.052],[.017,.063],[.061,.068],[.093,.069],
      [.139,.06],[.177,.061],[.216,.054],[.25,.047]],12)
    b.cylinder(orange,V(0,.079),V(0,.144),.068,12)
    b.cylinder(tape,V(0,.157),V(0,.17),.068)
    b.cylinder(black,V(0,.215),V(0,.256),.059)
    b.cylinder(leather,V(0,.239),V(0,lower),.048)
    b.ball(leather,V(0,lower),.039,.034,.039)
    b.cylinder(indigo,V(0,.259),V(0,.275),.052,12)
    b.level=1
    for(const y of [.218,.239,.257])b.hoop(y===.239?brass:nickel,V(0,y),.057,.005,12,4,q(half))
    b.level=0
  }
}

// Palm faces out through the pressure glass. The fingers pivot separately
// at their actual knuckles as the glove opens and falls back to the bench.
export const fingertips=[.083,.092,.088,.068]
export const knuckle=(i:number)=>V((i-1.5)*.024,.106-Math.abs(i-1)*.004,0)
function wavingHand(b:CabinMesh){
  b.joint=J.Palm
  b.profile(leather,[
    [-.03,.024,.018,-.006],[-.018,.035,.027,-.006],[.009,.047,.032,-.005],
    [.03,.048,.037,-.008],[.072,.056,.031,-.006],[.097,.054,.024,-.006],[.114,.048,.01,-.004]
  ],12)
  b.ball(suede,V(-.002,.07,.013),.048,.051,.018)
  b.level=1
  b.tube(dark,[V(-.043,.051,.019),V(-.013,.044,.028),V(.022,.045,.027),V(.045,.061,.018)],.004,5)
  b.tube(leather,[V(-.035,.089,.022),V(-.012,.084,.029),V(.032,.082,.024)],.003,5)
  b.level=0
  b.ball(suede,V(-.026,.043,.015),.027,.042,.021)
  for(const i of [0,1,2,3]){
    b.joint=J.Index+i
    const l=fingertips[i]
    b.tube(suede,[V(0,-.008),V(0,l*.38,.002),V(0,l*.69,.008),V(0,l*.88,.013),V(0,l,.017)],
      [.014,.013,.012,.011,.008],7,true)
    b.ball(dark,V(0,l*.91,.016),.011,.014,.011,7,4,q(.27))
    b.level=1
    b.cylinder(leather,V(0,l*.41,.005),V(0,l*.47,.006),.0138,7)
    b.level=0
  }
  b.joint=J.Thumb
  b.tube(suede,[V(),V(-.016,.034,.002),V(-.023,.055,.007),V(-.025,.072,.014)],
    [.022,.018,.016,.01],7,true)
  b.ball(dark,V(-.025,.072,.014),.014,.014,.014,7,4)
}

export const lampFace=V(0,.136,.188)
function lantern(b:CabinMesh){
  b.joint=J.Lamp
  b.ball(leather,V(.018,.021,.032),.047,.057,.063,10,6,q(.22))
  b.cylinder(black,V(0,-.052,.073),V(0,.097,.073),.024,10)
  b.cylinder(brass,V(0,-.063,.073),V(0,-.05,.073),.027)
  // Braided safety lanyard, fastened back to the wrist.
  b.tube(dark,[V(0,-.061,.08),V(-.009,-.156,.09),V(-.041,-.16,.058),
    V(-.06,-.116,.021),V(-.025,-.015,0)],.006)
  for(let i=0;i<4;i++){
    b.joint=i===3?J.Trigger:J.Lamp
    const y=-.017+i*.023
    b.tube(suede,[V(.035,y,.035),V(.036,y,.079),V(.023,y,.101),
      V(-.008,y,.103),V(-.026,y,.081)],[.018,.016,.015,.013,.011],6,true)
  }
  b.joint=J.Lamp
  b.tube(leather,[V(-.026,.018,.041),V(-.031,.049,.045),V(-.026,.073,.063)],.016,7,true)
  const brassBand=ink(0xbf7034,S.Alloy),body=ink(0xffb72f,S.Alloy)
  const p=(z:number)=>V(0,.136,z)
  b.cylinder(black,p(-.063),p(.16),.061,16)
  b.cylinder(body,p(-.038),p(.099),.066,16)
  b.cylinder(black,p(.096),p(.15),.078,16)
  b.cylinder(brassBand,p(.145),p(.173),.083,16)
  b.cylinder(seal,p(.173),p(.181),.078,16)
  b.cylinder(nickel,p(.18),p(.184),.071,16)
  b.cylinder(ink(0xffc477,S.Bulb),p(.184),lampFace,.064,16)
  b.level=1
  for(let j=0;j<10;j++){
    const x=.071*Math.cos(j*tau/10),y=.071*Math.sin(j*tau/10)
    b.bar(black,V(x,.136+y,.061),V(x,.136+y,.154),.011)
  }
  b.hoop(nickel,p(.191),.049,.0038,16,5)
  for(let k=-1;k<=1;k+=2)b.box(black,V(k*.034,.136,.193),.004,.118,.007)
  b.level=0
}

// Beyond six metres the entire face is only a handful of pixels. This
// silhouette shares the full skeleton and lens, so the timing, eye line,
// hand movement and lamp travel never change across the detail boundary.
function silhouette(b:CabinMesh){
  b.joint=J.Body
  b.profile(orange,[[-.03,.157,.12],[.272,.17,.132],[.461,.2,.161],[.592,.212,.117],[.65,.103,.093]],10)
  b.cylinder(indigo,V(0,.61),V(0,.666),.118,8)
  b.bar(black,V(0,.179,.159),V(0,.577,.159),.019)
  b.box(brass,V(.063,.491,.168),.062,.062,.011)
  b.joint=J.Head
  b.ball(cheek,V(0,.004,.006),.086,.122,.095,10,7)
  b.cylinder(chin,V(0,-.204),V(0,-.049),.054,8)
  b.ball(cap,V(0,.088,-.011),.104,.069,.115,8,5)
  b.joint=J.Mouth
  b.bar(lip,V(-.023,.003,.092),V(.023,.003,.092),.005)
  for(const k of [-1,1]){
    b.joint=J.Head
    b.ball(seal,V(.104*k,0,0),.019,.051,.042,6,4)
    b.joint=J.Eyes
    b.bar(hair,V(k*.017,.006,.096),V(k*.042,.006,.091),.007)
    b.joint=J.Body
    b.bar(indigo,V(.123*k,.201,.136),V(.136*k,.597,.127),.055,.03)
    b.joint=k<0?J.UpperR:J.UpperL
    b.cylinder(orange,V(0,-.047),V(0,.348),.081,7)
    b.cylinder(indigo,V(0,.124),V(0,.195),.085,7)
    b.joint=k<0?J.LowerR:J.LowerL
    b.cylinder(indigo,V(0,-.031),V(0,.259),.064,7)
    b.cylinder(orange,V(0,.074),V(0,.144),.068,7)
    b.cylinder(suede,V(0,.239),V(0,.313),.044,6)
  }
  b.joint=J.Palm
  b.ball(suede,V(0,.062),.057,.066,.039,7,4)
  for(let i=0;i<4;i++){
    b.joint=J.Index+i
    b.bar(suede,V(),V(0,fingertips[i],.014),.022)
  }
  b.joint=J.Thumb
  b.bar(suede,V(),V(-.025,.072,.014),.027)
  b.joint=J.Lamp
  b.ball(suede,V(0,.026,.051),.052,.061,.066,7,4)
  b.cylinder(black,V(0,.136,-.049),V(0,.136,.172),.074,9)
  b.cylinder(brass,V(0,.136,.136),V(0,.136,.184),.082,9)
  b.cylinder(ink(0xffc477,S.Bulb),V(0,.136,.182),lampFace,.064,9)
}

export function* engineer(b:CabinMesh){
  b.group='distant'
  silhouette(b)
  yield
  b.group='close'
  jacket(b)
  yield
  face(b)
  yield
  headphones(b)
  yield
  sleeves(b)
  yield
  wavingHand(b)
  yield
  lantern(b)
  b.group='room'
  yield
}
