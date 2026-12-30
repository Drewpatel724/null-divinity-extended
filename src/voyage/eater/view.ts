import {PerspectiveCamera,WebGLRenderTarget} from 'three'
import {quadVS} from '../../sky'
import type {FrameContext,Mission} from '../types'
import type {Eater} from './sim'
import {Mouth} from './chamber'
import biology from './biology.frag'
import bones from './biology.vert'
import nurseryVS from './swarm.vert'
import nurseryFS from './swarm.frag'
import sky from './sky.frag'

const source={biology,bones,nurseryVS,nurseryFS,sky,quadVS}
export function createScenery(ctx:FrameContext,m:Mission){
  const mouth=new Mouth(ctx,m as Eater,source)
  // Queue the hidden interior programs at entry. They have the entire
  // approach and throw to link in parallel with the exterior. A 1x1
  // target selects the same linear shader variant as the HDR pass.
  const r=ctx.renderer
  if(r&&!r.xr.isPresenting){
    const target=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel()
    const probe=new WebGLRenderTarget(1,1)
    try{
      r.setRenderTarget(probe)
      r.compile(mouth.inner,new PerspectiveCamera())
    }finally{
      r.setRenderTarget(target,face,level)
      probe.dispose()
    }
  }
  return mouth
}
