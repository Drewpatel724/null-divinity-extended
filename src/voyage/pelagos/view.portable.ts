import * as T from 'three'
import type { FrameContext, Mission, Scenery } from '../types'
import { staticBatches } from '../static-batches'
import { quadVS } from '../../sky'
import orbitShader from './orbit.frag'
import { frame } from './frame'
import type { Pelagos } from './sim'
import { Finish } from './materials'
import { Wheel } from './wheel'
import { Gardens } from './gardens'
import { Tug } from './tug'
import { Mirror } from './mirror'
import { Dock,induction } from './dock'
import { Relay } from './relay'
import { Traffic } from './traffic'

export function createScenery(ctx:FrameContext,mission:Mission):Scenery{
  const root=new T.Group()
  const m=mission as Pelagos
  const finish=new Finish(ctx)
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:finish.uniforms,vertexShader:quadVS,fragmentShader:orbitShader,
    depthWrite:false,depthTest:true
  }))
  sky.frustumCulled=false
  sky.renderOrder=9000
  const orbit=new T.Group()
  orbit.quaternion.copy(frame)
  const wheel=new Wheel(finish)
  const gardens=new Gardens(finish)
  const tug=new Tug(finish)
  const mirror=new Mirror(finish)
  const dock=new Dock(finish)
  const relay=new Relay(finish)
  const traffic=new Traffic(finish)
  wheel.root.add(gardens.root,dock.armature)
  orbit.add(wheel.root)
  root.add(sky,orbit,tug.root,mirror.root,dock.fork,dock.root,dock.rail,relay.root,traffic.root)
  const select=staticBatches([wheel.root])
  return {
    root,update(g,fx,coarse,camera){
      finish.update(g,m)
      wheel.root.rotation.z=m.angle
      wheel.update(g,m,fx,coarse)
      gardens.update(g,m,fx,coarse)
      tug.update(g,m,fx,coarse)
      mirror.update(g,m,fx,coarse)
      dock.update(g,m,fx,coarse)
      relay.update(g,m,fx,coarse)
      traffic.update(g,fx,coarse)
      induction(g,m,fx,coarse)
      select(camera,coarse)
    },dispose(){finish.dispose(root)}
  }
}
