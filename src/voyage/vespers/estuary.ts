import * as T from 'three'
import {mix,rng,smooth} from '../../math'

// Draw the umbra of every building into a one metre atlas. The daybreak
// flight uses the local direction of the incident sun, including penumbrae
// which widen with the distance from a tower.
export function cityShadows(){
  const size=2048,data=new Uint8Array(size*size)
  const texture=new T.DataTexture(data,size,size,T.RedFormat)
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipMapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  function cast(s:number,x:number,r:number,h:number){
    const dx=.42,ds=-.89
    const length=Math.min(370,Math.ceil(h*2.73))
    for(let d=0;d<length;d+=1+Math.floor(r*.26)){
      const sx=Math.round(x+dx*d+1024),sy=Math.round(s+ds*d+256)
      const w=r+d*.037,k=Math.ceil(w)
      const alpha=1-.67*d/length
      if(sx<k+1||sx>=size-k-1||sy<k+1||sy>=size-k-1)continue
      for(let a=-k;a<=k;a++){
        for(let b=-k;b<=k;b++){
          const opacity=1-smooth(.31,1,(a*a+b*b)/(w*w))
          const i=sx+a+(sy+b)*size
          data[i]=Math.max(data[i],Math.floor(opacity*alpha*255))
        }
      }
    }
  }
  return {texture,cast}
}
export type Borough={x:number,s:number,r:number,grid:number}
const harbours=[
  [-245,62,91],[124,116,82],[-17,187,51],[-341,237,136],
  [-86,284,67],[228,302,114],[-252,391,81],[75,417,71],
  [-95,479,55],[318,525,121],[169,579,75],[-205,684,115],
  [51,727,57],[261,802,118],[-71,860,76],[-402,944,191],
  [13,1074,141],[287,1022,82],[176,1225,94],[-133,1315,129]
]

// Metres of road, lights, civic districts and reclaimed islands, all in
// great-circle coordinates. The same map recurs when Ione fits in one hand.
export function estuary(){
  const random=rng(26009)
  const towns:Borough[]=[]
  for(const [x,s,r] of harbours)towns.push({x,s,r,grid:random(0,Math.PI*.5)})
  for(let i=0;i<79;i++){
    const x=random(-1380,1380),s=random(-590,2080)
    if(Math.abs(x)<460&&s> -80&&s<1380)continue
    towns.push({x,s,r:random(41,173),grid:random(0,Math.PI*.5)})
  }
  const size=1536,data=new Uint8Array(size*size*4)
  const lamp=(x:number,s:number,v:number,isCool:number)=>{
    if(Math.abs(x)>1531||Math.abs(s-804)>1531)return
    const i=(Math.round(768+x*.5)+size*Math.round(366+s*.5))*4
    data[i]=Math.max(data[i],v)
    data[i+2]=Math.max(data[i+2],isCool)
  }
  for(const {x,s,r,grid} of towns){
    const c=Math.cos(grid),d=Math.sin(grid)
    const color=random(20,201),ring=random(.43,.87)
    const wx=random(2.8,6.4),wy=random(2.8,7.1),road=random(.12,.37)
    for(let j=-Math.floor(r*.69);j<=r*.69;j++){
      for(let i=-Math.floor(r*.69);i<=r*.69;i++){
        const u=c*i-d*j,v=d*i+c*j
        const a=Math.atan2(v,u)
        const dist=Math.sqrt(u*u+v*v)*2/r
        const coast=dist+.04*Math.sin(a*7)+.13*Math.sin(a*3)+.08*Math.sin(a*2.74+grid)+.092*Math.sin(i*.22+j*.48)
        if(coast>1.14)continue
        const px=Math.round(768+x*.5+i),py=Math.round(366+s*.5+j)
        if(px<0||py<0||px>=size||py>=size)continue
        const p=4*(px+size*py)
        const block=.8+.2*Math.sin(Math.floor(u/wx)*37+Math.floor(v/wy)*17)
        const f=1-smooth(.28,1.14,coast)
        const land=Math.min(255,246*f+random(0,28))
        data[p+3]=Math.max(data[p+3],land)
        const lane=u/wx,cross=v/wy
        const radiant=Math.abs(Math.sin(6*a+grid+.51*dist))
        const street=Math.abs(lane-Math.round(lane))<road*.4||Math.abs(cross-Math.round(cross))<road*.54
        const artery=Math.abs(dist-ring)*r<1.36||radiant<.047
        const on=random()<(1-smooth(.47,1.09,coast))*block
        const l=artery?random(151,255):street?random(77,219):random(4,71)
        data[p+1]=Math.max(data[p+1],block*f*random(140,253))
        if(on&&data[p]<l){
          data[p]=l
          data[p+2]=artery?14:street?color:random(35,243)
        }
      }
    }
  }
  // Light the bridges and orbital rail lines individually so they do
  // not turn into one solid orange field from above.
  for(const town of towns){
    const neighbours=towns.filter(b=>b!==town&&b.s>=town.s)
    const dist=(b:Borough)=>Math.hypot(town.s-b.s,town.x-b.x)
    neighbours.sort((a,b)=>dist(a)-dist(b))
    for(const other of neighbours.slice(0,random()<.65?2:1)){
      const length=dist(other)
      if(length>660)continue
      const k=random(-.19,.19),cool=random(14,226)
      for(let i=0;i<length;i++){
        const f=i/length,bend=Math.sin(f*Math.PI)*k
        const x=mix(town.x,other.x,f)+(other.s-town.s)*bend
        const s=mix(town.s,other.s,f)-(other.x-town.x)*bend
        lamp(x,s,random(61,225),cool)
        if(i%19===1)lamp(x+2,s,251,39)
      }
    }
  }
  const texture=new T.DataTexture(data,size,size)
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipMapLinearFilter
  texture.anisotropy=4
  texture.needsUpdate=true
  return {texture,towns}
}
