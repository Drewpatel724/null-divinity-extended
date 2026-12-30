// Real DOM input and WebGL smoke checks without replacing the shared build.
// node tools/preview-ui.mjs    (OUT=/tmp/... for screenshots and JSON)
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile,mkdir,readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {launch,openGame} from './browser.mjs'

const folder=process.env.OUT||'/tmp/null-divinity-preview-ui'
await mkdir(folder,{recursive:true})
const bundle=await build({
  entryPoints:['src/main.ts'],outdir:folder,bundle:true,write:false,minify:true,target:'es2021',
  loader:{'.mesh':'binary','.frag':'text','.vert':'text','.glsl':'text','.mp3':'file','.webp':'file','.svg':'file','.woff2':'file'},
  define:{__TEST__:'true',__TRAFFIC__:'false'}
})
const helper=await build({stdin:{contents:`
  import {MorningPilot} from './tools/morning-pilot'
  import {Visor,visorCues} from './src/visor'
  const visor=new Visor()
  window.checkVisor=()=>{
    const {game,camera}=lab
    visor.update(game,camera,1/60)
    return {layers:visor.root.children.filter(m=>m.visible).map(m=>m.name),...visorCues(game)}
  }
  window.pilotToChoice=()=>{
    const g=lab.game,pilot=new MorningPilot()
    for(let frame=0;frame<60*120;frame++){
      pilot.tick(g,1/60)
      lab.tick(1/60,false)
      if(g.mission.phase===6&&g.mission.hint.includes('Keep time'))return frame/60
    }
    throw Error('Unreached decision '+g.mission.hint)
  }`,resolveDir:process.cwd()},bundle:true,write:false,minify:true,target:'es2021'})
const assets=new Map(bundle.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.contents]))
assets.set('/',(await readFile('index.html','utf8')).replace('<!--STYLE-->','<link rel="stylesheet" href="/main.css">').replace('<!--CODE-->','<script defer src="/main.js"></script>'))
const mime={css:'text/css',js:'text/javascript',woff2:'font/woff2',webp:'image/webp',mp3:'audio/mpeg'}
const server=createServer((req,res)=>{
  const url=req.url.split('?')[0],file=assets.get(url)
  res.writeHead(file?200:404,{'Content-Type':mime[url.split('.').pop()]||'text/html'})
  res.end(file)
})
await new Promise(y=>server.listen(0,'127.0.0.1',y))
const b=await launch()
const snapshots=[]
try{
  for(const phone of [true,false]){
    const label=phone?'touch':'keys'
    const viewport=phone?{width:320,height:640}:{width:1280,height:720}
    const {p,errors}=await openGame(b,{viewport,hasTouch:phone,isMobile:phone,reducedMotion:'reduce'},
      'http://127.0.0.1:'+server.address().port+'/?fixed&'+(phone?'chapter=18':'preview=archive'),()=>{
        localStorage.setItem('null-divinity.settings.v1',JSON.stringify({muted:true,detail:'performance',calm:false}))
        // Use a genuine older-format campaign bookmark for isolation checks.
        const route=['home-0','home-1','pelagos']
        localStorage.setItem('null-divinity.chapters.v1.pelpelshovesparumb',
          JSON.stringify({last:'pelagos',entries:route.map(at=>({at,families:0}))}))
      })
    p.setDefaultTimeout(60000)
    await p.addScriptTag({content:helper.outputFiles[0].text})
    await p.evaluate(async()=>{await document.fonts.ready})
    const choose=id=>phone?p.tap(id):p.click(id)
    const tick=(t=0,show=true)=>p.evaluate(([t,show])=>{
      lab.tick(t,show)
      if(!show)lab.hud.update(lab.game,lab.camera)
    },[t,show])
    const guide=async()=>{if(phone)await p.tap('#help');else await p.keyboard.press('p')}
    const save=()=>p.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.includes('.chapters.')))
    const state=()=>p.evaluate(()=>{
      const {game:g,controls:c,sound}=lab
      return {id:g.mission?.id,status:g.status,phase:g.mission?.phase,preview:g.journey.preview,
        selected:document.querySelector('#previewList').value,restart:document.querySelector('#restart').textContent,
        echo:g.journey.legacy.archiveEcho,age:g.age,lent:g.loan.owner,active:g.active,muted:sound.muted,
        time:g.now,pose:g.pos.toArray(),entry:sound.entry,help:c.hud.help,done:g.mission?.complete,
        sunrise:g.mission?.silence,mortal:g.mortal,aimAssist:g.aimAssist}
    })
    const shot=async name=>{
      const tag=label+'-'+name
      const result=await p.evaluate(()=>{
        const by=id=>document.querySelector(id)
        const visible=el=>el&&el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&el.getBoundingClientRect().height>0
        const overlaps=[],overflow=[]
        const selectors=lab.hud.help?['#previewList','#previewGo','#chapter','#loadChapter','#restart','#resume','#guideXR','#guideText','.preferences']:
          lab.game.active?['.objective','#hudbar','#tips','#chronos','#timeline','#powers','#glide','#chronoPad','#actPad','#aux','#transmission']:
            ['#enter','#continue','#hudbar','#preview','.identity']
        const boxes=selectors.filter(s=>visible(by(s))).map(s=>{
          const el=by(s),r=el.getBoundingClientRect()
          if(r.x<-.5||r.right>innerWidth+.5||(!lab.hud.help&&(r.y<-.5||r.bottom>innerHeight+.5))||el.scrollWidth>el.clientWidth+1)overflow.push(s)
          return [s,r]
        })
        for(const [a,r] of boxes)for(const [b,t] of boxes){
          if(a<b&&r.left<t.right&&t.left<r.right&&r.top<t.bottom&&t.top<r.bottom)overlaps.push(a+' '+b)
        }
        if(lab.hud.help){
          const list=by('#previewList')
          const style=getComputedStyle(list)
          const ctx=document.createElement('canvas').getContext('2d')
          ctx.font=style.font
          if(Array.from(list.options).some(option=>ctx.measureText(option.textContent).width+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight)+21>list.clientWidth))overflow.push('preview option')
          if(by('#veil').scrollWidth>innerWidth)overflow.push('guide width')
        }
        return {overlaps,overflow,prompt:by('#prompt').dataset.hint}
      })
      console.log(tag,result)
      snapshots.push({tag,...result,...await state()})
      await p.screenshot({path:folder+'/'+tag+'.png'})
    }
    const touch=await p.context().newCDPSession(p)
    const hold=async(key,selector,t)=>{
      if(phone){
        const r=await p.locator('[data-touch="'+selector+'"]').boundingBox()
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]})
      }else await p.keyboard.down(key)
      await tick(t,false)
      if(phone)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      else await p.keyboard.up(key)
    }
    const baseline=await save()
    assert.match(await p.innerText('#continue'),/Tidal Refuge/)
    assert.equal((await state()).selected,'archive')
    await shot('entry')
    if(phone)await p.tap('#preview')
    else await p.keyboard.press('Enter')
    await tick(.02)
    assert.equal((await state()).id,'archive')
    assert.equal((await state()).entry.area,9)
    const visor=await p.evaluate(()=>checkVisor())
    assert.ok(visor.layers.includes('Visor • pointer')&&visor.layers.includes('Visor • navigation'))
    await shot('archive')
    await hold('g','KeyG',13.98)
    assert.equal((await state()).phase,1)
    if(phone){
      assert.match(await p.getAttribute('#prompt','data-hint'),/×2/)
      await choose('[data-touch="KeyQ"]');await tick(.8,false);await choose('[data-touch="KeyQ"]')
    }else await p.keyboard.press('1')
    await tick(.8)
    assert.equal((await state()).age,0)
    await shot('grip')
    await hold('x','Mouse2',2.1)
    assert.equal((await state()).phase,2)
    if(phone)await choose('[data-touch="KeyF"]')
    else await p.keyboard.press('f')
    await tick(.1,false)
    if(phone)await choose('[data-touch="KeyE"]')
    else await p.keyboard.press('e')
    await tick(1.76)
    assert.equal((await state()).echo,true)
    assert.ok((await state()).lent)
    assert.deepEqual(await save(),baseline)
    await shot('echo')
    if(phone){
      await p.setViewportSize({width:640,height:320})
      await shot('landscape')
      await p.setViewportSize(viewport)
    }
    await guide()
    assert.equal((await state()).restart,'End preview')
    assert.equal((await state()).selected,'archive')
    await p.locator('#restart').scrollIntoViewIfNeeded()
    await shot('pause')
    await choose('#restart')
    await tick()
    assert.equal((await state()).status,0)
    assert.deepEqual(await save(),baseline)
    await shot('returned')
    if(!phone){
      await p.keyboard.press('y')
      await tick(.05,false)
      assert.equal((await state()).id,'archive')
      await guide()
      await p.focus('#previewList')
      await p.keyboard.press('m')
      assert.equal((await state()).muted,true)
      await p.keyboard.press('Escape')
      assert.equal((await state()).help,false)
      await guide()
      assert.equal((await state()).selected,'archive')
      await choose('#restart')
      await tick()
      assert.equal((await state()).status,0)
    }
    await choose('#continue')
    await tick(2.1)
    const flight=await state()
    assert.equal(flight.id,'pelagos')
    assert.equal(flight.preview,false)
    const before=await save()
    await guide()
    await p.selectOption('#previewList','morning')
    await choose('#previewGo')
    await tick(.4)
    assert.equal((await state()).id,'morning')
    await p.evaluate(()=>pilotToChoice())
    await tick(.15)
    await shot('choice')
    await hold(phone?'e':'x',phone?'KeyE':'Mouse2',3.8)
    await tick(97)
    const sunrise=await state()
    assert.equal(sunrise.done,true)
    assert.equal(sunrise.sunrise,true)
    assert.equal(sunrise.mortal,phone)
    assert.deepEqual(await save(),before)
    const silent=await p.evaluate(()=>checkVisor())
    assert.equal(silent.caption+silent.prompt+silent.title,'')
    assert.ok(!silent.layers.some(s=>/pointer|navigation|transmission|flight guide|range|bearing/.test(s)))
    await shot('sunrise')
    await guide()
    assert.equal((await state()).restart,'Return to flight')
    assert.equal((await state()).selected,'morning')
    await p.check('#calm')
    await p.locator('#restart').scrollIntoViewIfNeeded()
    await shot('resume')
    await choose('#previewGo')
    await tick(.2)
    assert.equal((await state()).phase,0)
    assert.equal((await state()).sunrise,false)
    await guide()
    await choose('#restart')
    const restored=await state()
    assert.deepEqual(restored.pose,flight.pose)
    assert.equal(restored.time,flight.time)
    assert.equal(restored.entry.area,1)
    assert.equal(restored.entry.opening,false)
    assert.equal(await p.evaluate(()=>lab.game.motion),0)
    assert.equal(restored.muted,true)
    await tick(.2)
    assert.deepEqual(await save(),before)
    await shot('flight')
    await p.evaluate(()=>{
      const buttons=Array.from({length:16},()=>({pressed:false,value:0}))
      const pad={mapping:'standard',connected:true,index:0,id:'UI test',axes:[0,0,0,0],buttons}
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad],configurable:true})
      window.button=i=>{
        buttons[i].pressed=true;lab.controls.poll(.016)
        buttons[i].pressed=false;lab.controls.poll(.016)
      }
      window.disconnect=()=>{pad.connected=false;lab.controls.poll(.016)}
    })
    const pad=i=>p.evaluate(i=>button(i),i)
    if(phone){
      // The same HUD switch hides both the touch stick and pause button.
      // Neither case can depend on the controller to bring them back.
      for(const unplug of [false,true]){
        await pad(13);await tick(.016,false)
        assert.equal(await p.isVisible('#help'),false)
        assert.equal(await p.isVisible('#glide'),false)
        if(unplug)await p.evaluate(()=>disconnect())
        else{
          await p.touchscreen.tap(160,320)
          await p.evaluate(()=>lab.controls.poll(.016))
        }
        await tick(.016,false)
        assert.ok(await p.isVisible('#help'))
        assert.ok(await p.isVisible('#glide'))
        await guide()
        assert.ok((await state()).help)
        await choose('#resume')
        assert.ok((await state()).active)
      }
      assert.deepEqual(await save(),before)
    }else{
      await pad(9);await pad(15)
      assert.equal((await state()).selected,'penumbra')
      await pad(15)
      assert.equal((await state()).selected,'second')
      await pad(3);await tick(.3)
      assert.equal((await state()).id,'second')
      await shot('pad')
      await p.setViewportSize({width:320,height:640})
      await pad(9);await pad(14)
      assert.equal((await state()).selected,'penumbra')
      await pad(14)
      await shot('pad-guide')
      assert.equal((await state()).selected,'morning')
      await pad(3);await tick(.2)
      assert.equal((await state()).id,'morning')
      await shot('pad-small')
      await pad(9);await pad(1);await tick(.2)
      assert.equal((await state()).id,'pelagos')
      const lost=await p.evaluate(()=>{
        window.lose=lab.renderer.getContext().getExtension('WEBGL_lose_context')
        lose?.loseContext()
        return !!lose
      })
      if(lost){
        await p.waitForSelector('.recovering')
        assert.ok(await p.isDisabled('#previewGo'))
        await p.evaluate(()=>lose.restoreContext())
        await p.waitForSelector('.recovering',{state:'detached'})
        assert.equal((await state()).help,true)
        await pad(9);await tick(.1)
        assert.equal((await state()).id,'pelagos')
        assert.equal((await state()).active,true)
        console.log('Graphics restored')
      }
    }
    assert.deepEqual(errors,[])
    await p.close()
  }
  assert.deepEqual(snapshots.filter(s=>s.overlaps.length||s.overflow.length),[])
  console.log(snapshots.length+' UI checks passed')
}finally{
  await writeFile(folder+'/results.json',JSON.stringify(snapshots,null,2))
  await b.close()
  server.close()
}
