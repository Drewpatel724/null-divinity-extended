import {V,rng,tau} from '../../math'
import {q} from '../../forge'
import {CabinMesh,Joint as J,Surface as S,ink,Past,Present,Future} from './cabin-mesh'

const paper=ink(0xe6d7ae,S.Paper),milk=ink(0xfff7df,S.Paper),print=ink(0x50898e,S.Paper)
const ochre=ink(0xd99748,S.Paper),tear=ink(0xaa8660,S.Paper),pencil=ink(0x494644,S.Paper)
const moss=ink(0x518263,S.Paper),sage=ink(0x889868,S.Paper)
const brass=ink(0xb27d3f,S.Alloy),metal=ink(0x96a4ac,S.Alloy),gunmetal=ink(0x424f59,S.Alloy)
const frame=0x1b2a36,lining=0x17222b,windowSeal=ink(0x0c1319,S.Leather)
const status=ink(0x96d7da,S.Light),lamp=ink(0xffae5a,S.Light),bulb=ink(0xffda88,S.Sun)
const quarter=Math.PI*.5

// Fourteen paper districts. Each section is one creased strip with its
// own folded roof, doors and garden. Skip whole folds for the earlier ages.
// The two Future districts share a crease and turn together about that line.
function miniature(b:CabinMesh){
  b.joint=J.Model
  const r=.27,step=tau/14,w=r*Math.tan(step*.5)
  b.cylinder(tear,V(0,0,-.111),V(0,0,.031),.051)
  b.cylinder(ochre,V(0,0,.028),V(0,0,.043),.052)
  b.cylinder(paper,V(0,0,.042),V(0,0,.053),.04)
  b.cylinder(bulb,V(0,0,.052),V(0,0,.068),.023)
  b.ages=Past
  b.hoop(tear,V(0,0,-.038),r,.0037,28)
  for(let i=0;i<14;i++){
    const a=(i+.5)*step,c=Math.cos(a),s=Math.sin(a)
    const p=(d:number,x=0,z=0)=>V(d*c-x*s,d*s+x*c,z)
    b.joint=i<2?J.Bridge:J.Model
    b.ages=i<2?Future:i===2||i>=11?Present|Future:7
    const edge=i%2?paper:milk
    b.fold(edge,p(r,-w,-.054),p(r,w,-.054),p(r,w,.053),p(r,-w,.053),true)
    b.fold(edge,p(r,-w,.053),p(r,w,.053),p(r-.029,w,.068),p(r-.029,-w,.068),true)
    b.fold(i%3?ochre:print,p(r-.023,-w,.068),p(r-.023,w,.068),p(r-.024,.002,.073))
    b.fold(i%4?tear:pencil,p(r,-w,.054),p(r,w,.054),p(r-.006,w,.058),p(r-.006,-w,.058))
    const wall=r-.054-(i%3)*.012
    const x=i%2?.014:-.013,lo=x-.022,hi=x+.022
    b.fold(milk,p(r,lo,.033),p(r,hi,.033),p(wall,hi,.033),p(wall,lo,.033),true)
    b.fold(paper,p(r,lo,-.03),p(r,lo,.033),p(wall,lo,.033),p(wall,lo,-.03),true)
    b.fold(milk,p(r,hi,-.03),p(r,hi,.033),p(wall,hi,.033),p(wall,hi,-.03),true)
    b.fold(i%4?paper:ochre,p(wall,lo,.033),p(wall,hi,.033),p(wall-.021,x,.033))
    const finish=i%5?print:ochre
    b.fold(finish,p(wall,lo-.005,-.029),p(wall-.023,x,-.029),p(wall-.023,x,.039),p(wall,lo-.005,.039),true)
    b.fold(finish,p(wall-.023,x,-.029),p(wall,hi+.005,-.029),p(wall,hi+.005,.039),p(wall-.023,x,.039),true)
    for(const k of [-1,1]){
      const h=x+k*.009
      b.fold(bulb,p(wall+.008,h-.003,.034),p(wall+.016,h-.003,.034),p(wall+.016,h+.003,.034),p(wall+.008,h+.003,.034))
    }
    if(i%3===0&&i!==0)b.bar(paper,p(.018,0,-.032),p(r,0,-.032),.009,.013)
    b.level=1
    b.bar(print,p(r-.002,w,.056),p(r-.031,w,.07),.0032)
    b.fold(i%3?ochre:print,p(r-.007,.038,.059),p(r-.007,.048,.059),p(r-.02,.048,.067),p(r-.02,.038,.067))
    const u=-x*2.8,top=r-.083+.023*Math.sin(i*123)
    b.fold(sage,p(r-.022,u-.018,.031),p(r-.022,u,.054),p(top,u,.043),undefined,true)
    b.fold(moss,p(r-.022,u,.054),p(r-.022,u+.018,.031),p(top,u,.043),undefined,true)
    b.level=2
    for(let k=0;k<4;k++){
      const d=.023*k-.049
      b.fold(pencil,p(r-.009,d,.0601),p(r-.009,d+.013,.0601),p(r-.012,d+.013,.062),p(r-.012,d,.062))
    }
    if(i%2===0)b.bar(ochre,p(.037,0,.022),p(.243,.045,.004),.003,.006)
    b.level=0
  }
  b.ages=Present
  b.joint=J.Leaf
  b.fold(paper,V(0,-.014,-.067),V(.079,-.016,-.063),V(.086,.006,.006),V(0,0,.007),true)
  b.fold(tear,V(0,0,.007),V(.082,.006,.006),V(.041,.021,.009),undefined,true)
  for(let k=0;k<6;k++){
    const z=-.062+k*.011
    b.fold(k%2?paper:milk,V(.071,-.014,z),V(.094+.011*Math.sin(k*23),-.017,z+.007),
      V(.082,.009,z+.013),V(.071,.008,z),true)
  }
  b.ages=7
  b.joint=J.Room
  // A bent welding rod serves as the spindle.
  b.tube(brass,[V(.799,-.279,-.699),V(.799,.032,-.699),V(.771,.027,-.586)],.012,8)
  b.cylinder(gunmetal,V(.799,-.31,-.699),V(.799,-.266,-.699),.095,12)
  b.cylinder(brass,V(.799,-.266,-.699),V(.799,-.251,-.699),.058,10)
}

function tools(b:CabinMesh){
  // The table forms a rim around the engineer. A low rail keeps the small
  // things on the desk in the meagre acceleration of the tug.
  b.box(frame,V(0,-.59,-.443),3.65,.51,.607)
  b.box(gunmetal,V(0,-.326,-.461),3.81,.046,.667)
  b.box(ink(0x265256,S.CuttingMat),V(.539,-.301,-.414),2.37,.01,.471)
  b.bar(metal,V(-1.8,-.261,-.137),V(1.8,-.261,-.137),.015)
  for(let i=-4;i<=4;i++)b.box(gunmetal,V(i*.433,-.301,-.144),.022,.099,.021)
  for(const side of [-1,1]){
    b.box(gunmetal,V(side*.86,-.636,-.139),1.57,.455,.049)
    b.box(ink(0x1c3244,S.Panel),V(side*.86,-.606,-.106),1.511,.291,.045)
    b.box(brass,V(side*.89,-.485,-.081),1.1,.017,.012)
    b.box(windowSeal,V(side*1.28,-.61,-.079),.44,.129,.026)
    for(let k=0;k<8;k++)b.box(gunmetal,V(side*(1.092+.053*k),-.61,-.059),.011,.082,.013)
    b.level=1
    b.box(windowSeal,V(side*.615,-.719,-.08),.351,.077,.046)
    b.tube(metal,[V(side*.481,-.714,-.068),V(side*.506,-.697,-.036),
      V(side*.721,-.697,-.036),V(side*.746,-.714,-.068)],.011)
    b.box(0x15222c,V(side*.786,-.372,-.097),1.18,.049,.047)
    for(let i=0;i<3;i++)b.box(i===0?status:0x143243,V(side*(.226+i*.052),-.373,-.067),.028,.008,.01)
    b.level=2
    for(let i=0;i<8;i++)b.box(i===3?brass:gunmetal,V(side*(.781+i*.077),-.373,-.063),.043,.021,.017)
    for(const i of [.15,1.583])for(const j of [-.502,-.707]){
      b.cylinder(metal,V(i*side,j,-.103),V(i*side,j,-.073),.015,6)
    }
    b.level=0
  }
  b.level=1
  b.box(paper,V(.449,-.291,-.331),.229,.005,.239,q(0,.074))
  b.box(milk,V(.413,-.284,-.347),.217,.005,.208,q(0,-.17))
  b.bar(0xe79a28,V(.357,-.275,-.245),V(.498,-.275,-.326),.011)
  b.bar(pencil,V(.357,-.275,-.245),V(.339,-.275,-.236),.007)
  b.ages=Past
  for(let i=0;i<6;i++){
    const x=.57+i*.066
    b.fold(i%2?paper:ochre,V(x,-.28,-.393),V(x+.061,-.273,-.393),
      V(x+.06,-.226,-.227),V(x,-.26,-.227),true)
  }
  b.ages=7
  b.box(0x223746,V(-.911,-.249,-.434),.33,.105,.193,q(0,.24))
  b.box(0x99aa9c,V(-.909,-.191,-.433),.336,.018,.197,q(0,.24))
  b.box(0x263435,V(-.911,-.151,-.437),.269,.062,.216,q(0,-.066))
  b.box(tear,V(-.911,-.151,-.334),.257,.045,.019,q(0,-.066))
  // Enamel cup with a repair patch, pencils tied to a weighted holder.
  const x=-.927,z=-.405
  b.cylinder(0xb0c7c3,V(x,-.121,z),V(x,-.014,z),.052,14)
  b.cylinder(0x492921,V(x,-.014,z),V(x,-.011,z),.048,14)
  b.hoop(brass,V(x,-.01,z),.051,.005,14,4,q(quarter))
  b.hoop(0x91aaaa,V(x-.057,-.058,z),.029,.006,10,4,q(0,.22))
  b.box(print,V(x+.014,-.079,z+.049),.029,.032,.008,q(0,.27))
  b.cylinder(0xb24d21,V(.844,-.291,-.289),V(.844,-.267,-.289),.074)
  b.hoop(tear,V(.844,-.262,-.289),.063,.009,12,4,q(quarter))
  b.cylinder(gunmetal,V(1.266,-.301,-.331),V(1.266,-.123,-.331),.069,11)
  for(let i=0;i<5;i++){
    const dx=(i-2)*.025
    const top=V(1.266+dx*1.94,.021+.04*Math.sin(i*17),-.344+.027*Math.cos(i*11))
    b.bar(i%2?tear:ochre,V(1.266+dx*.71,-.124,-.336),top,.014)
    b.box(pencil,top,.011,.027,.011)
  }
  b.level=2
  b.hoop(brass,V(1.266,-.139,-.331),.068,.005,10,4,q(quarter))
  b.hoop(brass,V(1.266,-.243,-.331),.068,.005,10,4,q(quarter))
  for(let i=0;i<9;i++)b.box(print,V(.431,-.28,-.413+i*.011),.147,.002,.001)
  b.level=0
}

// The snapshots are clipped to a strip above the rack. Their images are
// drawn in the surface shader, keeping the window free of extra textures.
function snapshots(b:CabinMesh){
  b.level=1
  for(const k of [-1,1]){
    const x=k*.759,y=k<0?.368:.407
    b.box(frame,V(x,y,-1.907),.298,.448,.108)
    b.box(gunmetal,V(x,y+.164,-1.778),.217,.064,.182)
    b.box(paper,V(x,y,-1.689),.248,.281,.014,q(0,0,k*.153))
    b.box(ink(0xf8eac4,S.Photo),V(x,y+.01,-1.678),.214,.215,.011,q(0,0,k*.153))
    b.box(k<0?tear:print,V(x,y+.147,-1.673),.057,.052,.01,q(0,0,-k*.219))
  }
  b.level=0
}

function rear(b:CabinMesh){
  b.box(frame,V(0,0,-2.496),4.43,2.28,.112)
  // Recessed spherical hatch and the inner manual dog.
  const centre=(depth:number)=>V(.056,.035,depth)
  b.cylinder(gunmetal,centre(-2.41),centre(-2.138),.754,26)
  b.cylinder(lining,centre(-2.137),centre(-2.046),.661,26)
  b.hoop(0x648291,centre(-2.071),.678,.044,26,5)
  b.hoop(windowSeal,centre(-2.029),.603,.035,26,5)
  b.box(0x314758,V(.043,.047,-2.003),.68,.776,.119)
  b.box(0x152536,V(.047,.054,-1.937),.569,.631,.063)
  b.box(gunmetal,V(.388,.033,-1.887),.131,.413,.104)
  b.tube(metal,[V(.408,.176,-1.863),V(.384,.146,-1.79),V(.384,-.121,-1.79),V(.408,-.16,-1.863)],.021,7)
  b.level=1
  for(let i=0;i<9;i++)b.box(frame,V(.051,.315-i*.067,-1.913),.502,.037,.076)
  b.box(windowSeal,V(.056,.549,-1.987),.39,.067,.047)
  b.box(status,V(.056,.548,-1.958),.349,.016,.019)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    b.box(i%4?frame:brass,V(.056+.714*Math.sin(a),.035+.714*Math.cos(a),-2.041),.084,.109,.113,q(0,0,-a))
  }
  b.level=0
  // Port instrument, starboard repair rack. Unequal cabling and unlit
  // faces on the right let the folded model read against them.
  for(const k of [-1,1]){
    b.box(gunmetal,V(k*1.259,.171,-2.309),1.41,1.365,.26)
    b.box(0x162739,V(k*1.267,.267,-2.147),1.367,1.131,.07)
    b.box(0x142033,V(k*1.29,.852,-1.985),1.138,.142,.483)
    b.box(k<0?status:lamp,V(k*1.29,.778,-1.915),.97,.024,.181)
    for(let i=0;i<4;i++){
      b.box(gunmetal,V(k*1.683,.526-i*.36,-1.973),.474,.324,.579)
      b.box(frame,V(k*1.683,.513-i*.36,-1.672),.426,.259,.036)
      b.box(metal,V(k*1.674,.567-i*.36,-1.629),.146,.026,.056)
    }
    b.level=1
    for(let i=0;i<(k<0?5:3);i++){
      const x=k*(1.036+i*.061),r=i*.019
      b.tube(i===1?0x99502c:i===3?windowSeal:gunmetal,
        [V(x,.811,-1.964),V(x,.656+r,-1.878),V(x+k*.107,.589+r,-1.814),
          V(x+k*.126,.441+r,-1.771),V(x+k*.12,.126,-1.415)],.018,5)
    }
    b.box(windowSeal,V(k*1.24,.496,-1.77),.37,.045,.082)
    b.box(gunmetal,V(k*1.24,.494,-1.721),.341,.019,.044)
    b.level=0
  }
  b.box(frame,V(-1.273,-.027,-1.274),.857,.611,.14,q(0,.291))
  b.box(ink(0x76bdc0,S.Screen),V(-1.252,.002,-1.194),.768,.444,.036,q(0,.291))
  b.box(frame,V(1.299,.008,-1.314),.818,.699,.162,q(0,-.282))
  b.box(lining,V(1.304,.031,-1.228),.74,.578,.047,q(0,-.282))
  b.level=1
  for(let i=0;i<7;i++){
    const lit=i===0||i===2||i===5
    b.box(lit?status:0x566b7b,V(-1.536+i*.081,-.269,-1.094-i*.024),.034,.021,.015,q(0,.291))
    b.box(i===2?lamp:gunmetal,V(1.406,.237-i*.077,-1.152),.305,.031,.043,q(0,-.282))
    b.box(i===3?status:brass,V(1.613,.237-i*.077,-1.106),.029,.028,.03,q(0,-.282))
  }
  b.level=0
}

function walls(b:CabinMesh){
  const quilt=ink(0x5c7281,S.Quilt)
  for(const k of [-1,1]){
    b.box(k<0?lining:quilt,V(0,k*.995,-1.285),3.982,.079,2.36)
    b.box(quilt,V(k*2.021,0,-1.285),.103,1.95,2.36)
    for(let i=0;i<4;i++){
      const z=-.257-i*.574
      b.box(frame,V(k*1.922,0,z),.109,1.911,.1)
      b.box(gunmetal,V(k*1.889,.876,z),.241,.197,.127,q(0,0,k*.751))
      b.box(frame,V(0,.935,z),3.833,.051,.07)
    }
    b.level=1
    b.bar(metal,V(k*1.81,.756,-.217),V(k*1.81,.756,-2.316),.034)
    b.bar(k<0?status:lamp,V(k*1.827,.691,-.257),V(k*1.827,.691,-1.716),.014)
    for(const y of [-.55,-.141,.377]){
      b.box(0x111b27,V(k*1.916,y,-.972),.138,.367,1.409)
      b.box(ink(0x465661,S.Panel),V(k*1.827,y,-.971),.06,.289,1.357)
    }
    b.level=0
  }
  b.box(lining,V(.121,.927,-.488),1.327,.157,.268)
  b.box(lamp,V(.121,.853,-.349),1.286,.014,.024)
  b.box(lamp,V(.121,.852,-.493),1.246,.029,.14)
  b.level=1
  b.box(frame,V(-1.701,.892,-.7),.246,.161,.467)
  b.box(frame,V(.969,.903,-.56),.317,.119,.324)
  for(let i=0;i<3;i++){
    const z=-.518-i*.047
    b.tube(i===0?0x9d532b:windowSeal,[V(-1.632,.882,z),V(-1.512,.812,z),
      V(-1.21,.772+i*.029,z),V(-.857,.802+i*.014,z),V(-.518,.91,z)],.017,5)
    b.box(i===0?metal:gunmetal,V(-1.22+i*.207,.876,z),.044,.201-i*.041,.046)
  }
  b.level=2
  for(let j=0;j<15;j++)b.box(frame,V(-.462+j*.081,.841,-.494),.012,.036,.207)
  b.level=0
}

function sill(b:CabinMesh){
  const bolts=rng(571)
  for(const sign of [-1,1]){
    b.box(windowSeal,V(0,sign*.987,-.064),4.16,.116,.137)
    b.box(windowSeal,V(sign*2.033,0,-.064),.109,2.041,.137)
    b.box(metal,V(0,sign*.969,-.012),4.01,.012,.033)
    b.box(gunmetal,V(sign*1.868,0,-.101),.072,1.92,.178)
    b.box(brass,V(sign*1.864,.29,-.023),.084,.209,.052)
    for(let i=0;i<3;i++)b.box(i===1?lamp:gunmetal,V(sign*(1.922-i*.051),.923,-.029),.041,.009,.046)
    b.level=2
    for(let i=0;i<22;i++){
      const x=(i-10.5)*.173
      b.cylinder(bolts()<.3?brass:metal,V(x,sign*.95,-.009),V(x,sign*.95,.016),.012,6)
    }
    b.level=0
  }
}

export function* workroom(b:CabinMesh){
  b.joint=J.Room
  b.ages=7
  b.level=0
  miniature(b)
  yield
  tools(b)
  yield
  rear(b)
  yield
  walls(b)
  yield
  snapshots(b)
  sill(b)
  yield
}
