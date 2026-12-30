import * as T from 'three'

/** ND01. Pairs a short-index near and distance mesh. All dimensions in m.
 * Octahedral normal, finish code and cosine-weighted visibility occupy four
 * bytes together. Keep the same buffers for live and mirrored rendering. */
export function decodeNautilus(source:Uint8Array){
  const data=new DataView(source.buffer,source.byteOffset,source.byteLength)
  if(data.getUint32(0)!==0x4e443031)throw Error('Invalid counterweight')
  let offset=4
  function part(){
    const n=data.getUint32(offset,true),count=data.getUint32(offset+4,true)*3
    offset+=8
    if(n>65535||n<3||count<3||offset+10*n+count*2>source.length)throw Error('Broken geometry')
    const geometry=new T.BufferGeometry()
    const p=new Float32Array(n*3),a=new Uint8Array(n*4)
    for(let i=0;i<n;i++,offset+=10){
      p[i*3]=data.getInt16(offset,true)/21844
      p[i*3+1]=data.getInt16(offset+2,true)/21844
      p[i*3+2]=data.getInt16(offset+4,true)/21844
      a[i*4]=source[offset+6]
      a[i*4+1]=source[offset+7]
      a[i*4+2]=source[offset+8]
      a[i*4+3]=source[offset+9]
    }
    const index=new Uint16Array(count)
    for(let i=0;i<count;i++,offset+=2)index[i]=data.getUint16(offset,true)
    geometry.setAttribute('position',new T.BufferAttribute(p,3))
    geometry.setAttribute('nacre',new T.BufferAttribute(a,4))
    geometry.setIndex(new T.BufferAttribute(index,1))
    geometry.computeBoundingSphere()
    return geometry
  }
  const near=part(),far=part()
  if(offset!==source.length)throw Error('Surplus mesh data')
  return {near,far}
}
