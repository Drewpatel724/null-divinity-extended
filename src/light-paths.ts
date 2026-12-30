/// <reference types="@webgpu/types" />
import {DataTexture,DataUtils,RGFormat,HalfFloatType,LinearFilter} from 'three'

// Impacts are concentrated quadratically around the critical orbit. Each
// line holds up to three crossings separated by half a turn. Integrate to
// a further three half-turns to recover the sky angle for winding paths.
// u = r_s / r, u'' = 1.5u² - u. Scattering begins at infinity.
export const columns=1152,rows=1024,theta=Math.PI*3/(columns-1)
export function impact(row:number){
  const s=row/(rows-1)*4-1
  return (1+s*Math.abs(s))*Math.sqrt(6.75)
}
const bend=(x:number)=>x*(1.5*x-1)
export function orbit(b:number,out:Float64Array){
  let u=0,v=1/Math.max(.004,b)
  const h=theta,l=columns
  for(let i=0;i<l*2;i++){
    if(i<l)out[i]=u
    const k1=bend(u),q2=v+k1*h*.5,k2=bend(u+v*h*.5)
    const q3=v+k2*h*.5,k3=bend(u+q2*h*.5),q4=v+k3*h,k4=bend(u+h*q3)
    const next=u+h/6*(v+2*q2+2*q3+q4)
    if(next>=1||next<=0){
      out.fill(next>=1?1:0,i+1)
      return next>=1?0:h*(i+u/(u-next))-Math.PI
    }
    u=next
    v+=h/6*(k1+2*k2+2*k3+k4)
  }
  return 0
}
function fill(data:Uint16Array,first:number,end:number){
  const line=new Float64Array(columns)
  for(let j=first;j<end;j++){
    const offset=j*columns*2
    const angle=DataUtils.toHalfFloat(orbit(impact(j),line))
    for(let i=0;i<columns;i++){
      data[offset+2*i]=DataUtils.toHalfFloat(line[i])
      data[offset+2*i+1]=angle
    }
  }
  return data
}
export function paths(){return fill(new Uint16Array(columns*rows*2),0,rows) as Uint16Array<ArrayBuffer>}
export function lensTexture(values:Uint16Array<ArrayBuffer>){
  const t=new DataTexture(values,columns,rows,RGFormat,HalfFloatType)
  t.minFilter=t.magFilter=LinearFilter
  t.needsUpdate=true
  return t
}

// Optional single dispatch, no synchronous readback or second drawing
// surface. A native WebGL texture is populated once, before launch. The
// device is immediately retired. An unavailable GPU, validation error,
// missing critical samples or a slow first adapter all take the CPU path.
const code=`
const W:u32=1152u;
const H:u32=1024u;
const PI:f32=3.141592653589793;
const h:f32=3.0*PI/1151.0;
@group(0) @binding(0) var<storage,read_write> result:array<u32>;
fn acc(x:f32)->f32{return x*(1.5*x-1.);}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id:vec3u){
  if(id.x>=H){return;}
  let a=f32(id.x)/1023.*4.-1.;
  let b=(1.+a*abs(a))*2.59807621135;
  var u=0.;
  var v=1./max(.004,b);
  var deflect=0.;
  let base=id.x*W;
  for(var i=0u;i<W*2u;i++){
    if(i<W){result[base+i]=pack2x16float(vec2f(u,0.));}
    let k1=acc(u);
    let q2=v+k1*h*.5;
    let k2=acc(u+v*h*.5);
    let q3=v+k2*h*.5;
    let k3=acc(u+q2*h*.5);
    let q4=v+k3*h;
    let k4=acc(u+h*q3);
    let next=u+h/6.*(v+2.*q2+2.*q3+q4);
    if(next>=1. || next<=0.){
      let boundary=select(0.,1.,next>=1.);
      if(next<=0.){deflect=h*(f32(i)+u/(u-next))-PI;}
      for(var j=i+1u;j<W;j++){result[base+j]=pack2x16float(vec2f(boundary,0.));}
      break;
    }
    u=next;
    v+=h/6.*(k1+2.*k2+2.*k3+k4);
  }
  let bits=pack2x16float(vec2f(0.,deflect));
  for(var i=0u;i<W;i++){result[base+i]=result[base+i]|bits;}
}`

function acceptable(data:Uint16Array){
  if(data.length!==2*columns*rows)return false
  const reference=new Float64Array(columns)
  for(const row of [38,173,251,266,302,581,863,1018]){
    const e=orbit(impact(row),reference),base=row*columns*2
    const raw=DataUtils.fromHalfFloat(data[base+1])
    if(!(Math.abs(e-raw)<.019))return false
    for(const x of [0,117,315,612,883,1151]){
      const u=DataUtils.fromHalfFloat(data[base+2*x])
      if(!(Math.abs(u-reference[x])<.006))return false
    }
  }
  return true
}

export async function gpuPaths(gpu:GPU){
  const adapter=await gpu.requestAdapter({powerPreference:'high-performance'})
  if(!adapter)return
  const device=await adapter.requestDevice()
  try{
    const module=device.createShaderModule({code})
    const pipe=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
    const size=columns*rows*4
    const table=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC})
    const access=device.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
    const group=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:table}}]})
    const encoder=device.createCommandEncoder()
    const compute=encoder.beginComputePass()
    compute.setPipeline(pipe);compute.setBindGroup(0,group)
    compute.dispatchWorkgroups(Math.ceil(rows/64));compute.end()
    encoder.copyBufferToBuffer(table,0,access,0,size)
    device.queue.submit([encoder.finish()])
    await access.mapAsync(GPUMapMode.READ)
    const result=new Uint16Array(access.getMappedRange()).slice()
    access.unmap()
    // Near b_crit, a 32-bit orbit can wind a different number of turns.
    // Replace the six critical rows with the double precision solution.
    if(acceptable(result)){
      fill(result,253,259)
      return result
    }
  }finally{device.destroy()}
}

export async function makeLens(request:boolean,gpu:GPU|undefined){
  let result:Uint16Array<ArrayBuffer>|undefined
  if(request&&gpu){
    let timer=0
    try{
      const limit=new Promise<undefined>(resolve=>{timer=window.setTimeout(resolve,450)})
      result=await Promise.race([gpuPaths(gpu),limit])
    }catch{/* A secure page can still have WebGPU disabled. */}
    finally{window.clearTimeout(timer)}
  }
  const texture=lensTexture(result??paths())
  texture.name='Three crossings • '+(result?'WebGPU':'CPU')
  return texture
}
