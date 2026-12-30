// Isolated production integration test. Every single request is intercepted
// and served from dist/ or from a fixture. No analytics or gameplay event
// can leave this browser context. Run after npm run build.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {basename,join} from 'node:path'
import {launch} from './browser.mjs'
const origin='https://null-divinity-extended.vercel.app'
const dir=process.env.OUT||'artifacts/release-check',web=process.env.WEB_OUTPUT||'dist'
await mkdir(dir,{recursive:true})
const conf=JSON.parse(await readFile('vercel.json','utf8'))
const headers=Object.fromEntries(conf.headers[0].headers.map(({key,value})=>[key,value]))
const types={html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',woff2:'font/woff2',
  webp:'image/webp',svg:'image/svg+xml',jpg:'image/jpeg',mp3:'audio/mpeg',txt:'text/plain'}
const stub=`const rewrite=window.vaq.find(([op])=>op==='beforeSend')[1]
window.spec=[rewrite({type:'pageview',url:location.href}),rewrite({type:'event',url:location.href})]`
const browser=await launch()
const report={passed:false,method:'Isolated production browser, same-origin fixtures only',browser:browser.version(),cases:[]}
const screenshot=(p,id)=>p.screenshot({path:join(dir,id+'.jpg'),quality:88,type:'jpeg',timeout:150000})
async function run(id,query='',referer=''){
  const data={id,actions:[],errors:[],unexpected:[],scripts:0,visits:[],counts:[],bytes:[]}
  report.cases.push(data)
  const p=await browser.newPage({viewport:{width:768,height:432},serviceWorkers:'block'})
  p.setDefaultTimeout(150000)
  p.on('pageerror',e=>data.errors.push(e.message.slice(0,142)))
  p.on('console',m=>{if(m.type()==='error'&&/Content.Security.Policy|Refused to|Shader Error/i.test(m.text()))data.errors.push(m.text().slice(0,160))})
  const blocked=id==='asset'||id==='webgl'
  let order=0
  await p.context().route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url())
    const file=basename(u.pathname)||'index.html'
    if(u.origin===origin){
      if(u.pathname==='/_vercel/insights/script.js'){
        data.scripts++
        return r.fulfill({body:stub,contentType:types.js,headers})
      }
      if(u.pathname==='/api/flight'){
        const h=req.headers()
        if(req.method()!=='POST'||u.search||h.cookie||h.referer||h['content-type']!=='application/json')data.unexpected.push('event headers')
        const keys=req.postDataJSON()
        data.counts.push(...keys)
        return r.fulfill({status:204,body:''})
      }
      if(id==='asset'&&/^firmament-/.test(file))return r.fulfill({status:404,body:''})
      const type=types[file.split('.').pop()]
      if(type&&('/'+file===u.pathname||u.pathname==='/')){
        try{
          const body=await readFile(join(web,file))
          if(id==='flight'&&order===0&&/^shore-/.test(file)){
            order++
            await p.waitForSelector('#boot .waitline')
            await screenshot(p,'01-loading')
            await p.mouse.click(127,210)
          }
          data.bytes.push([file,body.length])
          return r.fulfill({body,contentType:type,headers})
        }catch(e){if(p.isClosed())return}
      }
    }
    data.unexpected.push(u.pathname)
    return r.abort()
  })
  await p.addInitScript(id=>{
    if(id!=='automation')Object.defineProperty(navigator,'webdriver',{get:()=>false})
    if(id==='webgl')HTMLCanvasElement.prototype.getContext=()=>null
    if(id==='private')Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true})
    localStorage.setItem('null-divinity.settings.v1',JSON.stringify({muted:true,detail:'performance',calm:true}))
    window.values=[]
    new MutationObserver(records=>{
      for(const item of records)if(item.target.matches?.('.waitline'))window.values.push(Number(item.target.getAttribute('aria-valuenow')))
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['aria-valuenow']})
  },id)
  async function wait(){
    if(blocked)await p.locator('#boot.failure').waitFor()
    else await p.waitForSelector('#boot',{state:'detached'})
    await p.waitForTimeout(800)
    if(await p.evaluate(()=>!!window.spec)){
      const [e,custom]=await p.evaluate(()=>window.spec)
      assert.equal(e.url,origin+'/')
      assert.equal(custom,null)
      data.visits.push(e.url)
    }
    assert.equal(await p.evaluate(()=>typeof window.lab),'undefined')
  }
  try{
    await p.goto(origin+'/'+query,{waitUntil:'domcontentloaded',...(referer?{referer}:{})})
    await wait()
    if(blocked){
      const message=await p.locator('#boot.failure').textContent()
      assert.match(message,id==='asset'?/files didn’t finish/:/WebGL 2/)
      assert.equal(await p.locator('#boot [role=progressbar]').count(),0)
      await screenshot(p,id)
      if(id==='asset'){
        await Promise.all([p.waitForEvent('domcontentloaded'),p.locator('#boot button').click()])
        await wait()
      }
      assert.deepEqual(data.counts,['failed'])
    }else{
      const title=await p.locator('#entry .titleMark').getAttribute('aria-label')
      assert.equal(title,'NULL//DIVINITY — EXTENDED')
      if(id==='flight'){
        assert.equal(order,1)
        await screenshot(p,'02-title')
        data.progress=await p.evaluate(()=>window.values)
        assert(data.progress.length>=10&&data.progress.at(-1)===11)
        assert.deepEqual(data.counts,['ready'])
        assert.equal(await p.isVisible('#continue'),false)
        await p.locator('#fullscreen').click()
        await p.waitForFunction(()=>!!document.fullscreenElement)
        await p.locator('#fullscreen').click()
        await p.waitForFunction(()=>!document.fullscreenElement)
        data.actions.push('fullscreen','exit')
        await p.locator('#help').click()
        assert.equal(await p.locator('a.privacy').getAttribute('href'),'./privacy.html')
        await p.locator('#close').click()
        await p.locator('#preview').click()
        await p.waitForFunction(()=>document.querySelector('#quest')?.textContent==='The Second Hand')
        await p.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('Stop time'))
        await p.keyboard.press('f')
        await p.waitForFunction(()=>document.querySelector('#chronos span').textContent==='Stasis')
        data.actions.push('showcase','stasis')
        await screenshot(p,'03-stasis')
        await p.waitForTimeout(600)
        assert.deepEqual(data.counts.filter(n=>!n.startsWith('played_')),['ready','started','showcase','extended','visit_second'])
        const old=[...data.counts]
        await p.reload({waitUntil:'domcontentloaded'})
        await wait()
        assert.deepEqual(data.counts.filter(n=>!n.startsWith('played_')),old.filter(n=>!n.startsWith('played_')))
        await p.locator('#enter').click()
        await p.waitForFunction(()=>document.querySelector('#quest')?.textContent==='The Molt')
        await p.waitForTimeout(850)
        data.actions.push('reload','campaign')
        assert.deepEqual(data.counts.filter(n=>!n.startsWith('played_')),['ready','started','showcase','extended','visit_second','new_campaign','enter_home-0'])
        assert.equal(data.visits.length,data.scripts)
        assert(data.visits.length>=1)
      }else if(id==='path'){
        assert.deepEqual(data.counts,['ready'])
        assert.equal(data.scripts,0)
      }else{
        if(id==='excluded'){
          await p.goto(origin+'/',{waitUntil:'domcontentloaded'})
          await wait()
          await p.keyboard.press('u')
          await p.waitForFunction(()=>document.querySelector('#quest')?.textContent==='Penumbra')
          await p.waitForTimeout(850)
        }
        assert.equal(data.scripts,0)
        assert.deepEqual(data.counts,[])
      }
    }
    assert.deepEqual([...new Set(data.counts)],data.counts)
    assert.deepEqual(data.errors,[])
    assert.deepEqual(data.unexpected,[])
    console.log('OK',id,data.scripts,data.counts.join(','))
  }finally{await p.close()}
}
try{
  await run('flight','?chapter=16&source=private#fragment')
  await run('asset')
  await run('webgl')
  await run('excluded','?analytics=off')
  await run('private')
  await run('automation')
  await run('path','','https://example.org/hidden/')
  report.passed=true
}finally{
  await browser.close()
  await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
}
