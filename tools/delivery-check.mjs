// Exercise the uninstrumented browser build. Force delayed and failed
// ocean transfers without changing the clock, renderer or selected flight.
import {launch} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const root=process.env.RETAIL_URL||'http://127.0.0.1:3000/'
const out=process.env.OUT||'artifacts/delivery'
const origin=new URL(root).origin
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(root).hostname))
const browser=await launch()
const report={passed:false,browser:browser.version(),cases:[]}
await mkdir(out,{recursive:true})
async function ocean(test){
  let unlock,arrived
  const pending=new Promise(resolve=>{unlock=resolve})
  const uploaded=new Promise(resolve=>{arrived=resolve})
  const p=await browser.newPage({viewport:{width:742,height:420}})
  const data={test,errors:[],requests:[],starts:0,images:[]}
  report.cases.push(data)
  p.setDefaultTimeout(135000)
  p.on('pageerror',e=>data.errors.push(e.message.slice(0,120)))
  p.on('console',m=>{
    if(m.type()==='error'&&/shader|WebGL|TypeError|Refused/.test(m.text()))data.errors.push(m.text().slice(0,140))
  })
  await p.addInitScript(()=>{
    localStorage.setItem('null-divinity.settings.v1',JSON.stringify({detail:'performance',calm:true}))
    const make=WebGL2RenderingContext.prototype.texStorage3D
    window.volumes=[]
    WebGL2RenderingContext.prototype.texStorage3D=function(...a){
      const v=make.apply(this,a)
      window.volumes.push(a.slice(3,6))
      return v
    }
  })
  await p.route('**/*',async r=>{
    const u=new URL(r.request().url())
    if(u.origin!==origin){
      data.errors.push('off-site request')
      return r.abort()
    }
    data.requests.push(u.pathname)
    if(/^\/swell-/.test(u.pathname)){
      data.starts++
      arrived()
      if(test==='unavailable')return r.abort()
      if(test==='late'||test==='retired')await pending
    }
    if(!p.isClosed())await r.continue()
  })
  async function check(label){
    const g=await p.evaluate(()=>{
      const gl=document.querySelector('canvas').getContext('webgl2')
      return {state:document.querySelector('#quest').textContent,error:gl.getError(),lost:gl.isContextLost(),
        count:window.volumes.filter(x=>x.join(',')==='256,256,128').length}
    })
    data.images.push({label,...g})
    assert.equal(g.error,0)
    assert.equal(g.lost,false)
    await p.screenshot({path:join(out,test+'-'+label+'.jpg'),type:'jpeg',quality:88})
    return g
  }
  try{
    await p.goto(root+(test==='direct'?'?chapter=17':''),{waitUntil:'domcontentloaded'})
    await p.locator('#boot').waitFor({state:'detached'})
    assert.equal(await p.evaluate(()=>typeof window.lab),'undefined')
    assert.equal(data.starts,+(test==='direct'))
    assert.ok(!data.requests.some(n=>/^\/(vesper|interval)-/.test(n)))
    if(test==='direct')await p.keyboard.press('Enter')
    else{
      await p.locator('#browse').click()
      await p.locator('button[data-flight=ocean]').click()
    }
    await p.waitForFunction(()=>document.querySelector('#quest')?.textContent==='The Ocean Above')
    await p.waitForFunction(()=>document.querySelector('#instruments')?.style.opacity==='1')
    await uploaded
    assert.equal(data.starts,1)
    const before=await check('arrival')
    if(test!=='direct')assert.equal(before.count,0)
    if(test==='retired'){
      await p.keyboard.press('p')
      await p.locator('#restart').click()
      await p.locator('#preview').waitFor()
      await p.keyboard.press('u')
      await p.waitForFunction(()=>document.querySelector('#quest')?.textContent==='Penumbra')
    }
    unlock()
    if(test==='late'||test==='direct'){
      await p.waitForFunction(()=>window.volumes.some(x=>x.join(',')==='256,256,128'))
    }else await p.waitForTimeout(2000)
    await p.keyboard.down('g')
    await p.waitForTimeout(920)
    await p.keyboard.up('g')
    const after=await check('depart')
    assert.equal(after.state,test==='retired'?'Penumbra':'The Ocean Above')
    assert.equal(after.count,+(test==='direct'||test==='late'))
    assert.equal(data.starts,1)
    assert.deepEqual(data.errors,[])
    console.log('PASS',test,before.count,after.count)
  }finally{unlock();await p.close()}
}
try{
 for(const id of ['late','direct','retired','unavailable'])await ocean(id)
 report.passed=true
}finally{
 await browser.close()
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
