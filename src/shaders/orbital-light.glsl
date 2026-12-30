// The probe lives at the observer and sees the gravitationally lensed
// sky in all directions. Screen-space hand reflections still take priority
// on the visible side of the frame. Unavailable in reduced and stereo views.
uniform sampler2D uOrbitalLight;
uniform float uOrbitalLevels;
vec3 orbitalLight(vec3 ray,float rough,vec3 local){
  if(uOrbitalLevels<1.)return local;
  vec3 p=ray/max(dot(abs(ray),vec3(1.)),.000001);
  vec2 oct=p.z<0.?(1.-abs(p.yx))*(step(0.,p.xy)*2.-1.):p.xy;
  float mip=clamp(uOrbitalLevels+log2(.002+.368*rough*rough),.5,uOrbitalLevels-2.);
  vec3 flux=textureLod(uOrbitalLight,oct*.5+.5,mip).rgb;
  // Thin specular caustics are already integrated into the mip chain.
  // Preserve the local panel and edge lighting of the receiving object.
  flux=flux/(1.+.115*flux);
  return local*(.436+.218*rough)+flux*(.98-.36*rough);
}
