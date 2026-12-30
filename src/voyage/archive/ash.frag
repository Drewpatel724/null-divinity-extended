varying vec3 sky;
uniform vec4 uStyle;
// Polar caps use another projection of the atlas. Bend the stars around
// the remnant, preserving oblique lines as they cross the observer's seam.
vec3 fixedStars(vec3 rd,float lod){
  vec2 st=uv(rd);
  vec3 g=textureLod(uStars,st,lod).rgb;
  if(abs(rd.y)>.73){
    vec3 polar=rd;polar.yz=rotate2(.93)*polar.yz;
    g=mix(g,textureLod(uStars,uv(polar),lod).rgb,smoothstep(.73,.95,abs(rd.y)));
  }
  return g*g*1.16;
}
vec3 veil(vec3 rd,float lod){
  vec3 q=rd;
  q.xz=rotate2(uAtlasSeed.w)*q.xz;
  q.xy=rotate2(uLand.y*.53)*q.xy;
  vec3 p=q+cameraPosition*.000041;
  vec2 st=p.xz+.5*p.y;
  vec2 f=dust(st*.66+uTime*vec2(.00083,-.00044),lod);
  vec2 g=dust(1.67*st+f*.146+uLand.w,lod-.58);
  vec2 h=dust(4.19*st+f*.095+g*.057,lod-.93);
  float r=p.y+.24*(f.r-.46)+.093*(g.r-.46)+.039*(h.g-.47);
  float lane=exp(-4.9*abs(r+.028));
  float ridge=exp(-32.*abs(r-.101));
  float shadow=exp(-18.6*abs(r+.043));
  float glint=pow(sat(.22*f.r+.74*g.r+.48*h.g),3.7);
  vec3 col=mix(uEmber,uIce,smoothstep(-.12,.22,r));
  return (lane+ridge*.72)*(.0013+.054*glint)*col*(1.-.81*shadow);
}
vec3 ember(vec3 ray,float lod){
  float radius=uAtlasSeed.x;
  vec3 tangent=ray-uSunward*dot(ray,uSunward);
  float a=length(tangent);
  float k=smoothstep(.4,.9,dot(ray,uSunward));
  vec3 deflected=normalize(ray-k*tangent*sq(radius)*.49/max(.001,a*a));
  vec3 col=fixedStars(deflected,lod)*.79+veil(deflected,lod);
  if(k<.001)return col;
  vec3 east=normalize(cross(uSunward,vec3(0.,1.,0.)));
  vec3 north=cross(east,uSunward);
  vec2 x=vec2(dot(ray,east),dot(ray,north))/radius;
  float d=a/radius;
  float theta=atan(x.y,x.x)/TAU+.5;
  vec2 v=vec2(theta,log(1.+d));
  vec2 smoke=dust(v*vec2(3.,1.)-vec2(uTime*.0016,uTime*.023),lod);
  vec2 streamer=dust(v*vec2(19.,2.)+smoke*.19-uTime*.007,lod-.9);
  float plasma=sq(.47*smoke.r+.96*streamer.g+.44*streamer.r);
  float across=abs(d-1.);
  float edge=.019+max(.001,fwidth(d))*.5;
  float hot=exp(-across*15.)*(.59+2.1*plasma)+1.7*exp(-across/edge);
  vec3 far=uEmber*(.027*exp(-a*3.1)+.093*exp(-a*8.3));
  vec3 flares=uEmber*plasma*exp(-across*2.9)*.43;
  float blade=exp(-abs(x.y)*33.)*exp(-abs(x.x)*.37);
  vec3 arcs=vec3(1.,.72,.49)*blade*.42;
  vec3 accreted=col+far+flares+arcs;
  vec3 dark=vec3(.0013,.0014,.0024)+uEmber*.021*plasma*pow(sat(d),3.);
  col=mix(col,mix(dark,accreted,smoothstep(1.-edge,1.+edge,d)),k);
  return col+mix(uEmber,vec3(1.16,.92,.68),sat(hot*.33))*hot*k;
}
// Triplanar sampling avoids latitude streaks from projecting the whole
// visible hemisphere onto a single plane.
vec2 strata(vec3 site,vec3 weight,float lod){
  vec2 x=dust(site.yz+vec2(.129,.32),lod);
  vec2 y=dust(site.zx+vec2(.839,.43),lod);
  vec2 z=dust(site.xy,lod);
  return x*weight.x+y*weight.y+z*weight.z;
}
// Intersect each translated hemisphere. The exposed cap comes from the
// splitting plane, so its outline and its parallax match the rocky skin.
vec3 planet(vec3 c,vec3 d,float lod){
  float radius=uLand.x;
  vec3 p=(cameraPosition-uSphere)/radius;
  vec3 axis=vec3(cos(uLand.y),sin(uLand.y),uLand.z);
  axis=normalize(axis);
  float spread=uLand.w;
  float nearest=1000.;
  float height=1000.;
  vec3 hit=vec3(0.);
  vec3 normal=axis;
  float cut=0.,side=1.;
  for(int i=0;i<2;i++){
    float s=float(i)*2.-1.;
    vec3 center=p-axis*spread*s;
    float a=-dot(center,d);
    if(a<0.)continue;
    vec3 tangent=center+d*a;
    float h=length(tangent);
    float mask=s*dot(axis,tangent);
    if(mask>-.04)height=min(height,h-1.);
    if(h>1.)continue;
    float t=max(0.,a-sqrt(max(0.,1.-h*h)));
    float e=dot(d,axis)*s;
    vec3 at=center+t*d;
    float cap=0.;
    if(s*dot(at,axis)<0.){
      if(e<=.00001)continue;
      t=-s*dot(center,axis)/e;
      at=center+t*d;
      if(dot(at,at)>1.)continue;
      cap=1.;
    }
    if(t<nearest){
      nearest=t;hit=at;cut=cap;side=s;
      normal=mix(at,-axis*s,cap);
    }
  }
  if(nearest>900.)return c+uIce*.14*exp(-max(0.,height)*22.);
  vec3 sun=normalize(uSunward+vec3(0.,.14,.24));
  vec3 hitp=hit;
  hitp.xy=rotate2(uAtlasSeed.w)*hitp.xy;
  hitp.xz=rotate2(.027*side*uTime+uAtlasSeed.y)*hitp.xz;
  vec3 weight=abs(hitp);
  weight=weight*weight*weight;
  weight/=max(.0001,weight.x+weight.y+weight.z);
  vec3 site=hitp*(.51+.24*uState.w);
  site.y*=1.+.28*step(.5,mod(uStyle.x,2.));
  vec2 a=hitp.xy*.48+.47*hitp.z;
  vec2 b=strata(site,weight,lod-.57);
  vec2 r=strata(site*3.87+b.xyx*.093,weight,lod-.9);
  vec2 h=dust(11.7*a+r*.093,lod-.68);
  if(uCoarse<.5)h=mix(h,strata(site*10.4+r.xyx*.051,weight,lod-.54),.55);
  float continent=.71*b.x+.39*r.r+.16*h.g;
  float sediment=.38*b.y+.27*r.g+.42*h.r;
  float coast=smoothstep(.47,.575,continent);
  float occlusion=smoothstep(.14,.72,sediment);
  vec3 n=normalize(normal+.16*vec3(r.g-.43,b.x-.5,h.x-.5));
  float fault=abs(.41*b.y+.34*r.x+.21*h.y-.55);
  float channel=exp(-fault*239.);
  float ice=step(1.5,uStyle.x)*step(uStyle.x,2.5);
  float ndl=dot(n,sun);
  float dawn=sat(.34+ndl);
  float f=pow(sat(1.+dot(normal,d)),2.7);
  float cloud=smoothstep(.59,.82,.56*b.r+.66*r.g+.14*h.r);
  float ridge=pow(sat(sediment),2.6);
  vec3 albedo=mix(vec3(.011,.039,.068),mix(vec3(.077,.055,.046),vec3(.54,.45,.41),ridge),coast);
  albedo=mix(albedo,vec3(.44,.51,.54),cloud*.67);
  albedo=mix(albedo,vec3(.24,.43,.6),ice*coast*.51);
  vec3 lithosphere=albedo*(vec3(.21,.35,.49)*.15+uEmber*(.01+.86*dawn)*occlusion);
  lithosphere+=uIce*(.013+.047*smoothstep(.37,.47,continent))*(.13+f);
  lithosphere+=uIce*(.41+.85*dawn)*pow(f,3.)+uEmber*.63*pow(f,2.)*dawn;
  // Lines of lit windows are confined to the surviving coastal band.
  vec2 roads=abs(fract((a+r*.002)*vec2(115.,188.))-.5);
  float city=(1.-smoothstep(.0,.11,min(roads.x,roads.y)))*smoothstep(.61,.77,h.y);
  city*=1.-smoothstep(.03,.087,abs(continent-.53));
  lithosphere+=vec3(1.1,.37,.083)*city*(.12+.84*uState.y);
  if(cut>.5){
    float depth=length(hit);
    float band=depth+.062*(r.x-.5)+.026*(h.x-.5);
    float vein=pow(.5+.5*cos(89.*band),7.);
    float core=1.-smoothstep(.14,.39,depth);
    lithosphere=vec3(.024,.013,.009)+uEmber*(.095+.33*vein+.68*core)*(.11+sediment);
    lithosphere+=vec3(1.,.33,.074)*(1.1*exp(-abs(band-.957)*126.)+.29*exp(-abs(band-.639)*80.));
    lithosphere*=.38+.52*r.x+.41*sat(ndl);
  }else{
    float edge=sat(dot(hit,axis)*side);
    float stress=channel*exp(-edge*3.2)+.093*exp(-fault*71.);
    lithosphere+=mix(uEmber,uIce,ice)*stress*(.87+.32*h.g)*(1.-cloud*.9);
    lithosphere+=vec3(1.1,.24,.054)*exp(-edge*48.)*(.17+.92*h.r);
  }
  return lithosphere;
}
void main(){
  vec3 rd=normalize(sky);
  float lod=max(0.,log2(706.*length(dFdy(rd)))-.43);
  vec3 c=planet(ember(rd,lod),rd,lod);
  float k=sat(dot(rd,uSunward));
  c+=uIce*.007+uEmber*(.008+.031*pow(k,7.));
  gl_FragColor=vec4(c,1.);
}
