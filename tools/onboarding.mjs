// Run after node tools/build.mjs --test. The browser receives the local test
// build. Only time stepping, observation and the simulated pad use lab hooks.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {basename,join} from 'node:path'
import {launch} from './browser.mjs'

const web=process.env.TEST_OUTPUT||'test-web'
const out=process.env.OUT||'artifacts/onboarding'
const base='http://title.localhost/'
const types={html:'text/html',js:'application/javascript',css:'text/css',woff2:'font/woff2',svg:'image/svg+xml',
  webp:'image/webp',mp3:'audio/mpeg',png:'image/png'}
const flights=['second','ocean','archive','eater','morning','penumbra']
const route=['home-0','home-1','pelagos','home-2','pellicle','home-3','shoal','home-4','vespers','home-5',
  'parallax','home-6','umbra','home-7','home-8','second','ocean','archive']
const key='null-divinity.chapters.v2.pelpelshovesparumbsecocearceatmor'
const save=JSON.stringify({last:'archive',entries:route.map((at,i)=>({at,families:i<7?0:1684}))})
const settings='null-divinity.settings.v1'
await mkdir(out,{recursive:true})
const browser=await launch()
const report={browser:browser.version(),cases:[],errors:[]}
const shot=(p,name)=>p.screenshot({path:join(out,name+'.jpg'),quality:90})

async function open(touch=false,query=''){
  const viewport=touch?{width:320,height:568}:{width:1280,height:720}
  const p=await browser.newPage({viewport,hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
  p.setDefaultTimeout(120000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,400))})
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url())
    assert.equal(url.origin+'/',base)
    const file=basename(url.pathname)||'index.html'
    await route.fulfill({body:await readFile(join(web,file)),contentType:types[file.split('.').pop()]})
  })
  await p.addInitScript(({key,save,touch,settings})=>{
    if(!touch)localStorage.setItem(key,save)
    localStorage.setItem(settings,JSON.stringify({detail:'performance',muted:true,calm:true}))
  },{key,save,touch,settings})
  await p.goto(base+'?fixed'+query,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>!!window.lab||document.querySelector('#boot.failure'))
  assert.equal(await p.locator('#boot').count(),0,report.errors.join('\n'))
  await p.evaluate(()=>document.fonts.ready)
  assert.equal(await p.getAttribute('#entry .titleMark','aria-label'),'NULL//DIVINITY — EXTENDED')
  assert.equal(await p.textContent('#campaignLength'),'All 20 chapters')
  assert.equal(await p.isVisible('#continue'),!touch)
  assert.deepEqual(await p.locator('[data-flight]').evaluateAll(rows=>rows.map(b=>b.dataset.flight)),flights)
  return p
}

// Check actual hit areas, including the right edge of the longest Continue
// label and the display cutover from two launch columns to a single stack.
async function layout(p,name){
  const state=await p.evaluate(()=>{
    const list=[...document.querySelectorAll('#entry button,#hudbar button,#continue,#entry .identity,#saveNotice')]
      .filter(el=>el.getClientRects().length)
    const warnings=[]
    for(const el of list){
      const r=el.getBoundingClientRect()
      if(r.x<0||r.y<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5||el.scrollWidth>el.clientWidth+1)
        warnings.push('overflow '+el.id)
      if(el.tagName==='BUTTON'){
        if(r.height<43.9||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
          warnings.push('inaccessible '+el.id)
      }
      for(const other of list.slice(list.indexOf(el)+1)){
        const t=other.getBoundingClientRect()
        if(Math.min(r.right,t.right)>Math.max(r.x,t.x)&&Math.min(r.bottom,t.bottom)>Math.max(r.y,t.y))
          warnings.push('overlap '+el.id+' / '+other.id)
      }
    }
    return {width:innerWidth,height:innerHeight,warnings}
  })
  await shot(p,name)
  assert.deepEqual(state.warnings,[],name)
  report.cases.push({name,...state})
}

async function state(p,name,expected,preview,stored=save){
  const r=await p.evaluate(()=>{
    lab.tick(.033)
    const g=lab.game
    return {id:g.active?g.mission?.id??'home-'+g.stage:'title',preview:g.journey.preview,
      gl:lab.renderer.getContext().getError(),saves:Object.entries(localStorage).filter(([k])=>k.includes('.chapters.'))}
  })
  assert.deepEqual(r,{id:expected,preview,gl:0,saves:stored?[[key,stored]]:[]},name)
  report.cases.push({name,id:r.id,preview})
  console.log(name,r.id)
}

const focus=p=>p.evaluate(()=>document.activeElement.dataset.flight||document.activeElement.id)
async function exit(p){
  await p.keyboard.press('p')
  assert.equal(await p.textContent('#restart'),'End preview')
  await p.click('#restart')
  await state(p,'End preview','title',false)
}

try{
  const p=await open()
  const press=k=>p.keyboard.press(k)
  await layout(p,'title')
  assert.equal(await p.textContent('#previewTitle'),'The Second Hand')
  await press('y')
  await state(p,'Play extended','second',true)
  await exit(p)
  await p.click('#browse')
  assert.equal(await focus(p),'second')
  await press('ArrowUp')
  assert.equal(await focus(p),'penumbra')
  await press('Tab')
  assert.equal(await focus(p),'close')
  await press('Shift+Tab')
  assert.equal(await focus(p),'penumbra')
  await press('Escape')
  assert.equal(await focus(p),'browse')
  for(const [i,id] of flights.entries()){
    await press('o')
    for(let n=0;n<i;n++)await press('ArrowDown')
    assert.equal(await focus(p),id)
    if(id==='archive')await shot(p,'showcases')
    await press('Enter')
    await state(p,'Showcase '+id,id,true)
    await exit(p)
    assert.equal(await p.textContent('#previewTitle'),'The Second Hand')
  }
  await press('h')
  await p.uncheck('#calm')
  await p.click('#resume')
  assert.equal(await p.isVisible('#entry'),true)
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).calm,settings),false)

  await p.evaluate(()=>{
    const buttons=Array.from({length:16},()=>({pressed:false,value:0}))
    const pad={index:0,id:'Menu test',mapping:'standard',axes:[0,0,0,0],buttons}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    window.padPress=i=>{
      buttons[i].pressed=true;lab.controls.poll(.016)
      buttons[i].pressed=false;lab.controls.poll(.016)
    }
  })
  const pad=i=>p.evaluate(i=>padPress(i),i)
  await pad(1) // B opens settings
  assert.equal(await focus(p),'resume')
  await pad(13) // D-pad down from the final action
  assert.equal(await focus(p),'detail')
  await pad(15)
  assert.equal(await p.inputValue('#detail'),'auto')
  await pad(14)
  assert.equal(await p.inputValue('#detail'),'performance')
  await pad(13);await pad(14)
  assert.equal(await p.inputValue('#sensitivity'),'0.95')
  await pad(13);await pad(0)
  assert.equal(await p.isChecked('#calm'),true)
  await pad(14)
  assert.equal(await p.isChecked('#calm'),false)
  await pad(15)
  assert.equal(await p.isChecked('#calm'),true)
  await pad(1)
  await layout(p,'title-pad')
  await pad(2);await pad(12) // X then D-pad up
  assert.equal(await focus(p),'penumbra')
  await pad(0)
  await state(p,'Gamepad showcase','penumbra',true)
  await pad(9);await pad(1)
  await state(p,'Gamepad end preview','title',false)
  await pad(5)
  await state(p,'Gamepad Continue','archive',false)
  await p.close()

  const t=await open(true,'&preview=penumbra')
  assert.equal(await t.textContent('#previewTitle'),'Penumbra')
  await layout(t,'touch-linked')
  await t.keyboard.press('h')
  assert.match(await t.innerText('.columns'),/W A S D/)
  await t.keyboard.press('Escape')
  await t.click('#help')
  assert.match(await t.innerText('.columns'),/Mouse/)
  await t.click('#close')
  await t.tap('#help')
  assert.match(await t.innerText('#guideText'),/Stick to fly/)
  assert.ok(await t.locator('#detail').evaluate(el=>el.getBoundingClientRect().bottom<innerHeight))
  await shot(t,'touch-settings')
  await t.tap('#close')
  await t.tap('#from16')
  await state(t,'Touch extended from a Penumbra link','second',true,null)
  await t.tap('#help');await t.tap('#restart')
  await state(t,'Touch return to shared link','title',false,null)
  assert.equal(await t.textContent('#previewTitle'),'Penumbra')
  await t.tap('#preview')
  await state(t,'Touch shared flight','penumbra',true,null)
  await t.tap('#help');await t.tap('#restart')
  await state(t,'Touch leave Penumbra','title',false,null)
  await t.setViewportSize({width:568,height:320})
  await layout(t,'touch-landscape')
  await t.tap('#browse')
  await t.tap('[data-flight="ocean"]')
  await state(t,'Touch showcase','ocean',true,null)
  await t.tap('#help');await t.tap('#restart')
  await state(t,'Touch end preview','title',false,null)
  await t.reload({waitUntil:'domcontentloaded'})
  await t.waitForFunction(()=>!!window.lab)
  await t.tap('#enter')
  await state(t,'Begin campaign overrides the shared link','home-0',false,null)
  await t.close()
  assert.deepEqual(report.errors,[])
  report.passed=true
  console.log(report.cases.length+' title and flight checks passed')
}finally{
  await writeFile(join(out,'onboarding.json'),JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
