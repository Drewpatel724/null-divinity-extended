import * as T from 'three'
import {clamp,rng} from '../../math'

// A signed relief plate. Red stores reflectivity, G and B the slope of
// the machined surface, and A the tiny backlit windows between plates.
// The noise in the polish is directional so it catches grazing light.
export function damascene(){
  const n=1024,r=rng(48171),c=document.createElement('canvas')
  c.width=c.height=n
  const g=c.getContext('2d',{alpha:false})!
  function rect(x:number,y:number,w:number,h:number,color:string){
    g.fillStyle=color;g.fillRect(x,y,w,h)
  }
  const coat=(a:number,b:number,l=0)=>'rgb('+a+','+b+','+l+')'
  rect(0,0,n,n,coat(45,18))
  const dark=coat(32,20),silver=coat(205,183),nickel=coat(134,154)
  function slab(x:number,y:number,w:number,h:number,depth:number){
    if((w>114||h>221)&&depth<6){
      const column=w>h*r(.2,1.17)
      const span=Math.round((column?w:h)*r(.32,.67)/4)*4
      if(column){
        slab(x,y,span,h,depth+1);slab(x+span,y,w-span,h,depth+1)
      }else{
        slab(x,y,w,span,depth+1);slab(x,y+span,w,h-span,depth+1)
      }
      return
    }
    const v=r(88,171),b=r(90,158)
    rect(x,y,w-1,h-1,coat(v,b))
    if(w<10||h<12)return
    rect(x+2,y+2,w-5,h-5,coat(v*1.08,b+18))
    if(w>=26&&h>56){
      for(let i=0;i<2;i++)for(let j=0;j<2;j++){
        const px=x+4+i*(w-11),py=y+4+j*(h-11)
        rect(px,py,2.4,2.4,dark)
        rect(px,py,1.7,1.7,silver)
      }
    }
    if(r()>.58&&h>35){
      const off=y+Math.floor(r(3,.46*h)),height=Math.min(h-3-(off-y),r(11,38))
      rect(x+3,off,w-7,height,dark)
      for(let i=off+2;i<off+height-1;i+=3){
        rect(x+4,i,w-9,1.51,nickel)
        if(r()>.87)rect(x+6,i,w*.52,1,coat(170,127,r(70,239)))
      }
    }else if(h>34){
      const s=r(2,6)
      for(let i=x+4;i<x+w-4;i+=s)rect(i,y+6,.58,h-12,coat(v*.71,b-21))
      if(w>19){
        const q=r(11,h*.91)
        rect(x+6,y+q,6,2.2,dark)
        for(let i=0;i<5;i++)rect(x+14+i*1.7,y+q,.8,i%2?3.3:1.76,silver)
      }
    }
    if(r()>.51&&h>51){
      const off=x+w-8
      rect(off,y+9,4.3,h-18,dark)
      for(let y2=y+11;y2<y+h-11;y2+=4)
        if(r()>.28)rect(off+1,y2,1.6,2.16,coat(118,95,r(43,226)))
    }
    if(r()<.44)rect(x+2,y+4,1.28,h-8,coat(v*.68,b-29))
  }
  for(let y=0;y<n;y+=256)for(let x=0;x<n;x+=256){
    slab(x,y,244,256,0)
    rect(x+245,y,4,256,nickel)
    rect(x+251,y,3,256,dark)
    for(let j=0;j<256;j+=16){
      rect(x+245,y+j,9,3,nickel)
      if(r()>.63)rect(x+251,y+j+4,1.2,10,coat(114,83,r(80,217)))
    }
  }
  for(let i=0;i<650;i++){
    const x=r(0,n),y=r(0,n)
    rect(x,y,r(.24,.81),r(2,144),r()>.5?nickel:dark)
  }
  const pixels=g.getImageData(0,0,n,n).data
  const data=new Uint8Array(n*n*4),brush=new Float32Array(n)
  for(let i=0;i<n;i++)brush[i]=r(-6,6)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=y*n+x,j=k*4
    const a=pixels[(y*n+((x-1)&1023))*4+1]-pixels[(y*n+((x+1)&1023))*4+1]
    const b=pixels[(((y-1)&1023)*n+x)*4+1]-pixels[(((y+1)&1023)*n+x)*4+1]
    data[j]=clamp(pixels[j]+brush[x]+r(-10,10),0,255)
    data[j+1]=clamp(128+a*.9+brush[x]+r(-3,3),0,255)
    data[j+2]=clamp(128+b*.9+r(-2,2),0,255)
    data[j+3]=pixels[j+2]
  }
  const atlas=new T.DataTexture(data,n,n)
  atlas.generateMipmaps=true;atlas.minFilter=T.LinearMipmapLinearFilter
  atlas.magFilter=T.LinearFilter
  atlas.wrapS=atlas.wrapT=T.RepeatWrapping;atlas.anisotropy=2
  atlas.needsUpdate=true
  return atlas
}
