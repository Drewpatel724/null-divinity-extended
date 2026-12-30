import * as T from 'three'
import type {Effects} from '../../fx'
import type {Game} from '../../game'
import type {FrameContext,Mission,Scenery} from '../types'
import {Palimpsest} from './sim'
import {Selves} from './selves'
import {Weights} from './weights'
import {Light} from './light'
import {Folds} from './folds'
import {Archive} from './archive'
import {Silt} from './silt'

class Palace implements Scenery{
  root=new T.Group()
  light;archive;weights;selves;folds;silt
  constructor(ctx:FrameContext,private m:Palimpsest){
    const light=this.light=new Light(ctx)
    this.archive=new Archive(light)
    this.folds=new Folds(light)
    this.weights=new Weights(light)
    this.selves=new Selves(light,ctx.steel)
    this.silt=new Silt(light)
    this.root.add(light.sky,this.folds.root,this.selves.root,light.cast,this.archive.root,this.silt.root)
  }
  update(g:Game,fx:Effects,coarse:boolean){
    const {m,light}=this
    this.archive.update(g,m)
    this.folds.update(g,m,fx)
    this.weights.update(g,m,fx)
    this.selves.update(g,fx,m,coarse)
    this.silt.update(g,fx,coarse)
    this.root.traverse(o=>{
      if(o instanceof T.Mesh&&o.geometry.userData.coarse)o.geometry.setDrawRange(0,o.geometry.userData.coarse)
    })
    light.update(g,m,coarse)
    if(!coarse)this.root.traverse(o=>{
      if(o instanceof T.Mesh&&o.geometry.userData.coarse)o.geometry.setDrawRange(0,Infinity)
    })
  }
  dispose(){
    this.light.dispose()
    const seen=new Set<T.BufferGeometry>()
    this.root.traverse(o=>{
      if(o instanceof T.InstancedMesh){o.dispose();return}
      if((o instanceof T.Mesh||o instanceof T.Points)&&!seen.has(o.geometry)){
        o.geometry.dispose()
        seen.add(o.geometry)
      }
    })
    this.light.sky.material.dispose()
  }
}
export function createScenery(ctx:FrameContext,mission:Mission){
  return new Palace(ctx,mission as Palimpsest)
}
