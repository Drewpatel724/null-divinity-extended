import {getCache} from '@vercel/functions'
import {get,put} from '@vercel/blob'
import {collector,type Month} from '../server/aggregate.js'

const cache=getCache({namespace:'null-divinity-extended-v1'})
const handle=collector({
  async recent(path){return (await cache.get(path)) as Month|null},
  remember(path,data){return cache.set(path,data,{ttl:35*86400})},
  async read(path){
    const result=await get(path,{access:'private',useCache:false,abortSignal:AbortSignal.timeout(3000)})
    if(!result)return null
    if(result.statusCode!==200||!result.blob.etag)throw Error('Cannot read checkpoint')
    return {data:await new Response(result.stream).json() as Month,etag:result.blob.etag}
  },
  async save(path,report,etag){
    await put(path,JSON.stringify(report,null,2)+'\n',{access:'private',addRandomSuffix:false,
      contentType:'application/json',...etag?{ifMatch:etag}:{allowOverwrite:false},abortSignal:AbortSignal.timeout(3500)})
  }
})
export default {fetch:handle}
