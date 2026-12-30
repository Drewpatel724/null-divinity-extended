// Pair two rendered instants. No motion estimation, recursion, spatial
// filtering, neighbouring frame data or generated intermediate pictures.
// The compositor writes display values using a 1/2.2 power curve.
// Each pair is averaged in linear light then encoded by its inverse.
import {FramebufferTexture,ShaderMaterial,PlaneGeometry,Mesh,OrthographicCamera,
  type WebGLRenderer,NoBlending} from 'three'

export function exposure(renderer:WebGLRenderer,w:number,h:number){
  const early=new FramebufferTexture(w,h),late=new FramebufferTexture(w,h)
  const compose=new ShaderMaterial({
    uniforms:{early:{value:early},late:{value:late}},blending:NoBlending,
    depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D early,late;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        vec3 x=texelFetch(early,p,0).rgb;
        vec3 y=texelFetch(late,p,0).rgb;
        vec3 irradiance=.5*(pow(x,vec3(2.2))+pow(y,vec3(2.2)));
        gl_FragColor=vec4(pow(irradiance,vec3(1./2.2)),1.);
      }`
  })
  const mesh=new Mesh(new PlaneGeometry(2,2),compose),camera=new OrthographicCamera()
  mesh.frustumCulled=false
  return {
    open(){
      if(renderer.getRenderTarget())throw Error('Incomplete game frame')
      renderer.copyFramebufferToTexture(early)
    },
    close(){
      if(renderer.getRenderTarget())throw Error('Incomplete game frame')
      renderer.copyFramebufferToTexture(late)
      renderer.render(mesh,camera)
    },
    dispose(){
      for(const r of [mesh.geometry,compose,early,late])r.dispose()
    }
  }
}
