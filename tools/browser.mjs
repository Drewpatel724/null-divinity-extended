import {chromium} from 'playwright-core'
export async function launch(){
 const fast=process.env.ANGLE!=='swiftshader'
 return chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  env:{...process.env,LIBGL_ALWAYS_SOFTWARE:'1',EGL_PLATFORM:'surfaceless'},
  args:['--no-sandbox','--use-gl=angle',fast?'--use-angle=gl-egl':'--use-angle=swiftshader','--enable-unsafe-swiftshader',
  '--disable-dev-shm-usage','--disable-gpu-watchdog','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
}
export const target=process.env.TEST_URL||'http://127.0.0.1:4173/?fixed&core'
export async function openGame(b,config={},url=target,init){
 const p=await b.newPage({viewport:{width:1200,height:675},...config})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1000))})
 p.on('response',res=>{if(res.status()>=400)errors.push(res.status()+': '+res.url().slice(0,180))})
 if(init)await p.addInitScript(init)
 if(typeof url==='string')await p.goto(url,{timeout:110000,waitUntil:'domcontentloaded'})
 else{
   await p.context().setOffline(true)
   if(init)await p.evaluate(init)
   await p.setContent(url.html,{waitUntil:'domcontentloaded',timeout:110000})
 }
 await p.waitForFunction(()=>!document.querySelector('#boot')||!!document.querySelector('#boot.failure'),{},{timeout:125000})
 if(await p.locator('#boot').count())throw Error('Boot failed. '+errors.join(' ').slice(0,1100))
 return {p,errors}
}
