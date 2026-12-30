// npx tsx tools/expansion-qa/run.ts complete alternate penumbra --out artifacts/flight
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Save,fly,profiles,type ProfileName} from './flight'

const {values,positionals}=parseArgs({allowPositionals:true,options:{out:{type:'string'}}})
const names=positionals.length?positionals:Object.keys(profiles)
if(values.out)mkdirSync(values.out,{recursive:true})
let store=new Save()
for(const name of names){
  if(!Object.hasOwn(profiles,name))throw Error('Unknown profile '+name+'. Choose '+Object.keys(profiles).join(', '))
  const key=name as ProfileName
  if(profiles[key].route!=='penumbra')store=new Save()
  const result=fly(key,store)
  if(values.out)writeFileSync(join(values.out,name+'.json'),JSON.stringify(result,null,2)+'\n')
  console.log(JSON.stringify({name,frames:result.frames,seconds:result.seconds,device:result.config.device,
    keyEdges:result.edges.length,chapters:result.chapters.length,phases:result.phases.length,
    restores:result.restored.length,respawns:result.respawns.length,writes:result.writes,
    ending:result.ending,bonus:result.bonus}))
}
