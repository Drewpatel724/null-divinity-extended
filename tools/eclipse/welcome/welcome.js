(()=>{
  'use strict'
  const byId=id=>document.getElementById(id)
  const viewer=byId('viewer'),browse=byId('browse'),photo=byId('photo')
  if(typeof viewer.showModal!=='function')return
  const stills=JSON.parse(byId('stills').textContent)
  const two=n=>String(n).padStart(2,'0')
  let index=0,swipe=null
  function show(n){
    index=(n+stills.length)%stills.length
    const shot=stills[index]
    byId('counter').textContent=two(index+1)+' / '+two(stills.length)
    byId('caption').textContent=shot.title
    byId('full').href=shot.file
    photo.alt=shot.alt
    photo.src=shot.src||byId('lead').src
  }
  browse.setAttribute('aria-haspopup','dialog')
  browse.onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    show(0)
    viewer.showModal()
  }
  byId('close').onclick=()=>viewer.close()
  byId('prev').onclick=()=>show(index-1)
  byId('next').onclick=()=>show(index+1)
  viewer.onkeydown=e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return
    if(e.key==='ArrowLeft')show(index-1)
    else if(e.key==='ArrowRight')show(index+1)
    else if(e.key==='Home')show(0)
    else if(e.key==='End')show(stills.length-1)
    else return
    e.preventDefault()
  }
  viewer.onclick=e=>{
    if(e.target!==viewer)return
    const r=viewer.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close()
  }
  viewer.onclose=()=>{
    swipe=null
    browse.focus({preventScroll:true})
  }
  photo.onpointerdown=e=>{
    swipe=e.pointerType==='touch'&&e.isPrimary?e:null
  }
  photo.onpointercancel=()=>{swipe=null}
  photo.onpointerup=e=>{
    if(!swipe||e.pointerId!==swipe.pointerId)return
    const dx=e.clientX-swipe.clientX,dy=e.clientY-swipe.clientY
    swipe=null
    if(Math.abs(dx)>Math.max(44,Math.abs(dy)*1.7))show(index+(dx>0?-1:1))
  }
})()
