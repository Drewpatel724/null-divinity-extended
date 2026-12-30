// Black-box smoke test for the exact uninstrumented shipping files.
// Set RETAIL_URL=http://127.0.0.1:3000/ to exercise a web build too.
import {strict as assert} from 'node:assert'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {webkit} from 'playwright-core'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {launch} from './browser.mjs'

const folder=process.env.OUT||'artifacts/retail-preview'
const file=resolve(process.env.PORTABLE||'NULL-DIVINITY.html')
const chapters={second:'The Second Hand',ocean:'The Ocean Above',archive:'The Archive of Dead Gods',eater:'The Eater of Light',morning:'The First Morning',penumbra:'Penumbra'}
await mkdir(folder,{recursive:true})
const report={sha256:createHash('sha256').update(await readFile(file)).digest('hex'),runs:[]}
const fileCheck=process.env.WEBKIT_FILE==='1'
const browser=fileCheck?await webkit.launch():await launch()
report.browser=(fileCheck?'WebKit ':'Chromium ')+browser.version()
try{
  const cases=fileCheck?[['file',pathToFileURL(file).href]]:
    [['portable',{html:await readFile(file,'utf8')}],['http',process.env.RETAIL_URL],['original',process.env.RETAIL_URL&&process.env.RETAIL_URL+'?original']]
  for(const [kind,url] of cases){
    if(!url)continue
    const offline=kind==='portable'||kind==='file'
    const p=await browser.newPage({viewport:{width:800,height:450},offline})
    const errors=[],network=[]
    p.setDefaultTimeout(150000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
    p.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url().slice(0,120))})
    p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())})
    if(!offline)await p.addInitScript(()=>localStorage.setItem('null-divinity.settings.v1',JSON.stringify({muted:true,detail:'performance'})))
    const run={kind,errors,chapters:[]}
    report.runs.push(run)
    // Some managed Chromium installations block the file scheme. Use
    // the exact self-contained file bytes in an offline blank page.
    if(kind==='portable')await p.setContent(url.html,{waitUntil:'domcontentloaded'})
    else await p.goto(url,{waitUntil:'domcontentloaded'})
    await p.waitForSelector('#boot',{state:'detached'})
    assert.equal(await p.title(),'NULL//DIVINITY — EXTENDED')
    if(kind==='file')assert.equal(await p.evaluate(()=>location.protocol),'file:')
    assert.equal(await p.evaluate(()=>typeof window.lab),'undefined')
    const preview=p.locator('#preview')
    if(kind==='original'){
      assert.equal(await preview.isVisible(),false)
      await p.waitForSelector('#enter')
      run.previewHidden=true
    }else{
      await preview.waitFor()
      assert.equal(await p.locator('#previewTitle').textContent(),chapters.second)
      assert.deepEqual(await p.locator('#previewList option').evaluateAll(rows=>rows.map(o=>o.value)),Object.keys(chapters))
      for(const [id,title] of Object.entries(chapters)){
        if(id==='second'){
          if(offline)await p.keyboard.press('y')
          else await preview.click()
        }else{
          await p.keyboard.press('p')
          await p.locator('#previewList').selectOption(id)
          await p.click('#previewGo')
        }
        await p.waitForFunction(t=>document.querySelector('#quest')?.textContent===t,title)
        await p.waitForFunction(()=>document.querySelector('#instruments').style.opacity==='1')
        if(id==='second'){
          await p.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('Stop time'))
          await p.keyboard.press('f')
          await p.waitForFunction(()=>document.querySelector('#chronos span').textContent==='Stasis')
          run.stasis=true
        }
        await p.evaluate(()=>new Promise(y=>requestAnimationFrame(()=>requestAnimationFrame(()=>y()))))
        const state=await p.evaluate(()=>{
          const gl=document.querySelector('canvas').getContext('webgl2')
          return {name:document.querySelector('#quest').textContent,task:document.querySelector('#task').textContent,
            glError:gl.getError(),lost:gl.isContextLost(),size:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
        })
        assert.equal(state.glError,0)
        assert.equal(state.lost,false)
        assert.ok(state.size.every(n=>n>0))
        run.chapters.push(state)
        console.log(kind,id,state.name,state.size,errors.length)
        await p.screenshot({path:folder+'/'+kind+'-'+id+'.png'})
      }
      await p.keyboard.press('p')
      await p.waitForSelector('#restart')
      assert.equal(await p.locator('#restart').textContent(),'End preview')
      await p.click('#restart')
      await preview.waitFor()
      if(!offline){
        run.saveWrites=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.chapters.')).length)
        assert.equal(run.saveWrites,0)
      }else assert.equal(await p.evaluate(()=>navigator.onLine),false)
    }
    run.httpRequests=network.length
    if(offline)assert.equal(network.length,0)
    else assert.ok(network.length>0&&network.every(u=>new URL(u).origin===new URL(url).origin))
    assert.deepEqual(errors,[])
    await p.close()
    console.log('PASS',kind,network.length,'requests via HTTP')
  }
}finally{
  await browser.close()
  await writeFile(folder+'/retail.json',JSON.stringify(report,null,2)+'\n')
}
