// Compile one self-contained HTML file. Run from any working directory.
import {build} from 'esbuild'
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const here=dirname(fileURLToPath(import.meta.url))
if(!process.argv[2])throw Error('Usage: WEB_OUTPUT=dist node tools/eclipse/observatory/build.mjs DESTINATION_FOLDER')
const folder=resolve(process.argv[2])
const web=resolve(process.env.WEB_OUTPUT||resolve(here,'../../../dist'))
const read=(name)=>readFileSync(resolve(here,name),'utf8')
const game=(name)=>readFileSync(resolve(web,name),'utf8')
function font(family,stem){
  const path=readdirSync(web).find(x=>x.startsWith(stem+'-latin-500-normal-')&&x.endsWith('.woff2'))
  if(!path)throw Error('Build the game first, missing '+stem)
  const data=readFileSync(resolve(web,path)).toString('base64')
  return '@font-face{font-family:'+family+';font-style:normal;font-weight:400 700;font-display:swap;src:url(data:font/woff2;base64,'+data+') format("woff2")}'
}
const {outputFiles:[compiled]}=await build({entryPoints:[resolve(here,'app.ts')],write:false,
  platform:'browser',target:'es2021',bundle:true,minify:true,legalComments:'inline',format:'iife'})
const tokens={
  MARK:game('index.html').match(/<svg class="titleMark".*?<\/svg>/s)[0],
  STYLE:[font('Plex','ibm-plex-mono'),font('Grotesk','space-grotesk'),font('Oxanium','oxanium'),
    read('../../kit/shell.css'),read('style.css')].join('\n'),
  LEGAL:game('THIRD-PARTY-NOTICES.txt').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
  SCRIPT:compiled.text.replace(/<\/script/gi,'<\\/script')
}
const page=read('page.html').replace(/@([A-Z]+)@/g,(_,key)=>{
  if(!(key in tokens))throw Error('Unknown field '+key)
  return tokens[key]
})
mkdirSync(folder,{recursive:true})
const file=resolve(folder,'Observatory.html')
writeFileSync(file,page)
console.log(file,'('+Buffer.byteLength(page).toLocaleString('en-US')+' bytes)')
