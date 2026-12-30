import * as T from 'three'
import {rng,V} from '../../math'
import type {Game} from '../../game'
import type {Effects} from '../../fx'
import {Light} from './light'
import grit from './silt.vert'
import foil from './foil.vert'

const daylight=`
uniform float uTime,uScale,uCoarse,uShine,uOpen;
uniform vec3 uEye,uVelocity,uSyzygy;
uniform sampler2D uDepth;
uniform mat4 uLightVP;
varying vec3 vColor;
float visibility(vec3 p){
  if(uCoarse>.5)return .68;
  vec3 q=(uLightVP*vec4(p,1.)).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.499)return .73;
  return .17+.83*step(q.z-.0004,textureLod(uDepth,q.xy,0.).r);
}`

const point=`
varying vec3 vColor,vShape;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  float x=dot(d,vShape.xy);
  float y=dot(d,vec2(-vShape.y,vShape.x))*vShape.z;
  float r=x*x+y*y;
  gl_FragColor=vec4(vColor*(exp(-r*5.1)+.14*exp(-r*2.))*(1.-smoothstep(.6,1.,r)),1.);
}`
const chip=`
varying vec3 vColor;
void main(){gl_FragColor=vec4(vColor,1.);}`

// Drifting matter follows signed chapter time even under rewind. The
// smallest flecks are tiles of world space with a smooth spherical fade.
// Each larger sliver is a spinning piece of foil with solid facets.
export class Silt{
  root=new T.Group()
  particles;shards;uniforms
  constructor(light:Light){
    const r=rng(7350)
    function seed(n:number){
      const data=new Float32Array(n)
      for(let i=0;i<n;i++)data[i]=r()
      return data
    }
    const uniforms=this.uniforms={...light.uniforms,uScale:{value:600},uVelocity:{value:V()}}
    const dust=new T.ShaderMaterial({uniforms,vertexShader:daylight+grit,fragmentShader:point,
      depthWrite:false,transparent:true,blending:T.AdditiveBlending})
    const metal=new T.ShaderMaterial({uniforms,vertexShader:daylight+foil,fragmentShader:chip})
    light.materials.push(dust,metal)
    const grains=new T.BufferGeometry()
    grains.setAttribute('position',new T.BufferAttribute(seed(3*4608),3))
    grains.setAttribute('seed',new T.BufferAttribute(seed(3*4608),3))
    this.particles=new T.Points(grains,dust)
    this.particles.name='Suspended dust'
    this.particles.frustumCulled=false
    this.particles.renderOrder=4

    const shape=new T.OctahedronGeometry(.5)
    const shards=new T.InstancedBufferGeometry()
    shards.setAttribute('position',shape.attributes.position)
    shards.setAttribute('normal',shape.attributes.normal)
    shards.setAttribute('placement',new T.InstancedBufferAttribute(seed(4*576),4))
    this.shards=new T.Mesh(shards,metal)
    this.shards.name='Sheared edges of the foil'
    this.shards.frustumCulled=false
    this.root.add(this.shards,this.particles)
  }
  update(g:Game,fx:Effects,coarse:boolean){
    this.uniforms.uScale.value=fx.points.material.uniforms.uScale.value
    this.uniforms.uVelocity.value.copy(g.vel).multiplyScalar(g.motion)
    this.particles.geometry.setDrawRange(0,coarse?1590:4608)
    this.shards.geometry.instanceCount=coarse?127:576
  }
}
