// Produce small responsive first-frame stills from the actual WebGL scene.
// They occupy the same window as the live world while shaders compile.
import {mkdir,writeFile} from 'node:fs/promises'
import {launch,openGame} from './browser.mjs'
import assert from 'node:assert/strict'
const folder=process.env.OUT||'assets'
await mkdir(folder,{recursive:true})
const browser=await launch()
try{
  const {p,errors}=await openGame(browser,{viewport:{width:864,height:486}})
  for(const [id,width,height] of [['wide',1696,954],['tall',742,1456],['square',1088,1088]]){
    await p.setViewportSize({width,height})
    const frame=await p.evaluate(()=>{
      lab.view.setQuality('cinematic')
      lab.render()
      return lab.renderer.domElement.toDataURL('image/webp',.878).split(',')[1]
    })
    assert.deepEqual(errors,[])
    const data=Buffer.from(frame,'base64')
    assert.equal(data.toString('ascii',8,12),'WEBP')
    await writeFile(folder+'/molt-'+id+'.webp',data)
    console.log(id,width,height,data.length)
  }
}finally{await browser.close()}
