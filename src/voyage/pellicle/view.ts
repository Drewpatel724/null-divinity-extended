import * as T from 'three'
import type {FrameContext,Mission,Scenery} from '../types'
import {quadVS} from '../../sky'
import skyFragment from './sky.frag'
import type {Pellicle} from './sim'
import {Finish} from './finish'
import {Shell} from './shell'
import {Weather} from './weather'
import {Eye} from './eye'
import {Plankton} from './plankton'
import {Nerve} from './nerve'
import {Knot} from './knot'
import {Garden} from './garden'
import {Flakes} from './flake'

// Maximum world Z among the four frustum corner rays. Use the actual eye
// projection (which can be asymmetric), never the tracked controller aim.
function seesForwardHull(camera:T.PerspectiveCamera){
  const m=camera.matrixWorld.elements,p=camera.projectionMatrixInverse.elements
  const z=(i:number)=>m[2]*p[i]+m[6]*p[i+1]+m[10]*p[i+2]
  return z(12)+Math.abs(z(0))+Math.abs(z(4))>=-.001
}

export function createScenery(ctx:FrameContext,mission:Mission):Scenery{
  const root=new T.Group()
  const m=mission as Pellicle
  const finish=new Finish(ctx)
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),finish.material(skyFragment,quadVS,{
    depthWrite:false,depthTest:true
  }))
  sky.frustumCulled=false
  sky.renderOrder=9000
  const shell=new Shell(finish)
  const weather=new Weather(finish)
  const eye=new Eye(finish)
  const plankton=new Plankton(finish)
  const nerve=new Nerve(finish)
  const knot=new Knot(finish)
  const garden=new Garden(finish)
  const flakes=new Flakes(finish)
  root.add(sky,shell.root,weather.root,eye.root,plankton.root,nerve.root,knot.root,garden.root,flakes.root)
  return {root,update(g,fx,coarse,camera){
    finish.update(g,m)
    const towardHull=seesForwardHull(camera)
    const fracture=towardHull||camera.position.z>1336
    shell.update(g,m,coarse,fracture)
    shell.root.visible=m.phase!==7||towardHull||camera.position.z> -1040
    weather.update(g,fx,coarse)
    eye.update(g,m)
    plankton.update(g,fx,coarse)
    nerve.update(g,m,fx,coarse)
    knot.update(g,m)
    garden.update(g,m,fx,coarse)
    if(fracture)flakes.update(g,fx,coarse)
    else flakes.root.visible=false
  },dispose(){weather.volume.dispose();finish.dispose(root)}}
}
