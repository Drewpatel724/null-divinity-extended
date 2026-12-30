import * as T from 'three'
import atlas from '../../../assets/swell.webp'

const size=256,columns=8
let samples:Uint8Array|undefined
let loading:Promise<void>|undefined

// Decode once for all visits to the ocean. Read one strip at a time so
// the staging canvas and its CPU copy stay small on a mobile browser.
async function unpack(){
  const image=await new T.ImageLoader().loadAsync(atlas)
  const width=image.naturalWidth,height=image.naturalHeight
  if(width!==size*columns||height%size||height>8192)throw Error('Invalid ocean light atlas')
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=size
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  if(!ctx)throw Error('Cannot read ocean light atlas')
  const out=new Uint8Array(width*height)
  for(let row=0;row<height;row+=size){
    ctx.drawImage(image,0,row,width,size,0,0,width,size)
    const pixels=ctx.getImageData(0,0,width,size).data
    for(let col=0;col<columns;col++){
      let dst=row*width+col*size*size
      for(let z=0;z<size;z++){
        let src=4*(z*width+col*size)
        for(let x=0;x<size;x++,src+=4)out[dst++]=pixels[src]
      }
    }
  }
  canvas.width=canvas.height=0
  samples=out
}

export function prepareSwell(){
  return loading??=unpack().catch(error=>{
    // If a browser blocks canvas readback, keep the original tide light.
    console.warn('Using the static ocean light field',error)
  })
}

// The CPU samples survive a chapter change. Only the active ocean
// allocates a GPU texture. The third axis is one cycle of local time.
export function swellTexture(){
  if(!samples)return
  const texture=new T.Data3DTexture(samples,size,size,samples.length/(size*size))
  texture.name='Ocean · transmitted sunlight'
  texture.format=T.RedFormat
  texture.wrapS=texture.wrapT=texture.wrapR=T.RepeatWrapping
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return texture
}
