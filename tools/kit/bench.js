
// Local measurements are created only after activation. The L4 data is the
// reported reference table. Neither measurements nor GPU names leave the page.
;(()=>{
  const $=key=>document.getElementById(key)
  const format=n=>Number.isFinite(n)?n.toFixed(2):'—'
  const inputs=[...$('settings').querySelectorAll('select')]
  let active=null,queued=[],results=[],options=null,token=0,source='',clock=0
  const timed=()=>active!==null
  const view=$('view')
  const cover=$('still').src,alt=$('still').alt
  let showL4=false
  function restoreCover(){
    $('still').src=cover
    $('still').alt=alt
    $('still').removeAttribute('data-frame')
    $('slate').querySelector('span').textContent='Reference still  /  17'
    $('slate').querySelector('strong').textContent='The Ocean Above'
    $('slate').classList.remove('slating')
    $('still').classList.remove('slating')
  }
  function recordLast(last,scene,end){
    if(typeof last!=='string'||!last.startsWith('data:image/jpeg;base64,'))throw Error('Missing last frame.')
    $('still').src=last
    $('still').alt='Final measured frame of '+scene.short
    $('still').setAttribute('data-frame',String(end))
    $('slate').querySelector('span').textContent='Local frame '+end+'  /  '+scene.chapter
    $('slate').querySelector('strong').textContent=scene.short
    $('still').classList.add('slating')
    $('slate').classList.add('slating')
    $('still').hidden=false
    $('slate').hidden=false
  }
  function src(){
    if(!source)source=new TextDecoder().decode(Uint8Array.from(atob(flight),ch=>ch.charCodeAt(0)))
    return source
  }
  record.scenes.forEach(s=>$('scene').add(new Option(s.chapter+' · '+s.short,String(s.shot))))
  function status(message,error=false){
    $('status').textContent=message
    $('status').toggleAttribute('data-error',error)
  }
  function add(title,size,fps,p95,worst,gpu,cold){
    const row=$('results').insertRow()
    for(const text of [title,size,...[fps,p95,worst,gpu,cold].map(format)])row.insertCell().textContent=text
  }
  const localTitle=()=>'Local · '+$('mode').selectedOptions[0].textContent+' · '+options.steps+' callbacks'
  function displayRows(){
    const reference=$('reference')
    reference.hidden=!results.length||options?.mode==='performance'
    reference.textContent=showL4?'Show local results':'Show L4 reference'
    $('kind').textContent=showL4?'Voyager · NVIDIA L4 · 1080p':localTitle()
    $('results').replaceChildren()
    for(const row of results){
      if(showL4){
        const r=record.scenes.find(s=>s.shot===row.shot).reference[options.mode]
        add(row.scene,'1920 × 1080',r.fps,r.p95,r.worst,r.gpu95,r.cold)
      }else add(row.scene,row.size,row.fps,row.ms.p95,row.ms.worst,row.gpu?.p95,row.cold)
    }
    $('context').textContent=showL4?'Voyager reference. All scenes used 1920 × 1080 with 35 warm-up frames and 240 timed callbacks. The image above and any saved JSON remain local results.':
      (options.steps<240?'Short timing check. Choose Full for a longer measurement. ':'')+
      'Save JSON before changing options. The file contains the reported GPU and browser, run settings, per-scene timings and sampled rendering statistics.'
  }
  $('reference').onclick=()=>{
    if(timed()||!results.length||options.mode==='performance')return
    showL4=!showL4
    displayRows()
  }
  function reference(){
    if(timed())return
    results=[]
    restoreCover()
    showL4=false
    $('reference').hidden=true
    $('download').disabled=true
    $('results').replaceChildren()
    $('device').textContent='WebGL 2 with hardware acceleration recommended.'
    $('meter').style.width='0'
    $('progress').textContent=''
    const mode=$('mode').value
    status('Ready to fly')
    if(mode==='performance'){
      $('kind').textContent='Performance · No reference'
      $('context').textContent='Run a flight for local readings. The L4 reference covers Auto and Cinematic.'
      return
    }
    const selected=$('scene').value
    $('kind').textContent='Voyager reference · L4 · '+(mode==='auto'?'Auto':'Cinematic')
    for(const scene of record.scenes){
      if(selected!=='all'&&selected!==String(scene.shot))continue
      const r=scene.reference[mode]
      add(scene.short,'1920 × 1080',r.fps,r.p95,r.worst,r.gpu95,r.cold)
    }
    $('context').textContent='Reference only. Headless Chromium 161, 35 warm-up frames and 240 timed callbacks per scene. Run the flight to replace these values with local measurements. Times are in milliseconds.'
  }
  function fit(){
    if(!active)return
    active.frame.style.transform='scale('+(view.getBoundingClientRect().width/options.width)+')'
  }
  function finished(message,failed=false){
    stopFrame()
    queued=[]
    inputs.forEach(n=>n.disabled=false)
    $('stop').hidden=true
    $('start').hidden=false
    $('download').disabled=!results.length
    $('still').hidden=false
    $('slate').hidden=false
    status(message,failed)
    if(failed&&!results.length)$('progress').textContent=''
    if(results.length)displayRows()
    else $('context').textContent='No local measurements saved. You can restart with a smaller image size or a shorter run.'
  }
  function stopFrame(){
    clearTimeout(clock)
    if(active){
      const was=active
      active=null
      was.frame.remove()
    }
  }
  function enter(){
    if(!queued.length){
      const same=results.length===1
      finished('Complete · '+results.length+(same?' scene':' scenes'))
      $('start').textContent='Run again  →'
      return
    }
    const scene=queued.shift()
    const frame=document.createElement('iframe')
    frame.title='Benchmark playback · '+scene.short
    frame.tabIndex=-1
    frame.setAttribute('sandbox','allow-scripts')
    frame.width=options.width
    frame.height=options.height
    frame.style.width=frame.width+'px'
    frame.style.height=frame.height+'px'
    frame.setAttribute('scrolling','no')
    const id=++token
    active={frame,scene,id}
    $('still').hidden=false
    $('slate').hidden=false
    $('still').classList.add('slating')
    $('slate').classList.add('slating')
    status('Preparing · '+scene.short)
    $('progress').textContent=(results.length+1)+' / '+options.count
    const run={...options,id,scene:scene.id,at:scene.start}
    // Content is a local build of the test renderer. The sandbox denies
    // storage and frame navigation. The child CSP also blocks network I/O.
    frame.srcdoc=src().replace('__FLIGHT_OPTIONS__',()=>JSON.stringify(run))
    fit()
    view.prepend(frame)
    clock=setTimeout(()=>{
      if(active?.id===id)finished('Flight timed out. Try a smaller image size.',true)
    },9*60*1000)
  }
  function measured(row,last){
    const {device:d,points}=row
    if(d.id!==active.scene.id||d.mode!==options.mode||row.at!==active.scene.start||
       !Number.isFinite(row.fps)||row.fps<=0||!row.ms||!row.submit||!points?.length||
       row.ms.n!==options.steps||row.warmup!==options.warmup||row.steps!==options.steps)
      throw Error('Incomplete timing result. Run the scene again.')
    const sizes=[d,...points]
    const byArea=[...sizes].sort((a,b)=>a.w*a.h-b.w*b.h)
    const label=p=>p.w+' × '+p.h
    const lo=label(byArea[0]),hi=label(byArea[byArea.length-1])
    const title=active.scene.short
    const size=lo===hi?lo:lo+' – '+hi
    recordLast(last,active.scene,points[points.length-1].frame)
    results.push({scene:title,size,shot:active.scene.shot,...row})
    add(title,size,row.fps,row.ms.p95,row.ms.worst,row.gpu?.p95,row.cold)
    $('meter').style.width=(100*results.length/options.count)+'%'
    stopFrame()
    enter()
  }
  window.addEventListener('message',event=>{
    if(!active||event.source!==active.frame.contentWindow||event.data?.id!==active.id)return
    const {device,type,error,result}=event.data
    if(type==='failed')finished(error||'This browser could not run WebGL 2.',true)
    else if(type==='running'){
      $('still').hidden=true
      $('slate').hidden=true
      const software=/swiftshader|llvmpipe|software/i.test(device.card)
      $('device').textContent=(software?'Software rendering · ':'Browser reports · ')+device.card
      status('Measuring · '+active.scene.short)
    }else if(type==='result'){
      try{measured(result,event.data.last)}catch(e){finished(e.message,true)}
    }
  })
  $('settings').addEventListener('submit',e=>{
    e.preventDefault()
    if(timed())return
    const pick=$('scene').value,steps=+$('length').value
    queued=record.scenes.filter(s=>pick==='all'||String(s.shot)===pick)
    const width=+$('resolution').value
    options={mode:$('mode').value,width,height:width*9/16,count:queued.length,steps,warmup:steps===240?35:steps===60?12:3}
    showL4=false
    $('reference').hidden=true
    $('kind').textContent=localTitle()
    $('context').textContent='Waiting for a complete scene. Cold shows the first draw. The warm-up is excluded from mean FPS.'
    $('device').textContent='Starting isolated WebGL 2 preview…'
    results=[]
    $('results').replaceChildren()
    $('meter').style.width='0'
    $('start').hidden=true
    $('stop').hidden=false
    $('download').disabled=true
    inputs.forEach(n=>n.disabled=true)
    if(view.getBoundingClientRect().bottom>innerHeight||view.getBoundingClientRect().top<0)
      view.scrollIntoView({block:'start',behavior:'instant'})
    $('stop').focus({preventScroll:true})
    try{enter()}catch(err){finished(err.message,true)}
  })
  $('download').addEventListener('click',()=>{
    if(!results.length||timed())return
    const data={title:'NULL//DIVINITY · Local flight benchmark',version:1,diagnostic:record.diagnostic,recorder:record.recorder,
      options,complete:results.length===options.count,results}
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=url
    a.download='null-divinity-'+options.mode+'-'+options.width+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),5000)
  })
  $('stop').onclick=()=>finished('Stopped · '+results.length+' completed')
  inputs.forEach(el=>el.addEventListener('change',reference))
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&timed())finished('Stopped when tab was hidden. Run again in the foreground.',true)
  })
  window.addEventListener('resize',fit)
  reference()
})()
