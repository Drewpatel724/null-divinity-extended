import * as T from 'three'
import {V} from '../../math'
import type {City} from './architecture'

// Bell-houses and the suspension system stay fixed across ages. A single
// depth survey from the sun is reusable for both eyes and all three ages.
// Keep moving hydrofoils and the machinery out of the surveyed skyline.
export class DeckSun{
  readonly fields={
    uSunVP:{value:new T.Matrix4()},uSunMap:{value:null as T.Texture|null},uSurveyed:{value:0}
  }
  private map?:T.WebGLRenderTarget
  private canvas?:HTMLCanvasElement
  private invalidate=()=>{
    this.map?.dispose()
    this.map=undefined
    this.fields.uSunMap.value=null
    this.fields.uSurveyed.value=0
  }
  private depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  update(renderer:T.WebGLRenderer,city:City,scene:T.Scene,coarse:boolean){
    const fields=this.fields
    fields.uSurveyed.value=0
    if(coarse||!city.works.visible||!renderer.capabilities||renderer.xr.isPresenting)return
    if(!this.canvas){
      this.canvas=renderer.domElement
      this.canvas.addEventListener('webglcontextrestored',this.invalidate)
    }
    if(!this.map){
      const size=2048,depth=new T.DepthTexture(size,size)
      depth.minFilter=depth.magFilter=T.NearestFilter
      const map=new T.WebGLRenderTarget(size,size,{depthTexture:depth,format:T.RedFormat,generateMipmaps:false})
      const camera=new T.OrthographicCamera(-1080,1080,1080,-1080,1,3401)
      const centre=V(0,-482,-2480)
      camera.position.copy(centre).addScaledVector(V(-.56753,.53233,-.62812),1701)
      camera.lookAt(centre)
      camera.updateMatrixWorld()
      fields.uSunVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      const old=renderer.getRenderTarget(),prior=scene.overrideMaterial
      const hidden=[...scene.children,...city.root.children].filter(o=>
        o.visible&&o!==city.root&&o!==city.works&&o!==city.near)
      try{
        for(const o of hidden)o.visible=false
        scene.overrideMaterial=this.depth
        renderer.setRenderTarget(map)
        renderer.clearDepth()
        renderer.render(scene,camera)
        this.map=map
      }finally{
        scene.overrideMaterial=prior
        for(const o of hidden)o.visible=true
        renderer.setRenderTarget(old)
        if(!this.map)map.dispose()
      }
    }
    fields.uSunMap.value=this.map.depthTexture
    fields.uSurveyed.value=1
  }
  dispose(){
    this.canvas?.removeEventListener('webglcontextrestored',this.invalidate)
    this.invalidate()
    this.depth.dispose()
  }
}
