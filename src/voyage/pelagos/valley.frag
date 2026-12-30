precision highp float;
varying vec2 vPlot;
varying vec3 vWorld,vNormal;
uniform sampler2D uMap,uNoise;
uniform vec3 uEye,sun;
uniform vec4 carriage;
uniform float uTime,uAge,birth,drive,span,uCoarse;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec2 textureAt(vec2 p){return texture2D(uNoise,p).rg;}
void main(){
  vec3 eye=normalize(uEye-vWorld);
  vec3 normal=normalize(vNormal);
  float x=vPlot.x,z=vPlot.y;
  vec2 uv=vec2(x/span,.5-z/150.);
  vec3 paint=texture2D(uMap,uv).rgb;
  vec2 farm=mat2(.974,.213,-.213,.974)*vPlot;
  vec2 turf=textureAt(farm*.0683);
  vec2 detail=textureAt(farm*.378+turf*.051);
  float relief=.318+.537*turf.g+.61*detail.r;
  float shadow=smoothstep(.128,.769,turf.x+.34*detail.y);
  vec3 base=paint*paint;
  base=mix(base,vec3(dot(base,vec3(.21,.69,.1))),.33);
  base*=vec3(.73,.65,.76);
  float ground=smoothstep(.6,.95,sat(dot(normal,eye)));
  float wave=smoothstep(.72*uv.x,.72*uv.x+.179,birth);
  float power=uAge<.5?.87:wave;
  float light=sat(dot(normal,sun));
  float shafts=.5+.5*cos(x*.043+sin(z*.081)*.75);
  vec3 ambient=vec3(.124,.197,.281)+light*vec3(.131,.103,.079);
  ambient+=shafts*shadow*vec3(.117,.112,.051)+drive*vec3(.038,.014,.022);
  ambient+=vec3(.857,.661,.429)*power;
  float d=distance(uEye,vWorld);
  float nearby=1.-smoothstep(63.,209.,d);
  vec3 toCarriage=carriage.xyz-vWorld;
  float induction=exp(-dot(toCarriage,toCarriage)*.00047)*carriage.w;
  ambient+=vec3(.036,.274,.386)*induction;
  if(nearby>.002&&uCoarse<.5){
    float grass=smoothstep(.027,.13,paint.g-min(paint.r,paint.b));
    // Wind disturbs the leaf tops but the planting rows stay on the
    // district grid. The blue channel is uncorrelated seed noise.
    vec2 gust=textureAt(farm*.281-vec2(.029,.004)*uTime);
    vec2 seed=vPlot*vec2(.0077,.016);
    seed.y+=.00114*sin(1.2*x+.79*z+uTime*.86+6.*gust.x);
    float stalk=texture2D(uNoise,seed).b;
    float furrow=.5+.5*cos(12.7*z+gust.x*.68);
    float soil=.17+.48*gust.y+.81*stalk+.32*furrow;
    float stone=.746+.47*stalk;
    relief*=mix(1.,mix(stone,soil,grass),nearby);
    float crop=smoothstep(.62,.89,stalk+.4*gust.x)*pow(gust.x,2.);
    base+=vec3(.148,.167,.021)*nearby*grass*crop;
  }
  vec3 color=base*ambient*relief;
  color+=vec3(.002,.008,.013)*(1.-ground);
  float way=abs(abs(z)-57.);
  float pathGlow=exp(-way*.21)*(.38+.72*sq(cos(x*.341)));
  color+=vec3(.097,.045,.009)*pathGlow;
  if(way<4.){
    // Two lanes with broken centre lines, bright kerbs and recessed
    // lamps. The lines deliberately soften at the far side of the wheel.
    float strip=1.-smoothstep(.042,.129,abs(way-2.11));
    float dashed=(1.-smoothstep(.027,.121,way))*step(.41,fract(x*.2));
    vec3 road=vec3(.011,.019,.028)*(.69+.54*turf.r+power);
    road+=vec3(.144,.171,.159)*(strip+dashed)*nearby;
    float beacon=length(vec2(mod(x+3.,9.2)-4.6,way-2.32));
    road+=vec3(1.136,.581,.156)*(.089*exp(-beacon*.84)+.94*exp(-beacon*4.2));
    color=mix(color,road,nearby*(1.-smoothstep(2.22,2.63,way)));
  }
  float river=7.*sin(x*.023)+3.11*sin(x*.055-1.73);
  float width=6.4+2.9*sin(x*.031+1.9)+1.1*cos(x*.097);
  float edge=abs(z-river)-width+.43*(turf.x-.5)+.27*(detail.y-.5);
  float lamp=mod(x+5.6,13.)-6.5;
  float beacon=length(vec2(lamp,edge-1.13));
  vec3 warm=vec3(1.32,.648,.187);
  color+=warm*(.168*exp(-beacon*.51)+1.41*exp(-beacon*2.94));
  if(edge<1.76){
    vec2 uvWater=farm*vec2(.086,.219);
    vec2 ripple=textureAt(uvWater+vec2(.029,-.009)*uTime+turf*.071);
    vec2 surface=textureAt(uvWater*2.35+vec2(-.038,.011)*uTime+.073*ripple);
    vec2 capillary=textureAt(farm*vec2(.82,.521)+uTime*vec2(-.119,.026));
    vec3 n=normalize(normal+vec3(ripple-.5,surface.r-.5)*.19+
      vec3(capillary-.5,surface.g-.5)*.087*nearby);
    vec3 r=reflect(-eye,n);
    float fresnel=pow(1.-sat(dot(eye,n)),4.);
    float plume=pow(sat(dot(sun,r)),46.);
    float foam=exp(-abs(edge)*2.7)*(.087+.76*ripple.y);
    vec3 water=vec3(.002,.021,.037)*(.57+.43*ripple.r+power);
    water+=vec3(.038,.136,.212)*(max(.0,r.z)*.24+fresnel);
    water+=vec3(.014,.053,.062)*max(.0,capillary.y-.24)*nearby;
    water+=vec3(.046,.161,.179)*nearby*exp(-abs(edge)*.33)*ripple.x;
    water+=vec3(.962,.796,.512)*(.021*foam+.72*plume);
    float shimmer=exp(-abs(lamp+.91*(ripple.r-.5)+.74*(capillary.y-.5))*1.37);
    water+=warm*shimmer*exp(-abs(edge)*.22)*(.07+.41*sq(surface.x));
    float flash=pow(sat(dot(r,normalize(toCarriage))),61.);
    water+=vec3(.018,.423,.941)*induction*(.19+flash*1.9)*(.48+.71*ripple.r);
    float horizon=abs(dot(vec3(.119,-.847,-.518),r)-.406);
    water+=vec3(.046,.19,.294)*exp(-horizon*13.)*(.28+.79*ripple.g);
    color=mix(color*.81,water,1.-smoothstep(-.43,1.76,edge));
  }
  gl_FragColor=vec4(color,1.);
}
