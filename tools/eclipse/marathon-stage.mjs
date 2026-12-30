// Add an isolated test runner to an existing stage.mjs directory. The
// reference games run in Node and never supply poses or inputs to Chrome.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {access,copyFile,mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {build} from 'esbuild'

const stage=resolve(process.argv[2]||'artifacts/stage')
const out=resolve(process.argv[3]||process.env.OUT||'artifacts/eclipse')
const src='tools/eclipse'
const campaign=join(out,'campaign')
for(const path of ['index.html','movie.js','main.css'])await access(join(stage,path))
await mkdir(campaign,{recursive:true})
const run=(args,OUT)=>execFileSync(process.execPath,['--import','tsx',...args],{
  stdio:['ignore','ignore','inherit'],env:{...process.env,OUT}
})
run(['tools/expedition.ts','60'],join(campaign,'expedition.json'))
run([src+'/check.ts','campaign'],out)
const json=async path=>JSON.parse(await readFile(path,'utf8'))
const edit=await json(src+'/campaign.json')
const {final,chapters,legs,events,visited}=await json(join(campaign,'expedition.json'))
const {hz,samples,columns,holds}=await json(join(campaign,'telemetry.json'))
const {frames,shots}=await json(join(campaign,'flight.json'))
assert.equal(hz,60)
assert.equal(samples.length,frames)
assert.equal(Math.round(final.seconds*hz),frames)
assert.equal(chapters.length,20)
assert.equal(visited.length,20)
assert.equal(final.deaths,0)
assert.ok(final.mortal&&final.paperBird&&final.rescued===2048)
assert.deepEqual(final.legacy,{aster:true,nursery:true,archiveEcho:true,brood:true,waved:true})
assert.deepEqual(columns,['world','mode','timeline','loan','speed','dial','dialSeconds','heldMask','mortal'])
assert.deepEqual(edit,[{shot:1,id:'campaign',start:0,end:frames,offset:0,title:shots[0].title,still:shots[0].still}])
assert.deepEqual(events,{awaken:1,...shots[0].counts})
const keys=shots.map(shot=>shot.keys)
const spec={cut:edit[0],keys:keys[0],final,chapters,legs,events,visited,holds,samples}
// Navigation only. These are first active frames, not cuts in the film.
const stamp=frame=>new Date(Math.round(frame*1000/hz)).toISOString().slice(11,23)
const cues=chapters.map(({frame,title},i)=>
  stamp(frame)+' --> '+stamp(chapters[i+1]?.frame??frames)+'\n'+String(i+1).padStart(2,'0')+' · '+title)
await writeFile(join(campaign,'campaign.chapters.vtt'),'WEBVTT\n\n'+cues.join('\n\n')+'\n')
const result=await build({entryPoints:[src+'/marathon.ts'],target:'es2021',minify:true,write:false,
  bundle:true,define:{__TEST__:'true'}})
const emit=(name,contents)=>writeFile(join(stage,name),contents)
await emit('marathon.js',result.outputFiles[0].contents)
await emit('marathon-ref.json',JSON.stringify(spec))
await emit('campaign.json',JSON.stringify(edit))
await emit('campaign-marks.json',JSON.stringify(keys))
await copyFile(src+'/marathon.py',join(stage,'marathon.py'))
console.log('Prepared',frames,'continuous frames and',legs.length,'phase checks in',stage)
