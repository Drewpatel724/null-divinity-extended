// Exercise the game WebXR compositor in software. These are stereo readbacks
// from an emulated device, not physical headset performance or comfort data.
import {build} from 'esbuild'
import {launch,openGame} from './browser.mjs'
import {xrLab,readEyes} from './xr-lab.mjs'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const root=process.env.TEST_URL||'http://127.0.0.1:4173/'
const out=process.env.OUT||'artifacts/expansion-xr'
const pilot=(await build({stdin:{contents:"import {operator} from './tools/reveal/flight';window.takePilot=operator",resolveDir:process.cwd()},
  bundle:true,write:false,platform:'browser',format:'iife',plugins:[{name:'pilot-math',setup(api){
    api.onResolve({filter:/^three$/},()=>({path:resolve('tools/full-flight-math.ts')}))
  }}]})).outputFiles[0].text
const cuts=JSON.parse(await readFile('tools/reveal/cuts.json','utf8'))
await mkdir(out,{recursive:true})
const b=await launch()
const report={passed:false,browser:b.version(),method:'Emulated tracking, WebXR session and input. Real WebGL 2 stereo rendering.',
  perEye:480,separationMm:64,errors:[],warnings:[],scenes:[],frames:[]}
try{
  const address=new URL('?fixed&chapter=16',root)
  const {p,errors}=await openGame(b,{viewport:{width:1024,height:720}},address.href,xrLab)
  report.errors=errors
  p.setDefaultTimeout(110000)
  p.on('console',m=>{if(m.type()==='warning')report.warnings.push(m.text().slice(0,240))})
  const script=await p.request.get(new URL('main.js',root).href)
  report.js=createHash('sha256').update(await script.body()).digest('hex')
  await p.addScriptTag({content:pilot})
  await p.evaluate(perEye=>{xrtest.deny=false;xrtest.dimension=perEye},report.perEye)
  const drive=(dt=0,keys=[])=>p.evaluate(([dt,keys])=>{
    xrtest.drive(dt,keys)
    const g=lab.game,m=g.mission
    return {active:g.active,linked:lab.view.linked,immersive:lab.controls.immersive,spatial:!!g.spatial,
      t:g.now,world:g.world,id:m?.id,mode:g.mode,phase:m?.phase,mortal:g.mortal,
      owner:g.loan.owner,local:g.loan.clock(g.loan.owner||'aster'),reply:g.journey.legacy.waved,
      reading:g.spatial?.reading,pulses:xrtest.pulses.length,gl:lab.renderer.getContext().getError()}
  },[dt,keys])
  async function enter(id,selector){
    await p.click(selector)
    await p.waitForFunction(()=>xrtest.session?.cb&&!xrtest.session.done)
    const n=await drive()
    assert(n.active&&n.immersive&&n.spatial&&n.linked,JSON.stringify(n))
    assert.equal(n.id,id);assert.equal(n.gl,0)
    return n
  }
  async function snap(name,state){
    const data=await readEyes(p,join(out,name+'.jpg'))
    report.frames.push({name,...data,...state})
    console.log('Eyes',name,state.id,state.phase,state.mode,data.difference.toFixed(2))
    assert.equal(state.gl,0)
    assert(state.active&&state.linked)
  }
  async function leave(id){
    const x=await p.evaluate(async()=>{
      await xrtest.session.end()
      lab.render()
      return [lab.view.linked,!!lab.game.spatial,lab.hud.help,lab.game.active,
        lab.headset.presenting,lab.game.mission?.id,lab.renderer.getContext().getError()]
    })
    assert.deepEqual(x,[false,false,true,false,false,id,0])
  }
  const fold=await enter('second','#enterXR')
  assert(!fold.reply)
  await drive(.12)
  const freeze=await drive(.042,['KeyF'])
  assert.equal(freeze.mode,1)
  assert.equal(freeze.phase,1)
  const window=await drive(1.17)
  assert.equal(freeze.world,window.world)
  assert(window.local>freeze.local+1)
  const reply=await drive(.037,['KeyE'])
  assert(reply.reply)
  await snap('16-reply',await drive(1.43))
  const old=await p.evaluate(()=>{
    const old=xrtest.controller[0]
    xrtest.controller[0]=[.06847,.02310,-.32131,1.12317,.35561,-1.40517]
    return old
  })
  const dial=await drive(.63)
  assert(dial.reading&&dial.reply&&dial.mode===1)
  await snap('16-local-time',dial)
  await p.evaluate(old=>{xrtest.controller[0]=old},old)
  const closed=await drive(.06)
  assert(!closed.reading)
  await leave('second')
  report.reply={freeze,window,reply}
  // Fly to the edit's reference pose using the normal simulation pilot.
  // Enter the visor via the pause guide, then use tracked controllers only.
  for(const index of [2,7,14,18,20,24]){
    const cut=cuts[index-1]
    const {id,still}=cut
    await p.selectOption('#previewList',id)
    await p.click('#previewGo')
    const key=await p.evaluate(n=>{
      const g=lab.game,m=g.mission,pilot=window.takePilot(g)
      if(!g.journey.preview||!g.active)throw Error('Expected a running preview')
      for(let i=0;i<n;i++){
        pilot.tick(g,1/60)
        lab.tick(1/60,false)
        lab.dispatch()
        if(g.mission!==m)throw Error('Pilot missed the scene')
      }
      lab.render()
      xrtest.yaw=0;xrtest.pitch=g.pitch;xrtest.roll=0;xrtest.x=0
      return {id:m.id,mode:g.mode,world:g.world,age:g.age,phase:m.phase,mortal:g.mortal,owner:g.loan.owner}
    },still)
    assert.equal(key.id,id)
    await p.keyboard.press('p')
    const state=await enter(id,'#guideXR')
    assert.equal(state.phase,key.phase)
    assert.equal(state.mortal,key.mortal)
    assert.equal(state.mode,key.mode)
    assert.equal(state.owner,key.owner)
    assert.equal(state.world,key.world)
    const label=String(index).padStart(2,'0')+'-'+id
    await snap(label,state)
    await p.evaluate(()=>{xrtest.yaw+=.152;xrtest.x+=.062;xrtest.roll=.078})
    const turned=await drive(.045)
    await snap(label+'-turn',turned)
    assert(turned.t>state.t)
    if(key.mode===1&&key.owner){
      assert.equal(turned.world,state.world)
      assert(turned.local>state.local)
    }
    if(key.mortal){
      const after=await drive(.04,['KeyF'])
      assert(after.mortal&&after.world>turned.world&&after.mode===0)
      report.postChoice=after
    }
    await leave(id)
    report.scenes.push({cut:index,frame:still,key})
  }
  assert(report.postChoice?.mortal)
  assert.deepEqual(errors,[])
  assert.deepEqual(report.warnings,[])
  assert.equal(report.frames.length,14)
  report.passed=true
  console.log('PASS',report.scenes.length,'flight poses,',report.frames.length,'stereo readbacks')
}finally{
  await b.close()
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
