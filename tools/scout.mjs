// Capture ordinary input, with the HUD available for clarity checks.
// Example: node tools/scout.mjs second 0,1,2,3,4,5,6,8
import {launch,openGame} from './browser.mjs'
import {build} from 'esbuild'
import {writeFile,mkdir} from 'node:fs/promises'
const [id='second',list='0,1,2,3,5,7,9,11,14,17,20,22,25,27']=process.argv.slice(2)
if(!['second','ocean','archive','eater','morning'].includes(id))throw Error('Unknown chapter')
const env=process.env, width=Number(env.WIDTH||960),height=Number(env.HEIGHT||Math.round(width*9/16))
const dir=env.OUT||'artifacts/scout/'+id
const url=env.TEST_URL||'http://127.0.0.1:4173/?fixed&preview='+id
const pilot=env.PILOT||'./tools/'+id+'-pilot'
const mode=env.MODE||'cinematic'
const frames=list.split(',').map(v=>Math.round(+v*60)).sort((a,b)=>a-b)
await mkdir(dir,{recursive:true})
const b=await launch()
try{
  const {p,errors}=await openGame(b,{viewport:{width,height}},url)
  const r=await build({stdin:{contents:"import {createPilot} from '"+pilot+"';window.createPilot=createPilot",resolveDir:process.cwd()},bundle:true,write:false,minify:true})
  await p.addScriptTag({content:r.outputFiles[0].text})
  await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'})
  const device=await p.evaluate(async({mode,ui})=>{
    await document.fonts.ready
    const l=window.lab
    l.view.setQuality(mode)
    l.sound.muted=true
    l.controls.start(false)
    l.hud.hidden=!ui
    const g=l.game, m=g.mission, controls=window.createPilot(m)
    let i=0
    window.at=(n,ui,variant)=>{
      while(i<n){
        if(g.mission===m)controls.tick(g,1/60)
        l.tick(1/60,false);l.dispatch()
        i++
      }
      const t=performance.now()
      l.render()
      if(variant){
        window.variant=variant
        l.render()
      }
      const image=ui?null:l.renderer.domElement.toDataURL('image/jpeg',.975).split(',')[1]
      const d=performance.now()-t
      return {id:g.mission?.id,phase:g.mission?.phase,t:+(i/60).toFixed(2),task:g.mission?.task,hint:g.mission?.hint,
        xyz:g.pos.toArray().map(n=>+n.toFixed(2)),angle:[g.yaw,g.pitch].map(x=>+x.toFixed(2)),ms:Math.round(d),
        calls:l.renderer.info.render.calls,tri:l.renderer.info.render.triangles,
        textures:l.renderer.info.memory.textures,geometry:l.renderer.info.memory.geometries,image}
    }
    const gl=l.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
    return [gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),l.game.mission?.id,l.view.width,l.view.height]
  },{mode,ui:!!env.UI})
  if(env.INSPECT)await p.addScriptTag({path:env.INSPECT})
  console.log(device)
  for(const n of frames){
    const {image,...data}=await p.evaluate(([n,ui,variant])=>window.at(n,ui,variant),[n,!!env.UI,env.INSPECT?n:0])
    if(errors.length)throw Error(errors.join('\n').slice(0,6000))
    console.log(JSON.stringify(data))
    const bytes=image?Buffer.from(image,'base64'):await p.screenshot({type:'jpeg',quality:96})
    await writeFile(dir+'/'+String(n).padStart(5,'0')+'.jpg',bytes)
  }
}finally{await b.close()}
