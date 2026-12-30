precision highp float;
varying vec3 vWorld,vNormal,vObject,vPaint;
varying vec2 vTex;
uniform sampler2D uAtlas,uAlloy,uNoise,uStars;
uniform vec3 uEye,vBody,vSun,vDirection;
uniform float uAge,uTime,uCoarse,vDomain,vRadius,vFlare;
const float TAU=6.28318531;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec2 noiseAt(vec2 uv){return texture2D(uNoise,uv).rg;}
vec3 clearCoat(vec3 n,vec2 slope,vec3 dx,vec3 dy,vec2 tx,vec2 ty){
  vec3 v=cross(dy,n),u=cross(n,dx);
  vec3 x=v*tx.x+u*ty.x,y=v*tx.y+u*ty.y;
  float d=max(dot(x,x),dot(y,y));
  return normalize(n+(slope.x*x+slope.y*y)*inversesqrt(max(1.e-12,d)));
}
vec3 lights(float i){
  if(i==5.)return vec3(.079,1.41,1.72);
  if(i==6.)return vec3(2.1,.747,.119);
  if(i==7.)return vec3(1.92,1.67,1.24);
  if(i==8.)return vec3(2.31,.17,.031);
  if(i==17.)return vec3(1.43,.89,.53);
  return vec3(.16,.41,1.33);
}
vec3 weather(float i,vec2 n,vec3 patina){
  if(i==2.)return vec3(.93,.51,.144)*patina;
  if(i==12.)return vec3(.56,.217,.063)*patina;
  if(i==13.)return mix(vec3(.51,.42,.347),vec3(.84,.871,.85),n.y);
  if(i==3.||i==14.)return vec3(.091,.117,.159);
  if(i==0.)return vec3(.049,.047,.037);
  if(i==4.)return vec3(.21,.249,.297);
  if(i==11.)return vec3(.43,.592,.71);
  if(i==20.)return vec3(.026,.078,.117);
  if(i==15.)return mix(vec3(.034,.024,.021),vec3(.084,.077,.071),n.x);
  return vec3(.31,.387,.432);
}

void main(){
  float i=floor(vPaint.x+.5),seed=vPaint.y,charge=vPaint.z;
  bool hall=vDomain<.5,orbit=vDomain>1.5;
  vec3 metallic=vec3(1.,.79,.57),azure=vec3(.141,.52,.83);
  vec3 w=vWorld,view=normalize(uEye-w);
  float distance=length(uEye-w);
  vec3 beacon=hall?vec3(.0,14.,-507.):vBody;
  vec3 source=beacon-w;
  vec3 S=orbit?normalize(vSun-w):vDirection;
  vec3 B=normalize(source);
  float dist=length(source),r=hall?122.:vRadius;
  float falloff=min(1.,r/max(dist,.01));
  float illumination=orbit?min(1.4,2.3*vFlare/max(.01,length(vSun-w))):1.;
  vec3 n=normalize(vNormal);
  float ao=1.;
  vec2 uv=vTex*(hall?.0113:.0291);
  vec3 atlas=texture2D(uAtlas,uv).rgb;
  vec3 narrow=texture2D(uAtlas,uv*5.4).rgb;
  vec2 cloud=noiseAt(uv*.31+vec2(.21,seed));
  vec2 layer=noiseAt(uv*2.47+.12*cloud);
  vec2 steel=uv*vec2(1.53,2.41);
  vec4 plate=texture2D(uAlloy,steel);
  float rough=clamp(.18+.51*plate.w+.24*layer.x,.087,.82);
  vec2 slope=plate.xy*2.-1.;
  if(uCoarse<.5){
    vec4 micro=texture2D(uAlloy,vTex*.54);
    slope+=.34*(2.*micro.rg-1.);
    ao=mix(.76,1.11,plate.b)*mix(.79,1.15,micro.b);
    n=clearCoat(n,slope*.37,dFdx(w),dFdy(w),dFdx(steel),dFdy(steel));
  }
  if((i>=5.&&i<=10.)||i==17.||i==16.){
    float power=i==17.?.51+.21*sin(seed*71.+uTime*1.19):.81;
    float finish=.63+.27*narrow.r+.31*plate.b;
    gl_FragColor=vec4(lights(i)*power*finish*charge,1.);
    return;
  }
  bool gilt=i==12.||i==2.;
  bool glass=i==20.||i==11.;
  bool stone=i==15.;
  float foil=glass?.91:gilt?.78:stone?.14:.43;
  float corrosion=smoothstep(.49,.83,.59*cloud.y+.29*layer.x+.17*plate.a);
  vec3 metal=weather(i,layer,mix(vec3(1.),vec3(.28,.68,.52),corrosion*.79));
  float facets=.29+.39*atlas.r+.26*narrow.r+.24*plate.b+.23*layer.y;
  float roughness=rough*(glass?.41:gilt?.69:1.);
  float cavity=smoothstep(.11,.71,plate.b);
  ao*=.53+.55*cavity;
  if(i==3.)ao*=.76+.17*cos(vObject.y*193.);
  if(i==13.)ao*=1.-.39*corrosion;
  if(glass&&orbit){
    // The collector faces carry scored silicon wafers under the
    // polished base. Use a footprint to fade seams at long range.
    vec2 cell=vTex*vec2(1.1,.84);
    vec2 tile=abs(fract(cell)-.5);
    vec2 aa=min(vec2(.5),fwidth(cell));
    float gap=max(smoothstep(.431-aa.x*.44,.489+aa.x*.63,tile.x),
      smoothstep(.433-aa.y*.41,.49+aa.y*.64,tile.y));
    metal*=mix(vec3(.81,.91,1.12),vec3(.173,.21,.24),gap);
  }
  vec3 refl=reflect(-view,n);
  float grazing=pow(1.-sat(dot(view,n)),4.);
  float key=sat(dot(n,S));
  float back=sat(dot(n,B));
  float image=dot(refl,S);
  float bounce=dot(refl,B);
  float horizon=exp(-abs(refl.y+.17)*9.);
  float edge=exp(-abs(refl.y-.46)*13.);
  vec3 H=normalize(S+view);
  float k=sq(roughness);
  float h=max(.0,dot(n,H));
  float glint=sq(k)/max(.000073,sq(1.+sq(h)*(sq(k)-1.)));
  vec3 emitter=metallic;
  if(orbit)emitter=vec3(1.33,.677,.241);
  if(!hall&&!orbit)emitter=vec3(1.24,.719,.417);
  vec3 env=vec3(.014,.021,.034);
  if(hall){
    float arch=.5+.5*cos(atan(refl.x,refl.z)*24.);
    env+=metallic*(.04+.16*arch)*smoothstep(-.14,.53,refl.y);
    env+=azure*(.083+.83*horizon+.35*edge);
  }else if(orbit){
    vec2 st=vec2(atan(refl.x,-refl.z)/TAU+.5,asin(clamp(refl.y,-1.,1.))*2./TAU+.5);
    vec3 stars=textureLod(uStars,st,1.+7.*roughness).rgb;
    env+=stars*stars*1.18+azure*horizon*.28;
    if(dot(S,B)>0.){
      float gap=length(S-B);
      illumination*=.12+.88*smoothstep(falloff-.014,falloff+.04,gap);
    }
  }else{
    env+=azure*(.024+.47*horizon)+emitter*edge*.21;
    illumination*=.26+.74*smoothstep(-.12,.21,dot(-B,S));
  }
  float hot=pow(sat(image),23.)*.86+pow(sat(image),147.)*3.49;
  float lamp=pow(sat(bounce),31.)*1.42+pow(sat(bounce),9.)*.41;
  float rim=pow(sat(dot(refl,normalize(vec3(.67,-.067,.71)))),17.);
  vec3 specular=env*(.59+.67*grazing);
  specular+=emitter*illumination*(hot+.093*min(8.,glint)*key);
  specular+=azure*(lamp*falloff*1.31+.44*rim);
  vec3 fill=vec3(.034,.051,.073)*(.76+.54*n.y);
  fill+=emitter*illumination*(.018+.91*key);
  fill+=azure*(.034+.52*back*falloff);
  fill+=vec3(.07,.056,.041)*sat(dot(n,normalize(vec3(.67,.41,.71))));
  vec3 c=metal*fill*mix(.61,.36,foil);
  c+=specular*(metal*.84+vec3(.054))*foil;
  c*=ao*facets*(.67+.41*seed);
  c+=grazing*vec3(.043,.092,.149)*(.21+.91*foil);
  c+=atlas.b*vec3(.044,.259,.29)*.13;
  if(i==4.)c+=vec3(1.21,.691,.294)*(atlas.g+.49*narrow.g)*(.63+.34*seed);
  if(stone){
    float capillary=abs(.41*cloud.y+.47*layer.y+.17*plate.w-.497);
    c+=vec3(.14,.061,.017)*exp(-85.*capillary);
  }
  if(hall){
    vec3 stain=texture2D(uNoise,w.xy*.0041+vec2(w.z*.003,.0)).rgb;
    float lobe=sq(.34*stain.r+.83*stain.g);
    c*=.71+.37*lobe;
    float caustic=exp(-71.*abs(stain.y+.24*cloud.y-.747));
    c+=vec3(.06,.35,.46)*falloff*back*(.14+.54*caustic);
  }
  vec3 haze=hall?vec3(.073,.128,.154):orbit?vec3(.023,.031,.047):vec3(.042,.099,.163);
  c=mix(c,haze,1.-exp(-distance*(hall?.00039:orbit?.00023:.00074)));
  if(uAge<.5)c=mix(c,c.rbg*vec3(1.37,1.11,.84),.19);
  if(uAge>1.5)c=mix(c,c.rbg*vec3(1.03,.61,1.61),.23);
  gl_FragColor=vec4(max(c,vec3(.0001)),1.);
}
