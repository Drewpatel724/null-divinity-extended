import * as T from 'three'
import {rng,mix,clamp} from '../../math'

// A periodic solid texture lets the cloud banks be viewed from every
// direction, including from within and between the two stereo cameras.
// Keep just the CPU bytes for a second voyage. The GPU texture belongs
// to a single scene and is disposed as soon as its crossing finishes.
const n=40
let pixels:Uint8Array|undefined
function volume(){
  const random=rng(7169)
  const data=new Uint8Array(n*n*n*2)
  const table=new Float32Array(32*32*32)
  for(let i=0;i<table.length;i++)table[i]=random()
  const loc=(x:number,y:number,z:number,mask:number)=>((x&mask)<<10)+((y&mask)<<5)+(z&mask)
  function lattice(x:number,y:number,z:number,k:number){
    x*=k/n;y*=k/n;z*=k/n
    const i=x|0,j=y|0,l=z|0
    const u=x-i,v=y-j,w=z-l
    const a=u*u*(3-2*u),b=v*v*(3-2*v),c=w*w*(3-2*w),m=k-1
    const one=mix(table[loc(i,j,l,m)],table[loc(i+1,j,l,m)],a)
    const two=mix(table[loc(i,j+1,l,m)],table[loc(i+1,j+1,l,m)],a)
    const three=mix(table[loc(i,j,l+1,m)],table[loc(i+1,j,l+1,m)],a)
    const four=mix(table[loc(i,j+1,l+1,m)],table[loc(i+1,j+1,l+1,m)],a)
    return mix(mix(one,two,b),mix(three,four,b),c)
  }
  // Deposit each cell's distance field into a small neighbourhood.
  // This avoids a 27-neighbour search for every voxel.
  const cells=new Float32Array(n*n*n)
  const step=n/8
  cells.fill(step*step)
  for(let z=0;z<8;z++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const idx=loc(x,y,z,7)
    const a=(x+table[idx])*step,b=(y+table[idx+8])*step,c=(z+table[idx+16])*step
    for(let k=Math.ceil(c-step);k<c+step;k++){
      const h=(k-c)*(k-c)
      for(let j=Math.ceil(b-step);j<b+step;j++){
        const dist=h+(j-b)*(j-b)
        if(dist>=step*step)continue
        const row=((k+n)%n*n+(j+n)%n)*n
        for(let i=Math.ceil(a-step);i<a+step;i++){
          const slot=row+(i+n)%n
          cells[slot]=Math.min(cells[slot],dist+(i-a)*(i-a))
        }
      }
    }
  }
  let i=0
  for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++){
    const sum=.5*lattice(x,y,z,4)+.29*lattice(x,y,z,8)+.14*lattice(x,y,z,16)+.07*lattice(x,y,z,32)
    data[i*2]=clamp(.5+1.74*(sum-.5))*255
    data[i*2+1]=clamp(1-Math.sqrt(cells[i])/step)*255
  }
  return data
}
export function cumulus(){
  const tex=new T.Data3DTexture(pixels??=volume(),n,n,n)
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.format=T.RGFormat
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
