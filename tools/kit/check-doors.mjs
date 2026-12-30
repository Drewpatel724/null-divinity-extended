import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {setup,offline,out} from './harness.mjs'
await mkdir(out,{recursive:true})
const {base,browser:b}=await setup()
const root=base+'START-HERE.html'
const disk=offline
const report={passed:false,browser:b.version(),offline:disk,errors:[],navigation:[],remote:[]}
try{
 const p=await b.newPage({viewport:{width:704,height:396},offline:disk,reducedMotion:'reduce'})
 p.setDefaultTimeout(150000)
 p.on('pageerror',e=>report.errors.push(e.message.slice(0,160)))
 p.on('request',req=>{if(/^https?:/.test(req.url())&&(disk||!req.url().startsWith(base)))report.remote.push(req.url().slice(0,160))})
 p.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+': '+r.url().slice(0,120))})
 for(const [i,title] of ['The Second Hand','The Ocean Above','The Archive of Dead Gods','The Eater of Light','The First Morning','The Molt'].entries()){
   await p.goto(root,{waitUntil:'domcontentloaded'})
   const link=i===0?p.locator('.actions .action'):i===5?p.locator('.campaign'):p.locator('.chapters article a').nth(i)
   const address=await link.getAttribute('href')
   await link.click()
   await p.waitForURL(u=>u.pathname.endsWith('.html')&&!u.href.endsWith('START-HERE.html'),{waitUntil:'domcontentloaded'})
   await p.waitForSelector('#boot',{state:'detached'})
   assert.equal(await p.title(),'NULL//DIVINITY — EXTENDED')
   if(i<5)assert.equal(await p.textContent('#previewTitle'),title)
   await p.keyboard.press('Enter')
   await p.waitForFunction(t=>document.querySelector('#quest')?.textContent===t,title)
   await p.waitForFunction(()=>document.querySelector('#instruments').style.opacity==='1')
   await p.evaluate(()=>new Promise(y=>requestAnimationFrame(()=>requestAnimationFrame(y))))
   const page=await p.evaluate(()=>{
     const gl=document.querySelector('canvas').getContext('webgl2')
     return {title:document.querySelector('#quest').textContent,goal:document.querySelector('#task').textContent,
        width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,gl:gl.getError(),lost:gl.isContextLost(),online:navigator.onLine}
   })
   assert(!page.lost&&!page.gl)
   if(disk)assert(!page.online)
   await p.screenshot({path:out+'/'+(disk?'disk':'http')+'-door-'+(i===5?1:16+i)+'.jpg',type:'jpeg',quality:89})
   report.navigation.push({address,...page})
   console.log(address,title,page.goal)
 }
 assert.deepEqual(report.errors,[])
 assert.deepEqual(report.remote,[])
 report.passed=true
}finally{
 await b.close()
 await writeFile(out+'/'+(disk?'disk':'http')+'-doors.json',JSON.stringify(report,null,2)+'\n')
}
