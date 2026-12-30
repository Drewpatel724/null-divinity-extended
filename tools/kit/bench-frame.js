// Only ever runs in the offline benchmark frame. Its origin has no game saves.
;(()=>{
  const setup=window.flightOptions
  const tell=(type,extra={})=>parent.postMessage({id:setup.id,type,...extra},'*')
  let failed=false
  const fail=err=>{
    if(!failed)tell('failed',{error:String(err?.message||err).slice(0,300)})
    failed=true
  }
  window.addEventListener('error',e=>fail(e.error||e.message))
  window.addEventListener('unhandledrejection',e=>fail(e.reason))
  async function start(){
    for(let i=0;!window.lab&&i<1200;i++){
      if(document.querySelector('#boot.failure'))throw Error('Enable WebGL 2 and hardware acceleration in this browser.')
      await new Promise(r=>setTimeout(r,50))
    }
    if(!window.lab)throw Error('WebGL 2 did not start in time. Check the browser graphics settings.')
    const lab=window.lab
    if(lab.game.active)throw Error('This flight has already started.')
    // Set the same selection as ?preview=... on the diagnostic server.
    lab.controls.sampler=setup.scene
    const device=window.board(setup.mode)
    if(device.id!==setup.scene)throw Error('The preview did not enter the selected chapter.')
    const gl=lab.renderer.getContext()
    lab.renderer.domElement.addEventListener('webglcontextlost',()=>fail('The graphics context was interrupted.'))
    tell('running',{device})
    const result=await window.cameraFlight.run({
      at:setup.at,steps:setup.steps,warmup:setup.warmup,adapt:setup.mode==='auto'
    })
    if(gl.getError()||gl.isContextLost())throw Error('WebGL reported an error. Choose a smaller resolution and retry.')
    if(failed)return
    // Reading the last image is intentionally outside the GPU timing window.
    const last=lab.renderer.domElement.toDataURL('image/jpeg',.92)
    if(!last.startsWith('data:image/jpeg;base64,'))throw Error('Could not read back the final frame.')
    tell('result',{result,last})
  }
  start().catch(fail)
})()
