// Reproducible test staging. No changes to game logic or shaders.
// Use stable names so the local capture server can verify texture hashes.
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const dst=process.argv[2]||'artifacts/stage',test=process.env.TEST_OUTPUT||'test-web'
const root=process.env.OUT||'artifacts/eclipse'
await mkdir(dst,{recursive:true})
const script=await readFile(test+'/main.js','utf8')
const assets=new Set()
const body=script.replace(/(air|tide|drops|firmament|plasma|swell|shore-lights|shore)-[A-Z0-9]+\.webp/g,(_,stem)=>{
  assets.add(stem+'.webp')
  return stem+'.webp'
})
assert.equal(assets.size,8,[...assets].join(','))
for(const file of assets)await copyFile('assets/'+file,dst+'/'+file)
await writeFile(dst+'/movie.js',body)
const html=(await readFile(test+'/index.html','utf8'))
  .replace(/^\s*<link rel="preload".*$/gm,'')
  .replace(/<link rel="license"[^>]+>/g,'')
  .replace('./main.js','./movie.js')
await writeFile(dst+'/index.html',html)
const css=await readFile(test+'/main.css','utf8')
// Only the canvas goes to film. Do not fetch fonts, menu art or audio
// while recording. The Web Audio graph is run separately on the same cues.
await writeFile(dst+'/main.css',css.replace(/url\([^)]*(woff2|webp)["']?\)/g,'none'))
const result=await build({entryPoints:['tools/eclipse/record.ts'],target:'es2021',minify:true,write:false,bundle:true,define:{__TEST__:'true'}})
await writeFile(dst+'/recorder.js',result.outputFiles[0].contents)
for(const file of ['render.py'])await copyFile('tools/eclipse/'+file,dst+'/'+file)
for(const name of ['cuts','reveal','alcyone',...process.argv.slice(3)]){
  const timeline=JSON.parse(await readFile('tools/eclipse/'+name+'.json'))
  const manifest=JSON.parse(await readFile(root+'/'+name+'/flight.json'))
  assert.deepEqual(manifest.shots.map(({keys,at,max,maxAt,turnDps,counts,...c})=>c),timeline)
  await writeFile(dst+'/'+name+'.json',JSON.stringify(timeline))
  await writeFile(dst+'/'+name+'-marks.json',JSON.stringify(manifest.shots.map(({keys})=>keys)))
}
console.log('Game',createHash('sha256').update(script).digest('hex'),'recorder',result.outputFiles[0].contents.length,'bytes')
