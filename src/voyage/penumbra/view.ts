import * as T from 'three'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {V,smooth} from '../../math'
import {quadVS} from '../../sky'
import type {FrameContext,Mission,Scenery} from '../types'
import type {Penumbra} from './sim'
import {Driver} from './driver'
import {Alcyone} from './alcyone'
import {Payload} from './payload'
import {Collector} from './collector'
import delays from '../../../assets/broadcast.mesh'
import transfer from '../../../assets/returning.mesh'
import {Embers} from './embers'
import {Irradiance} from './irradiance'
import {Speculum} from './speculum'
import {Sight} from './sight'
import kerr from './kerr.frag'

class GravityWell implements Scenery{
  readonly root=new T.Group()
  private readonly probe:Irradiance
  private readonly optical
  private readonly sky
  private readonly times=new T.DataTexture(new Uint16Array(delays.buffer,delays.byteOffset,320*528),320,528,T.RedFormat,T.HalfFloatType)
  private readonly transfer=new T.DataTexture(new Uint16Array(transfer.buffer,transfer.byteOffset,512*260),512,260,T.RedFormat,T.HalfFloatType)
  private readonly driver:Driver
  private readonly alcyone:Alcyone
  private readonly payload:Payload
  private readonly collector:Collector
  private readonly embers:Embers
  private readonly speculum:Speculum
  private readonly sight:Sight
  constructor(ctx:FrameContext,private readonly m:Penumbra){
    this.root.name='Penumbra'
    this.transfer.minFilter=this.transfer.magFilter=T.LinearFilter
    this.transfer.needsUpdate=true
    this.times.minFilter=this.times.magFilter=T.LinearFilter
    this.times.wrapS=T.RepeatWrapping
    this.times.needsUpdate=true
    this.optical={...ctx.u,
      uFlightTime:{value:this.times},uBroadcast:{value:m.firstEvent},uSecondSignal:{value:m.laterEvent},
      uVelocity:{value:V()},uSplit:{value:0},uHeat:{value:m.traces.patches},uSpots:{value:0},uFlare:{value:0},uReturn:{value:0},
      uGate:{value:new T.Vector2(-1,0)},uRing:ctx.u.uFlow,uTransport:{value:this.transfer}}
    this.probe=new Irradiance(ctx.renderer,ctx.u,this.optical)
    this.sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:this.optical,vertexShader:quadVS,fragmentShader:kerr,depthWrite:false,depthTest:true
    }))
    this.sky.name='Retarded sky'
    this.sky.frustumCulled=false;this.sky.renderOrder=9000
    this.driver=new Driver(ctx)
    this.alcyone=new Alcyone(ctx)
    this.root.add(this.alcyone.root)
    this.payload=new Payload(ctx)
    this.root.add(this.payload.root)
    this.collector=new Collector(ctx)
    this.root.add(this.collector.root)
    this.embers=new Embers(ctx)
    this.root.add(this.embers.root)
    this.speculum=new Speculum(ctx)
    this.root.add(this.speculum.root)
    this.sight=new Sight(ctx)
    this.root.add(this.sight.root)
    this.root.add(this.sky,this.driver.root)
  }
  update(g:Game,fx:Effects,coarse:boolean,_camera:T.PerspectiveCamera){
    const u=this.optical,m=this.m
    u.uVelocity.value.copy(m.lensVelocity)
    u.uGate.value.set(m.sounding.gate,m.sounding.strength)
    u.uSpots.value=m.traces.lights
    u.uSplit.value=m.divided&&!m.fault?m.after:-10
    u.uFlare.value=m.divided?smooth(0,.09,m.after)*smooth(3.2,.3,m.after):0
    u.uReturn.value=m.call+.58*m.answer
    this.alcyone.update(g,m,fx,coarse)
    this.payload.update(g,m,fx,coarse)
    this.collector.update(g,m,fx,coarse)
    this.embers.update(g,m,fx,coarse)
    this.speculum.update(g,m,fx,coarse)
    this.sight.update(g,m,fx,coarse)
    this.driver.update(g,m,fx,coarse)
  }
  remember(frame:T.WebGLRenderTarget,coarse:boolean){this.speculum.capture(frame,coarse)}
  reflect(){this.probe.capture()}
  dispose(){
    this.probe.dispose()
    this.alcyone.dispose()
    this.payload.dispose()
    this.collector.dispose()
    this.embers.dispose()
    this.speculum.dispose()
    this.sight.dispose()
    this.driver.dispose()
    this.times.dispose()
    this.transfer.dispose()
    this.sky.material.dispose()
    this.sky.geometry.dispose()
  }
}
export function createScenery(ctx:FrameContext,m:Mission){return new GravityWell(ctx,m as Penumbra)}
