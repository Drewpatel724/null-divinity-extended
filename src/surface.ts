import * as T from 'three'
import {clamp,rng} from './math'

// Tile of milled alloy, encoded as tangent-space slopes, cavity and roughness.
// One metre of the high-frequency layer resolves down to a fraction of a mm.
// The separate window/circuit atlas is reserved for the larger-scale pattern.
export function millAlloy(){
  const n=1024,mask=n-1
  const data=new Uint8Array(n*n*4),height=new Float32Array(n*n)
  const rough=new Uint8Array(n*n),grain=new Uint8Array(n*n)
  const random=rng(7429)
  const ix=(x:number,y:number)=>(x&mask)+n*(y&mask)
  // Worn satin finish, with long parallel hairlines left by a grinding wheel.
  for(let y=0;y<n;y++){
    let groove=random(-.12,.12),slow=random(-.05,.05)
    for(let x=0;x<n;x++){
      if((x&63)===0)slow=random(-.052,.052)
      groove=groove*.884+random(-.012,.012)
      grain[ix(x,y)]=clamp(.51+slow+groove+random(-.046,.046))*255
    }
  }
  function cut(x:number,y:number,w:number,h:number,z:number,polish:number){
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=ix(x+i,y+j)
      height[k]=z;rough[k]=polish
    }
  }
  function bolt(x:number,y:number,a:number){
    const cs=Math.cos(a),sn=Math.sin(a)
    for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
      const r=i*i+j*j,k=ix(x+i,y+j)
      if(r>49)continue
      const u=Math.abs(cs*i-sn*j),v=Math.abs(sn*i+cs*j)
      const key=v<2.2&&v*.5+.866*u<2.2
      height[k]=r>36?.83:r>20?-.58:key?-.53:.28
      rough[k]=key||r<=36&&r>20?222:r<20?44:98
    }
  }
  function face(x:number,y:number,w:number,h:number){
    const a=random(.39,.65),finish=Math.floor(random(65,165))
    cut(x,y,w,h,-1.37,223)
    cut(x+2,y+2,w-3,h-3,.04,163)
    cut(x+3,y+3,w-5,h-5,a+.2,55)
    cut(x+4,y+4,w-7,h-7,a,finish)
    const large=Math.min(w,h)>71
    if(large){
      for(const i of [13,w-12])for(const j of [13,h-12])bolt(x+i,y+j,random(0,3.14))
      if(w>116&&h>96&&random()>.34){
        // A bank of slotted heat exchangers, each with its own rolled edge.
        const len=Math.min(w-49,Math.round(random(31,101)))
        for(let i=0;i<Math.min(7,Math.floor((h-45)/6));i++){
          cut(x+26,y+13+i*6,len,4,a+.37,49)
          cut(x+27,y+14+i*6,len-2,2,-1,206)
        }
      }
      if(w>91){
        // Each part carries a machine-readable embossing and an angled witness mark.
        const k=x+25,b=y+h-14
        const bits=Math.min(w-51,61)
        cut(k-2,b-5,bits+4,10,a-.18,155)
        for(let i=0;i<bits;i+=2)if(random()>.4)cut(k+i,b-4,1,7,a+.21,31)
        for(let i=0;i<6;i++)cut(k-1+i,b-9,5-i,1,a+.18,41)
      }
    }else{
      if(w>h)cut(x+8,y+6,w-16,2,-.42,182)
      else cut(x+6,y+8,2,h-16,-.42,184)
    }
  }
  function split(x:number,y:number,w:number,h:number,d:number){
    if(d<3&&Math.max(w,h)>122&&(d<1||random()>.23)){
      const horiz=w>h*random(.7,1.24)
      const s=Math.round(random(.33,.67)*(horiz?w:h)/8)*8
      if(horiz){split(x,y,s,h,d+1);split(x+s,y,w-s,h,d+1)}
      else{split(x,y,w,s,d+1);split(x,y+s,w,h-s,d+1)}
    }else face(x,y,w,h)
  }
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)split(i*256,j*256,256,256,0)
  // Very fine, discontinuous handling damage is stationary in object space.
  for(let k=0;k<870;k++){
    let x=random(0,n),y=random(0,n)
    const a=random(-3.14,3.14),len=random(4,72)
    for(let i=0;i<len;i++){
      const b=ix(Math.floor(x),Math.floor(y))
      height[b]-=.14*Math.sin(Math.PI*i/len)
      rough[b]=52
      x+=Math.cos(a);y+=Math.sin(a)
    }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=ix(x,y),k=i*4
    const l=height[ix(x-1,y)],r=height[ix(x+1,y)]
    const b=height[ix(x,y-1)],t=height[ix(x,y+1)]
    const shade=grain[i]/255-.5
    data[k]=clamp(.5+.39*(l-r)+shade*.12)*255
    data[k+1]=clamp(.5+.39*(b-t)+shade*.29)*255
    data[k+2]=clamp(.72+.24*height[i]+.20*(4*height[i]-l-r-b-t)+shade*.21)*255
    data[k+3]=clamp((rough[i]+125*shade)/255)*255
  }
  const tex=new T.DataTexture(data,n,n)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true;tex.anisotropy=4
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.name='Machined alloy • tangents, occlusion, satin finish'
  return tex
}
