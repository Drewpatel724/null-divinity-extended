import {inject} from '@vercel/analytics'
import {Counters,countPage,permit} from './metrics'

function store(name:'localStorage'|'sessionStorage'){
  try{return window[name]}catch{return undefined}
}

// Only the canonical production build can send anything. A missing or
// filtered service is fine. No requests are retried automatically.
export function traffic(){
  const local=store('localStorage')
  if(!permit(location.origin,location.search,navigator.webdriver,
    navigator.doNotTrack==='1'||!!(navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl,local))return
  const tab=store('sessionStorage')
  const pending:string[]=[]
  let timer=0
  function flush(){
    clearTimeout(timer)
    timer=0
    while(pending.length){
      const body=JSON.stringify(pending.splice(0,12))
      try{
        void fetch('/api/flight',{method:'POST',headers:{'Content-Type':'application/json'},
          body,keepalive:true,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',mode:'same-origin'})
          .catch(()=>{})
      }catch{/* The player can be completely offline. */}
    }
  }
  const counters=new Counters(name=>{
    pending.push(name)
    if(!timer)timer=window.setTimeout(flush,350)
  },tab,local)
  const pause=()=>{counters.suspend();flush()}
  window.addEventListener('pagehide',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  // The analytics script receives one clean site URL. Suppress a visit
  // with a granular referrer rather than forwarding a private path.
  try{
    const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined
    if((!document.referrer||new URL(document.referrer).origin+'/'===document.referrer)&&countPage(tab,nav?.type??'',Date.now())){
      inject({mode:'production',beforeSend:e=>e.type==='pageview'?{...e,url:location.origin+'/'}:null})
    }
  }catch{/* No referrer parsing or analytics issue can prevent a flight. */}
  return counters
}
