// Inspect a deterministic flight locally. Read the framebuffer on selected
// frames only. Does not drive the camera or change the simulation.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {basename,join} from 'node:path'
import {build} from 'esbuild'
import {launch,openGame} from '../browser.mjs'
const {OUT='artifacts/penumbra',DRAWS='2',TEST_OUTPUT='test-web',WIDTH='800',ID='penumbra',TAKE='',
       PICK='0.0167,2,10,19,23,36,43.3,56,68.6,70,82,91,103,113,119',QUALITY='cinematic',SHOW_HUD='0'}=process.env
await mkdir(OUT,{recursive:true})
const src=TAKE|| (ID==='penumbra'?'penumbra-pilot':ID==='morning'?'morning-pilot':ID+'-reveal')
if(!/^[a-z0-9-\/]+$/.test(src)||!/^[a-zA-Z]+$/.test(process.env.PILOT||'default'))throw Error('invalid controller name')
const r=await build({stdin:{contents:`import {${process.env.PILOT||'createPilot'} as run} from './tools/${src}';window.controller=run`,resolveDir:process.cwd(),loader:'ts'},
   minify:true,bundle:true,platform:'browser',write:false})
const b=await launch()
const input=PICK.split(',').map(Number).sort((a,b)=>a-b)
try{
 const viewport={width:Number(WIDTH),height:Math.round(Number(WIDTH)*9/16)}
 const p=await b.newPage({viewport})
 p.setDefaultNavigationTimeout(145000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-1300))}})
 await p.route('**/*',async r=>{
  const name=basename(new URL(r.request().url()).pathname)||'index.html'
  const contentType=({css:'text/css',js:'application/javascript',webp:'image/webp',html:'text/html',woff2:'font/woff2'})[name.split('.').pop()]
  try{await r.fulfill({body:await readFile(join(TEST_OUTPUT,name)),contentType})}
  catch{await r.fulfill({status:404,body:'not in the game'})}
 })
 await p.goto('http://null.local/?fixed&preview='+ID)
 await p.waitForFunction(()=>window.lab||document.querySelector('#boot')?.classList.contains('failure'),null,{timeout:110000})
 if(errors.length)throw Error(errors[0])
 await p.addScriptTag({content:r.outputFiles[0].text})
 await p.evaluate(([detail,hud])=>{
  const l=window.lab
  l.sound.muted=true;l.sound.prime=()=>{}
  l.controls.start(false);l.hud.hidden=!hud;l.view.setQuality(detail)
  const g=l.game,controller=window.controller(g.mission)
  let j=0
  window.roll=(t,prime)=>{
   const target=Math.round(t*60)
   for(;j<target;){
    controller.tick(g,1/60)
    l.tick(1/60,false);l.dispatch();j++
    if(j<target&&(j>=target-prime||g.mission?.last?.step===1&&(j%6===0||j%60===1)||
      g.mission?.last?.step===2&&g.mission.last.time<=.025))l.render()
   }
   l.render()
   const gl=l.renderer.getContext(),m=g.mission
   if(gl.getError()||gl.isContextLost()||!m)throw Error('Frame '+target+' invalid')
   return {t,j,h:g.mission?.hint,x:g.pos.toArray().map(v=>v.toFixed(1)),dir:g.forward.toArray().map(v=>v.toFixed(3)),
     phase:m.phase,calls:l.renderer.info.render.calls,tris:l.renderer.info.render.triangles,
     data:l.renderer.domElement.toDataURL('image/jpeg',.975).split(',')[1]}
  }
 },[QUALITY,SHOW_HUD==='1'])
 const stats=[]
 for(const t of input){
  const {data,...meta}=await p.evaluate(([t,d])=>window.roll(t,d),[t,Number(DRAWS)])
  if(errors.length)throw Error(errors.join('\n'))
  if(SHOW_HUD==='1')await p.screenshot({path:join(OUT,t+'.png')})
  else await writeFile(join(OUT,t+'.jpg'),Buffer.from(data,'base64'))
  stats.push(meta)
  console.log(t,meta.phase,meta.h,meta.tris)
 }
 await writeFile(join(OUT,ID+'-frames.json'),JSON.stringify(stats,null,2))
}finally{await b.close()}
