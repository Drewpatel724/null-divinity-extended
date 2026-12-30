// Independent WebGL 2 round trip. Run from the repository with
// OUT=artifacts/last-orbit node tools/eclipse/memory.mjs
// The test alone inspects the final display canvas, after the GPU exposure.
// The capture and playback path never copies frame data to the CPU.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {build} from 'esbuild'
import {launch} from '../browser.mjs'

const out=process.env.OUT||'artifacts/last-orbit'
await mkdir(out,{recursive:true})
const app=await build({stdin:{resolveDir:process.cwd(),contents:
  "import * as T from 'three'; import {OrbitMemory,orbitMemoryGLSL} from './src/voyage/penumbra/memory';"+
  "window.api={T,OrbitMemory,orbitMemoryGLSL}"},bundle:true,format:'iife',platform:'browser',write:false})
const browser=await launch(),report={browser:browser.version(),passed:false,errors:[],cases:[]}
try{
  const p=await browser.newPage({offline:true,viewport:{width:512,height:144}})
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,1100))})
  await p.setContent('<style>body{margin:0}</style><canvas></canvas>')
  await p.addScriptTag({content:app.outputFiles[0].text})
  const cases=await p.evaluate(()=>{
    const {T,OrbitMemory,orbitMemoryGLSL}=window.api
    const canvas=document.querySelector('canvas')
    const renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
    renderer.setSize(512,144,false)
    renderer.info.autoReset=false
    const gl=renderer.getContext()
    const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const vertex='varying vec2 p; void main(){p=uv;gl_Position=vec4(position,1.);}'
    const plane=new T.PlaneGeometry(2,2)
    function mesh(uniforms,fragment){
      const m=new T.Mesh(plane,new T.ShaderMaterial({vertexShader:vertex,uniforms,depthTest:false,depthWrite:false,
        blending:T.NoBlending,fragmentShader:'varying vec2 p;\n'+fragment}))
      m.frustumCulled=false
      return m
    }
    const stats=()=>({...renderer.info.memory,programs:renderer.info.programs.length})
    const runs=[]
    for(const hdr of [false,true]){
      if(hdr&&!renderer.extensions.has('EXT_color_buffer_float'))continue
      const samples=hdr?Math.min(4,...(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)||[0])):0
      const source=new T.WebGLRenderTarget(hdr?1280:768,hdr?720:432,{
        samples,type:hdr?T.HalfFloatType:T.UnsignedByteType,resolveDepthBuffer:false})
      const memory=new OrbitMemory(renderer)
      const uniforms={intensity:{value:0},peak:{value:hdr?6:1}}
      const world=mesh(uniforms,'uniform float intensity;void main(){gl_FragColor=vec4(intensity,p,1.);}')
      const marker=mesh(uniforms,'void main(){if(p.x>.26||p.y>.25)discard;gl_FragColor=vec4(.04,.92,.13,1.);}')
      const viewer=mesh({...memory.uniforms,...uniforms},orbitMemoryGLSL+
        'uniform float peak;void main(){float beam=step(.5,p.x);vec2 uv=vec2(2.*p.x-beam,p.y);'+
        'vec3 c=orbitMemory(uv,beam);gl_FragColor=vec4(c.r/peak,c.gb,1.);}')
      const before=stats()
      const render=mesh=>renderer.render(mesh,camera)
      const inspect=document.createElement('canvas')
      inspect.width=512;inspect.height=144
      const check=inspect.getContext('2d',{willReadFrequently:true})
      function playback(first,second){
        memory.sample(first,second)
        renderer.setRenderTarget(null)
        render(viewer)
        check.drawImage(canvas,0,0)
        const values=check.getImageData(0,0,512,144).data
        const point=(x,y)=>[...values.slice(4*(y*512+x),4*(y*512+x)+3)]
        return [0,256].map(x=>({centre:point(x+128,72),top:point(x+240,4),lower:point(x+14,119),
          left:point(x,72),right:point(x+255,72)}))
      }
      const empty=playback(0,3)
      let captures=0,draws=0
      for(let i=0;i<76;i++){
        uniforms.intensity.value=uniforms.peak.value*i/75
        renderer.autoClear=false
        renderer.setRenderTarget(source)
        renderer.clear()
        // Match the deferred resolve of the world followed by the hands.
        source.samples=0
        render(world)
        source.samples=samples
        render(marker)
        renderer.autoClear=true
        const start=renderer.info.render.calls
        captures+=Number(memory.capture(source,i/25,!hdr))
        captures+=Number(memory.capture(source,i/25,!hdr))
        draws+=renderer.info.render.calls-start
        if(renderer.getRenderTarget()!==source||!renderer.autoClear)throw Error('Renderer state changed')
      }
      const full=stats()
      const pair=playback(.813,2.631),edges=playback(3,0),off=playback(-.1,3.1)
      const reverse=playback(2.631,.813)
      const active=stats()
      memory.reset()
      const blank=playback(0,.813)
      memory.dispose();memory.dispose()
      source.dispose()
      for(const m of [world,viewer,marker])m.material.dispose()
      plane.dispose()
      runs.push({hdr,samples,draws,captures,before,full,active,after:stats(),empty,pair,edges,off,reverse,blank,
        error:gl.getError()})
    }
    renderer.dispose()
    return runs
  })
  report.cases=cases
  assert.deepEqual(report.errors,[])
  const near=(a,b,tolerance)=>assert(Math.abs(a-b)<=tolerance,JSON.stringify({actual:a,expected:b,tolerance}))
  for(const r of cases){
    assert.equal(r.error,0)
    assert.equal(r.draws,76)
    assert.equal(r.captures,76)
    assert.deepEqual(r.full,r.active)
    assert.deepEqual(r.before,r.after)
    for(const set of [r.empty,r.blank,r.off]){
      for(const half of set)for(const point of Object.values(half))assert.deepEqual(point,[0,0,0])
    }
    assert.deepEqual(r.pair,r.reverse.slice().reverse())
    for(const [i,v] of r.pair.entries()){
      const red=255*[.813,2.631][i]/3
      for(const c of [v.centre,v.top,v.left,v.right])near(c[0],red,6)
      near(v.centre[1],128,5);near(v.centre[2],128,5)
      near(v.top[2],249,7)
      near(v.left[1],0,4);near(v.right[1],255,5)
      near(v.lower[1],235,6);near(v.lower[2],33,4)
    }
    near(r.edges[0].centre[0],255,7)
    near(r.edges[1].centre[0],0,1)
    console.log(r.hdr?'HDR':'8-bit',r.samples,'MSAA samples,',r.draws,'capture draws, released',r.after)
  }
  report.passed=true
}finally{
  await browser.close()
  await writeFile(join(out,'memory.json'),JSON.stringify(report,null,2)+'\n')
}
