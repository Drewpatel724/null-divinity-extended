// Build the same test game used by the browser tests, with eight late-bound
// assets. Only the rendering harness and web bundle need the graphics host.
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const dst=process.argv[2]||'artifacts/negative'
await mkdir(dst,{recursive:true})
const mesh=(await readFile('assets/nautilus.mesh')).toString('base64')
const script=await readFile('test-web/main.js','utf8')
assert.equal(script.split(mesh).length,2,'Refresh test-web with node tools/build.mjs --test')
const body=script.replace(mesh,'__COUNTERWEIGHT__').replace(/(air|tide|drops|firmament|plasma|swell|shore-lights|shore)-[A-Z0-9]+\.webp/g,'$1.webp')
await writeFile(dst+'/movie.js.template',body)
const html=(await readFile('test-web/index.html','utf8'))
  .replace(/^\s*<link rel="preload".*$/gm,'')
  .replace(/<link rel="license"[^>]+>/g,'')
  .replace('./main.js','./movie.js')
await writeFile(dst+'/index.html',html)
const css=await readFile('test-web/main.css','utf8')
// Recording the canvas only. The untouched production build has all fonts,
// title-screen media, HUD, sound and credits. Don't fetch music on this host.
await writeFile(dst+'/main.css',css.replace(/url\([^)]*(woff2|webp)["']?\)/g,'none'))
const result=await build({entryPoints:['tools/reveal/record.ts'],target:'es2021',minify:true,write:false,bundle:true})
await writeFile(dst+'/recorder.js',result.outputFiles[0].contents)
for(const file of ['render.py','cuts.json'])await copyFile('tools/reveal/'+file,dst+'/'+file)
for(const file of ['tide.webp','drops.webp','swell.webp','shore-lights.webp','shore.webp','plasma.webp','air.webp','nautilus.mesh','firmament.webp'])await copyFile('assets/'+file,dst+'/'+file)
const manifest=JSON.parse(await readFile((process.env.OUT||'artifacts/edition')+'/flight.json'))
await writeFile(dst+'/marks.json',JSON.stringify(manifest.shots.map(({keys})=>keys)))
console.log('Game',createHash('sha256').update(script).digest('hex'),'recorder',result.outputFiles[0].contents.length,'bytes')
