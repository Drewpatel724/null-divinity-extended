import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {quadVS} from '../../sky'
import type {FrameContext,Mission,Scenery} from '../types'
import type {Exodus} from './sim'
import {PULSAR} from './course'
import {Glacier} from './glacier'
import {Air} from './air'
import {Harbour} from './harbour'
import {Arks} from './arks'
import {BirdView} from './bird-view'
import {Phenomena} from './phenomena'
import {Skiffs} from './skiffs'
import {Fragments} from './fragments'
import sky from './pulsar.frag'

class Vista implements Scenery {
  root=new T.Group()
  harbour:Harbour
  air:Air
  glacier:Glacier
  skiffs:Skiffs
  arks:Arks
  bird:BirdView
  phenomena:Phenomena
  fragments=new Fragments()
  constructor(public ctx:FrameContext,public m:Exodus){
    const {u}=ctx
    const dome=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      vertexShader:quadVS,fragmentShader:sky,
      uniforms:{...u,uPulsar:{value:PULSAR}},depthTest:true,depthWrite:false
    }))
    dome.name='The remnants of a binary'
    dome.frustumCulled=false;dome.renderOrder=9000
    this.harbour=new Harbour(ctx)
    this.air=new Air(u)
    this.glacier=new Glacier(u)
    this.skiffs=new Skiffs(ctx)
    this.arks=new Arks(ctx)
    this.bird=new BirdView(ctx)
    this.phenomena=new Phenomena(u)
    this.root.add(this.harbour.root,this.air.root,this.phenomena.root,dome,this.glacier.root,this.skiffs.root,this.arks.root,this.bird.root,this.fragments.mesh)
  }
  update(g:Game,fx:Effects,coarse:boolean,camera:T.PerspectiveCamera){
    this.harbour.update(g,this.m,fx)
    this.air.update(g,fx,coarse)
    this.glacier.update(g.pos,coarse,g.world)
    this.skiffs.update(g,this.m,fx,coarse,camera)
    this.arks.update(g,this.m,fx)
    this.fragments.update(g,this.m,fx,coarse)
    this.phenomena.update(g,this.m,fx,coarse,this.arks.twins,camera)
    this.bird.update(g,this.m,fx,coarse,this.phenomena.gripOrigin)
  }
  dispose(){
    const materials=new Set<T.Material>()
    const geometries=new Set<T.BufferGeometry>()
    this.root.traverse(o=>{
      if(o instanceof T.Mesh||o instanceof T.Points){
        geometries.add(o.geometry)
        materials.add(o.material)
      }
    })
    for(const material of materials)material.dispose()
    for(const geometry of geometries)geometry.dispose()
    this.glacier.faults.dispose()
  }
}
export function createScenery(ctx:FrameContext,m:Mission){return new Vista(ctx,m as Exodus)}
