// Cross-check the optional WGSL path table against double precision CPU
// integration. Use CHROME and NATIVE=1 to test on an actual hardware driver.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
const here=process.env.TEST_URL||'http://127.0.0.1:4173/'
const args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--ignore-gpu-blocklist','--disable-gpu-watchdog']
if(!process.env.NATIVE)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-vulkan=swiftshader')
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args})
try{
  const p=await b.newPage()
  await p.route("**/favicon.ico",r=>r.fulfill({status:204}))
  p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,900))})
  await p.goto(new URL('/THIRD-PARTY-NOTICES.txt',here).href)
  const helper=await build({stdin:{contents:"import * as paths from './src/light-paths';window.curves=paths",resolveDir:process.cwd()},bundle:true,write:false,minify:true})
  await p.addScriptTag({content:helper.outputFiles[0].text})
  const report=await p.evaluate(async()=>{
    const {rows,columns,paths,gpuPaths,makeLens}=window.curves
    const t=performance.now(),cpu=paths(),time=performance.now()-t
    let info=await navigator.gpu?.requestAdapter()
    const adapter=info?.info
    const details={width:columns,height:rows,cpuMs:time,adapter:adapter?[adapter.vendor,adapter.architecture,adapter.description,adapter.isFallbackAdapter]:null}
    if(!info)return {...details,backend:(await makeLens(true,undefined)).name}
    const start=performance.now()
    const gpu=await gpuPaths(navigator.gpu),end=performance.now()
    if(!gpu)throw Error('WebGPU table rejected')
    const a=new Float16Array(cpu.buffer),b=new Float16Array(gpu.buffer)
    let diff=0,num=0,mx=0,bounds=0,diffNear=0,countNear=0
    for(let j=0;j<rows;j++)for(let i=0;i<2*columns;i++){
      const k=j*2*columns+i
      const value=Math.abs(a[k]-b[k])
      if(!Number.isFinite(value))throw Error('Invalid result')
      if(Math.abs(j-255.75)<3.01){diffNear+=value;countNear++;continue}
      mx=Math.max(mx,value)
      diff+=value
      if(value>.025)bounds++
      num++
    }
    const active=(await makeLens(true,navigator.gpu)).name
    const fallback=(await makeLens(true,{requestAdapter:async()=>{throw Error('Disabled')}})).name
    return {...details,backend:active,failedDeviceFallback:fallback,gpuMs:end-start,meanAbsolute:diff/num,maxAbsolute:mx,
      entriesOutsideTolerance:bounds,regularEntries:num,criticalEntries:countNear,criticalMAE:diffNear/countNear}
  })
  console.log(JSON.stringify(report,null,2))
  if(process.env.OUT)await writeFile(process.env.OUT,JSON.stringify(report,null,2)+'\n')
  if(report.entriesOutsideTolerance>0||report.criticalMAE>0||report.failedDeviceFallback&&!report.failedDeviceFallback.includes('CPU'))process.exitCode=1
}finally{await b.close()}
