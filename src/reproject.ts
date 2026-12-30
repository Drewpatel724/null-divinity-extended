import type * as T from 'three'
export const sampleOffset=(i:number)=>{
  const radical=(n:number,b:number)=>{
    let t=1/b,x=0
    while(n){x+=t*(n%b);n=Math.floor(n/b);t/=b}
    return x-.5
  }
  return [radical(1+(i&7),2),radical(1+(i&7),3)] as const
}
export function validFrame(seconds:number,angleCosine:number,displacement:number){
  return seconds>1e-6&&seconds<=.079&&angleCosine>.965&&displacement<16.5
}
export function blurExposure(dt:number,comfort:number){
  return dt<=0?0:Math.max(0,Math.min(.58,.0069/dt))*comfort
}
export function clipTransfer(camera:T.PerspectiveCamera,previous:T.Matrix4,out:T.Matrix4){
  return out.multiplyMatrices(previous,camera.matrixWorld).multiply(camera.projectionMatrixInverse)
}
