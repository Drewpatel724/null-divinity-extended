/** Share only the locally built player files for the duration of one test. */
import http from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {resolve,join,extname} from 'node:path'
import {pathToFileURL} from 'node:url'
import {webkit} from 'playwright-core'
import {launch} from '../browser.mjs'

const types={'.html':'text/html; charset=utf-8','.mp4':'video/mp4','.png':'image/png','.vtt':'text/vtt','.txt':'text/plain'}
const allowed=/^\/(?:(?:START-HERE|NULL-DIVINITY-The-Second-Hand|Flight-Guide|Studio-Notes|Screening-Room|GPU-Benchmark)\.html|(?:Reveal-720p60|NULL-DIVINITY-The-Second-Hand)\.mp4|NULL-DIVINITY-The-Second-Hand\.(?:en|chapters)\.vtt|Stills\/[a-zA-Z0-9-]+\.png|Notices\.txt)$/
function serve(folder){
  return http.createServer((req,res)=>{
    const path=new URL(req.url,'http://127.0.0.1').pathname
    if(!allowed.test(path)){res.writeHead(404);res.end();return}
    try{
      const file=join(folder,path.slice(1)),size=statSync(file).size
      const range=/^bytes=([0-9]+)-([0-9]*)$/.exec(req.headers.range||'')
      const start=range?Number(range[1]):0,end=range?.[2]?Math.min(+range[2],size-1):size-1
      if(end<start){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
      res.setHeader('Content-Type',types[extname(path)])
      res.setHeader('Cache-Control','no-store')
      res.setHeader('Accept-Ranges','bytes')
      res.setHeader('Content-Length',end+1-start)
      if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
      res.writeHead(range?206:200)
      if(req.method==='HEAD'){res.end();return}
      const stream=createReadStream(file,{start,end})
      stream.pipe(res)
      res.on('close',()=>stream.destroy())
      stream.on('error',()=>res.destroy())
    }catch{res.writeHead(404);res.end()}
  })
}
export const offline=!!process.env.OFFLINE
export const out=resolve(process.env.OUT||'artifacts/kit')
export async function setup(){
  if(!process.argv[2])throw Error('Pass the directory containing START-HERE.html')
  const folder=resolve(process.argv[2])
  const browser=offline?await webkit.launch():await launch()
  let base=pathToFileURL(folder+'/').href
  if(!offline){
    const srv=serve(folder)
    browser.once('disconnected',()=>srv.close())
    try{
      await new Promise((yes,no)=>srv.on('error',no).listen(0,'127.0.0.1',yes))
    }catch(e){await browser.close();throw e}
    base='http://127.0.0.1:'+srv.address().port+'/'
  }
  return {base,browser}
}
