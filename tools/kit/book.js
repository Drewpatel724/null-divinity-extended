(()=>{
  const select=document.getElementById('contents')
  const links=[...document.querySelectorAll('.sidebar .desktop a')]
  const sections=links.map(link=>document.getElementById(link.hash.slice(1)))
  const reveal=()=>{
    const n=document.getElementById(location.hash.slice(1))
    const box=n?.closest('details')
    if(box&&!box.open){box.open=true;n.scrollIntoView()}
  }
  reveal()
  window.addEventListener('hashchange',reveal)
  select.addEventListener('change',()=>{
    const el=document.getElementById(select.value)
    if(el.nodeName==='DETAILS')el.open=true
    history.pushState(null,'','#'+select.value)
    el.scrollIntoView()
  })
  for(const [i,a] of links.entries())a.addEventListener('click',()=>{
    if(sections[i].nodeName==='DETAILS')sections[i].open=true
  })
  let latest=-1,busy=false
  const update=()=>{
    busy=false
    let index=0
    for(let i=sections.length-1;i>0;i--){
      if(sections[i].getBoundingClientRect().top<Math.max(126,innerHeight*.20)){
        index=i;break
      }
    }
    if(latest===index)return
    latest=index
    select.value=sections[index].id
    links.forEach((a,i)=>a.setAttribute('aria-current',String(i===index)))
    const nav=document.querySelector('.sidebar')
    const l=links[index]
    if(l.offsetParent&&document.activeElement!==select){
      const top=l.offsetTop-nav.scrollTop
      if(top<0||top>nav.clientHeight-l.offsetHeight)nav.scrollTop=l.offsetTop-.4*nav.clientHeight
    }
  }
  const schedule=()=>{if(!busy){busy=true;requestAnimationFrame(update)}}
  addEventListener('scroll',schedule,{passive:true})
  addEventListener('resize',schedule)
  update()
  for(const b of document.querySelectorAll('.pacing button')){
    b.addEventListener('click',()=>{
      const box=b.closest('.pacing')
      const key=b.dataset.mode
      for(const el of box.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===b))
      for(const row of box.querySelectorAll('.sample')){
        const ms=Number(row.dataset[key])
        row.querySelector('i').style.setProperty('--value',String(100*ms/(1000/60))+'%')
        row.querySelector('b').textContent=ms.toFixed(2)+' ms'
      }
      box.querySelector('[role=status]').textContent=b.textContent+' GPU timings selected.'
    })
  }
})()
