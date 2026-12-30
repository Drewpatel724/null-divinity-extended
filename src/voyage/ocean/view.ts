import type {FrameContext,Mission} from '../types'
import type {Ocean} from './sim'
import {OceanScene} from './habitat'
import {prepareSwell,swellTexture} from './swell'
import {quadVS} from '../../sky'
import bodyVertex from './animal.vert'
import bodyPixel from './animal.frag'
import common from './water.glsl'
import sky from './sky.frag'
import glass from './glass.frag'
import waterVertex from './torrent.vert'
import waterPixel from './torrent.frag'
import sprayVertex from './spray.vert'
import sprayPixel from './spray.frag'

const source={common,quadVS,sky,glass,waterVertex,waterPixel,sprayVertex,sprayPixel,bodyVertex,bodyPixel}
export function createScenery(ctx:FrameContext,m:Mission){
  const initial=swellTexture()
  const scene=new OceanScene(ctx,m as Ocean,source,initial)
  // A fast selection from the guide can outrun the background download.
  // Keep the existing static tide light until the volume is complete.
  if(!initial)void prepareSwell().then(()=>scene.attachSwell(swellTexture))
  return scene
}
