varying vec3 w,n,pane;
uniform vec3 uEye,uPole,uKey;
uniform sampler2D uStars,uNoise;
uniform float uTime,uHorizon,uCoarse,uExtent,uLightSpeed;
uniform vec4 uTrace,uResponse;
uniform vec2 uLift,uBell;
const vec3 steel=vec3(.19,.61,1.23);
const vec3 ice=vec3(.68,1.44,2.31);
const vec3 ruby=vec3(2.98,.163,.015);
const float pi=3.14159265;

float falloff(float x){return 1./(1.+x*x);}
vec3 sky(vec3 r){
  float stream=abs(r.y+.108);
  float arc=abs(dot(r,uPole)-cos(uHorizon));
  vec3 color=vec3(.071,.106,.217)+steel*falloff(21.*(r.y-.56))*.41;
  color+=vec3(1.72,.654,.181)*(.82*falloff(stream*31.)+falloff(arc*24.));
  if(uCoarse<.5){
    vec2 uv=.5+vec2(.5*atan(r.x,-r.z),asin(clamp(r.y,-1.,1.)))/pi;
    vec3 star=textureLod(uStars,uv,1.69).rgb;
    color+=star*star+vec3(1.93,.881,.41)*falloff(stream*74.)*textureLod(uNoise,3.*uv-uTime*.003,1.87).r;
  }
  return color;
}

void main(){
  vec2 p=pane.xy;
  vec3 V=normalize(uEye-w),N=normalize(n);
  float r=length(p);
  float px=max(.039,min(.31,fwidth(r)));
  float activeRay=uResponse.x;
  float since=uResponse.y;
  vec2 fronts=uResponse.zw;
  vec3 light=vec3(0.);
  float bevel=0.,coat=.016;
  if(abs(pane.z)<.5){
    // Opposite rims of the glass are preloaded by the two barrels. The
    // first wave starts where the ray actually touches the convex face.
    float rim=uExtent-r;
    bevel=1.-smoothstep(.017,.24+px,rim);
    vec3 scuff=texture2D(uNoise,p*vec2(.103,.627)).rgb;
    float dust=smoothstep(.76,.95,scuff.b)*(.073+bevel*.19);
    N=normalize(N+(.0016+.005*bevel)*(scuff-.5));
    coat+=dust+.19*bevel;
    light+=vec3(.071,.132,.254)*bevel;
    if(since>=0.&&since<.51){
      float d=distance(p,uTrace.zw);
      float ring=d-uLightSpeed*since;
      float fold=falloff(ring/(.15+px));
      float fringe=falloff((ring+.67)/(.12+px));
      vec3 color=ice*fold+vec3(1.17,.41,.16)*fringe;
      light+=(.29*color+ice*falloff(d/.61))*(1.-smoothstep(0.,.33,since));
    }
    for(int i=0;i<2;i++){
      if(fronts[i]<0.||fronts[i]>42.)continue;
      vec2 origin=uBell*vec2(i==0?-1.:1.,1.);
      vec2 delta=p-origin;
      float d=length(delta);
      float arrival=fronts[i]-d;
      float amplitude=1.-smoothstep(5.,28.,d);
      float peak=falloff(arrival/(.28+px));
      float slope=peak*arrival*amplitude;
      N=normalize(N+vec3(delta/max(.5,d),0.)*(.54*slope));
      float crest=peak+.21*falloff((arrival-1.51)/(.54+px));
      light+=(i==0?ice:ruby)*amplitude*crest*.35;
    }
    // The cold aperture of the right glove catches in the sapphire
    // before firing. Its tiny displaced reflection follows the sight.
    if(activeRay>0.){
      vec2 d=p-uTrace.xy;
      vec2 uv=mat2(.851,.526,-.526,.851)*d;
      float shine=.52+.48*cos(3.12*uTime);
      float dot1=falloff(length(uv-vec2(1.37,.017))/.243);
      float dot2=falloff(length(uv+vec2(1.38,.017))/.243);
      float line=falloff(uv.y/(.045+.49*px))*falloff(uv.x*.31);
      light+=steel*(dot1+dot2+.36*line)*(.49+.63*shine);
    }
  }else{
    // The small lenses are more strongly curved. A warm internal
    // reflection runs round the ruby as the second hammer drops.
    int i=pane.z<0.?0:1;
    float lift=smoothstep(.068,.319,uLift[i]);
    float wave=fronts[i];
    float flash=wave<0.?0.:falloff(wave*.168);
    float facing=max(0.,dot(N,V));
    float glow=.071+lift*.204+flash*1.175;
    light+=(i==0?ice:ruby)*glow*(.26+falloff(23.*(facing-.71)));
    light+=steel*activeRay*(.25+.22*cos(3.12*uTime))*falloff(24.*(facing-.844));
    if(since>=0.&&since<.28)light+=ice*falloff(2.*distance(p,uTrace.zw))*(1.-smoothstep(.01,.28,since));
    coat=.204;
  }
  float f=1.-max(0.,dot(N,V));
  float fresnel=coat+(1.-coat)*f*f*f*f*f;
  vec3 reflectDir=reflect(-V,N);
  vec3 skyLight=sky(reflectDir);
  float key=max(0.,dot(reflectDir,uKey));
  skyLight+=vec3(4.61,2.93,1.46)*pow(key,151.);
  // Premultiplied transmission keeps the hot needles distinct in glare.
  gl_FragColor=vec4(light+skyLight*fresnel,fresnel);
}
