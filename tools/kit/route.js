(()=>{
  const group=document.getElementById('flight-reader')
  if(!group)return
  const items=[...group.querySelectorAll('.readback figure')]
  const pick=group.querySelector('select')
  const count=document.getElementById('shot-no')
  const viewport=group.querySelector('.readback')
  let i=0
  function show(index){
    items[i].hidden=true
    i=(index+items.length)%items.length
    const next=items[i].querySelector('img')
    next.loading='eager'
    items[i].hidden=false
    pick.value=String(i)
    count.textContent=String(i+1).padStart(2,'0')+' / '+items.length
    count.setAttribute('aria-label',count.textContent+' · '+pick.selectedOptions[0].textContent)
  }
  pick.addEventListener('change',()=>show(Number(pick.value)))
  document.getElementById('earlier').onclick=()=>show(i-1)
  document.getElementById('later').onclick=()=>show(i+1)
  viewport.addEventListener('keydown',event=>{
    if(['ArrowRight','ArrowLeft','End','Home'].includes(event.key)){
      event.preventDefault()
      show(event.key==='End'?items.length-1:event.key==='Home'?0:i+(event.key==='ArrowRight'?1:-1))
    }
  })
  let touch=null
  viewport.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch')touch=[event.clientX,event.clientY]
  })
  viewport.addEventListener('pointercancel',()=>{touch=null})
  viewport.addEventListener('pointerup',event=>{
    if(touch){
      const [x,y]=touch
      touch=null
      const dx=event.clientX-x
      if(Math.abs(dx)>52&&Math.abs(dx)>2*Math.abs(event.clientY-y))show(i+(dx<0?1:-1))
    }
  })
  show(0)
})()

;(()=>{
  const shore=document.getElementById('shore')
  if(!shore)return
  const pick=shore.querySelector('select')
  const clock=shore.querySelector('time')
  const pairs=Array.from(shore.querySelectorAll('.shore-pair'))
  const status=shore.querySelector('[role=status]')
  function choose(index,side=0,focus=false,announce=true){
    pairs.forEach((p,i)=>{p.hidden=i!==index})
    const pair=pairs[index]
    clock.textContent=pair.dataset.time
    const buttons=pair.querySelectorAll('button')
    const views=pair.querySelectorAll('figure')
    buttons.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===side))
      views[i].querySelector('img').loading='eager'
      views[i].hidden=i!==side
    })
    if(focus)buttons[side].focus({preventScroll:true})
    if(announce)status.textContent=buttons[side].textContent+'. '+views[side].querySelector('figcaption').textContent
  }
  pairs.forEach((p,i)=>{
    p.querySelectorAll('button').forEach((b,side)=>{
      b.addEventListener('click',()=>choose(i,side))
      b.addEventListener('keydown',e=>{
        if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
        e.preventDefault()
        choose(i,e.key==='Home'?0:e.key==='End'?1:1-side,true)
      })
    })
  })
  pick.addEventListener('change',()=>choose(pick.selectedIndex))
  choose(pick.selectedIndex,0,false,false)
})()
