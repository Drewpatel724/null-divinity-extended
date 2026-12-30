// The scene colour and the perspective depth are still available at this
// point. Work in view space in metres. The depth texture uses nearest
// filtering, so the angular offset must land on the same pixel centre.
uniform vec2 uFocal, uCenter;
uniform float uDeep;
vec3 surfaceDelta(vec2 offset,vec3 eyeRay,float z) {
  float other=metres(texture2D(depth,vUV+offset).r);
  return eyeRay*(other-z)+vec3(2.*offset*uFocal*other,0.);
}

// Approximate the occluded solid angle around the visible surface.
// Both sides of a crease must agree on the tangent plane. Choosing the
// shorter edge on each axis avoids normals drawn across silhouettes.
// No sky, UI or cockpit depth is present in this pass.
vec3 nearField(vec3 base,float z, out vec3 throughput) {
  throughput=vec3(1.);
  if(z>=.999998 || z<=0.)return vec3(0.);
  float d=metres(z);
  vec3 ray=vec3((vUV*2.-1.)*uFocal+uCenter,-1.);
  vec2 px=vec2(pixel.x,0.),py=vec2(0.,pixel.y);
  vec3 x0=surfaceDelta(-px,ray,d),x1=surfaceDelta(px,ray,d);
  vec3 y0=surfaceDelta(-py,ray,d),y1=surfaceDelta(py,ray,d);
  vec3 x=abs(x0.z)<abs(x1.z)?-x0:x1;
  vec3 y=abs(y0.z)<abs(y1.z)?-y0:y1;
  vec3 N=cross(x,y);
  N*=inversesqrt(max(1.e-28,dot(N,N)));
  float facing=clamp(-dot(ray,N),0.,1.);
  float sampleWidth=2.*uFocal.y*pixel.y*d;
  float radius=min(31.,clamp(d*.065,.059,12.)+sampleWidth*2.);
  float screenRadius=clamp(.67*radius/sampleWidth,3.,34.);
  vec3 light=vec3(0.);
  float shadow=0.;
  // A fixed spiral in screen pixels. No frame-random noise to crawl
  // over stopped objects. The resolve jitters the actual camera.
  vec2 spoke=vec2(.9486833,.31622777);
  int taps=uDeep>.5?12:6;
  for(int i=0;i<12;i++){
    if(i>=taps)break;
    float s=(float(i)+.5)/float(taps);
    vec2 offset=round(spoke*(1.62+screenRadius*s*s))*pixel;
    spoke=mat2(-.7373689,.6754903,-.6754903,-.7373689)*spoke;
    vec2 at=vUV+offset;
    if(min(min(at.x,at.y),min(1.-at.x,1.-at.y))<=0.)continue;
    vec3 delta=surfaceDelta(offset,ray,d);
    float span2=dot(delta,delta);
    float vis=clamp(1.-span2/(radius*radius),0.,1.);
    float inc=max(0.,(dot(N,delta)-sampleWidth*.195)*inversesqrt(span2+.55*sampleWidth*sampleWidth)-.047);
    float omega=vis*vis*inc;
    shadow+=omega;
    if(uDeep>.5 && omega>.001){
      vec3 incoming=textureLod(source,at,0.).rgb;
      // Clip specular outliers. Only local, visible radiance can be
      // returned. Self-emission passes through the occlusion estimate.
      light+=omega*incoming/(1.+.87*max(incoming.r,max(incoming.g,incoming.b)));
    }
  }
  float inv=1./float(taps);
  float lum=dot(base,vec3(.2126,.7152,.0722));
  float response=(.42+.58*facing)/(1.+2.8*lum);
  float amount=min(.56,shadow*inv*1.78)*response;
  throughput=vec3(1.-amount);
  vec3 receiver=sqrt(clamp(base,vec3(.001),vec3(.46)));
  return light*(inv*1.13*response)*receiver;
}
