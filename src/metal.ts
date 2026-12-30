import * as T from 'three'
import {rng} from './math'
import {Shared} from './sky'
import {millAlloy} from './surface'
import vertexShader from './shaders/forged.vert'
import alloyShader from './shaders/forged.frag'
import penumbra from './shaders/penumbra.glsl'
const fragmentShader=penumbra+'\n'+alloyShader

function plating(){
  const c=document.createElement('canvas');c.width=c.height=1024
  const ctx=c.getContext('2d',{alpha:false})!,ran=rng(1869)
  function rect(x:number,y:number,w:number,h:number,r:number,g=0,b=0){
    ctx.fillStyle='rgb('+Math.floor(r)+','+Math.floor(g)+','+Math.floor(b)+')'
    ctx.fillRect(Math.floor(x),Math.floor(y),Math.floor(w),Math.floor(h))
  }
  rect(0,0,1024,1024,10)
  function panel(x:number,y:number,w:number,h:number,depth:number){
    let v=ran(.31,.69)
    if(depth<5&&(depth<2||ran()>.25)&&Math.max(w,h)>52){
      const horizontal=w>h*ran(.6,2.2)
      let s=Math.round((horizontal?w:h)*v/4)*4
      if(horizontal){panel(x,y,s,h,depth+1);panel(x+s,y,w-s,h,depth+1)}
      else{panel(x,y,w,s,depth+1);panel(x,y+s,w,h-s,depth+1)}
      return
    }
    const r=ran(66,189)
    rect(x+1,y+1,w-1,h-1,r*.44)
    rect(x+1,y+1,w-3,h-3,r+51)
    rect(x+2,y+2,w-4,h-4,r)
    if(w>19&&h>14){
      if(ran()<.26)rect(x+4,y+3,w-7,2,r*.5)
      for(let i=0;i<ran(1,7);i++)rect(x+3+ran()*(w-6),y+3,1,h-6,r*ran(.87,1.12))
      if(ran()<.42)for(let i=0;i<7;i++)rect(x+5+i*2,y+4,1,ran(3,9),r*.32)
      if(ran()>.77)rect(x+w-6,y+h*.3,2,h*.5,r*.9,0,ran(120,248))
    }
  }
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)panel(i*256,j*256,256,256,0)
  // Green records windows in linked banks. Red stores panel relief.
  const data=ctx.getImageData(0,0,1024,1024)
  for(let y=0;y<1024;y+=8)for(let x=0;x<1024;x+=32){
    let e=ran()<.44?ran(63,255):0
    if(e>0)for(let u=0;u<32;u+=4){
      if(ran()<.22)continue
      const bright=e*ran(.63,1)
      for(let i=0;i<3;i++)for(let j=1;j<4;j++)data.data[((y+i)*1024+x+u+j)*4+1]=bright
    }
  }
  ctx.putImageData(data,0,0)
  const t=new T.CanvasTexture(c)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2
  return t
}

// The hand and world materials sample the same plated finish.
let atlas:T.Texture|undefined,alloy:T.Texture|undefined
export const sharedAlloy=()=>alloy??=millAlloy()
export function metal(shared:Shared,hands=false){
  atlas??=plating();alloy??=millAlloy()
  return new T.ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{...shared,uAtlas:{value:atlas},uAlloy:{value:alloy},uHands:{value:hands?1:0}}})
}
