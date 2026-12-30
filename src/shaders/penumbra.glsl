uniform sampler2D uContactDepth;
uniform mat4 uContactMatrix,uContactPlane;
// Angular pitch, reciprocal depth span, direction cosine, receiver cutoff.
uniform vec4 uContactInfo;

vec2 localShadow(vec3 w,vec3 geometricNormal,float dist){
  float radius=uContactInfo.w;
  if(radius<=0.||dist>=radius)return vec2(1.);
  vec4 projected=uContactMatrix*vec4(w,1.);
  vec3 p=projected.xyz/projected.w;
  vec4 plane=uContactPlane*vec4(geometricNormal,-dot(w,geometricNormal));
  float span=uContactInfo.y*projected.w;
  float cosine=min(1.,abs(plane.z)*uContactInfo.z/span);
  // At grazing incidence a single sample can cover several metres of
  // plating. The surrounding environment is the useful light there.
  if(cosine<.035)return vec2(1.);
  float texel=uContactInfo.x*projected.w;
  vec2 size=vec2(textureSize(uContactDepth,0));
  vec2 slope=-plane.xy/(plane.z*size);
  float bias=texel*(.047+.16*(1.-cosine));
  // Reconstruct the plane of the actual face at each sampled texel. This
  // keeps a steep hull clean without detaching thin fins from their shadow.
  vec2 pixel=p.xy*size-.5;
  vec2 centre=floor(pixel+.5),d=pixel-centre;
  vec2 lo=.5*(.5-d),hi=.5*(.5+d);
  lo*=.6+.4*(.5-d);
  hi*=.6+.4*(.5+d);
  vec3 wx=vec3(lo.x,1.-lo.x-hi.x,hi.x);
  vec3 wy=vec3(lo.y,1.-lo.y-hi.y,hi.y);
  vec3 sum=vec3(0.);
  for(int y=0;y<3;y++)for(int x=0;x<3;x++){
    ivec2 delta=ivec2(x-1,y-1);
    float surface=texelFetch(uContactDepth,ivec2(centre)+delta,0).r;
    float gap=(p.z-surface+dot(slope,vec2(delta)-d))*span*projected.w;
    float block=smoothstep(bias,bias+texel*.28,gap)*(1.-smoothstep(89.,196.,gap));
    float contact=1.-smoothstep(.28,7.4,gap);
    vec2 tent=max(vec2(0.),1.-abs(vec2(delta)-d));
    float wide=wx[x]*wy[y];
    sum+=block*vec3(wide,tent.x*tent.y,wide*contact);
  }
  // Blend two normalized footprints by mean blocker proximity. The
  // wider footprint integrates a softer penumbra away from contact.
  float contact=sum.z/max(.015,sum.x);
  float shadow=mix(sum.x,sum.y,.26*contact);
  float fade=(1.-smoothstep(radius*.62,radius,dist))*smoothstep(.035,.21,cosine);
  return vec2(1.)-shadow*fade*vec2(.715+.15*contact,.108+.242*contact);
}

