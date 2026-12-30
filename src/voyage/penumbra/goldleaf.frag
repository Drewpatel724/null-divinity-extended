varying vec2 vUv,vPart;
varying vec3 vP,vWorld,vNormal;
uniform vec3 uEye,uLocalKey,uLocalSun,uLocalRim;
uniform vec4 uDeploy,uSignal;
uniform float uTime,uCoarse,uAge;
uniform sampler2D uAlloy,uNoise,uStars;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float stripe(float x,float r){
  float f=max(.00001,.57*fwidth(x));
  float v=1.-smoothstep(r-f,r+f,abs(fract(x+.5)-.5));
  return mix(v,2.*r,smoothstep(.19,.56,f));
}
float pulse(float x){return exp(-32.*abs(fract(x+.5)-.5));}
vec3 reflectance(vec3 R,float rough){
  vec2 s=vec2(.5+atan(R.x,-R.z)/6.28318531,.5+asin(clamp(R.y,-1.,1.))*.318309886);
  vec3 image=texture2D(uStars,s,rough*4.).rgb;
  float strip=exp(-abs(R.y-.082*R.x)*mix(39.,11.,rough))*pow(.56+.43*dot(R,uLocalSun),2.);
  float term=pow(sat(dot(uLocalSun,R)),mix(52.,7.,rough));
  return .034+.65*image*image+uLocalRim*sq(sat(.39+.53*R.y))*.47+
    (1.32*strip+.92*term)*uLocalKey;
}
void main(){
  float kind=vPart.x;
  vec3 V=normalize(uEye-vWorld),N=normalize(vNormal);
  vec3 L=uLocalSun,H=normalize(V+L);
  float t=sat((length(vP.xy)-68.)/252.);
  float u=vUv.x;
  float live=uDeploy.x,extended=uDeploy.y,current=uDeploy.z,wake=uDeploy.w;
  float tap=uSignal.y+.71*uSignal.z+.53*uSignal.w;
  vec3 path=vec3(.076,1.077,1.61);
  vec3 heat=vec3(1.92,.592,.091);
  vec3 gold=vec3(.876,.347,.084),silver=vec3(.239,.31,.361);
  vec3 ink=vec3(.017,.032,.061);
  float rush=pulse(t*.89-uTime*.21);
  float wave=wake*exp(-11.1*abs(t-.61*uSignal.x));
  vec3 fire=mix(path,heat,extended);
  float rough=.35;
  vec3 c=gold,em=vec3(0.);
  float shading=.73;
  if(kind<.5){
    // A double layer of honeycomb foil. Integral cells wrap the complete
    // span and unroll with the contact geometry. Keep the distant grid's
    // average coverage when individual bus bars fall below one pixel.
    vec2 p=vUv*vec2(12.,41.);
    vec2 ex=floor(p*vec2(1.,1.));
    float id=fract(sin(dot(ex,vec2(195.7,73.3)))*1211.77);
    float width=fwidth(p.y)+fwidth(p.x);
    vec2 d=fract(p)-.5;
    float frame=max(stripe(p.x,.029),stripe(p.y,.047));
    float small=max(stripe(p.x*5.,.043),stripe(p.y*5.,.031));
    float oct=max(abs(d.y),max(.8*abs(d.x)+.59*abs(d.y),abs(d.x)));
    float hex=mix(smoothstep(.377,.45,oct),.36,smoothstep(.34,.96,width));
    float diagonal=max(stripe((p.x+p.y)*.5,.016),stripe((p.x-p.y)*.5,.016));
    vec2 roughness=texture2D(uNoise,vUv*vec2(4.,16.)).rg;
    vec3 tangent=normalize(cross(N,normalize(vWorld-uEye+vec3(.47,.82,-.41))));
    float fold=sin(u*18.84955+sin(t*11.)*.77);
    N=normalize(N+tangent*(.067*fold+.037*(roughness.x-.5))+
      cross(N,tangent)*(.046*roughness.y+.069*(id-.5)*(1.-smoothstep(.22,.69,width))));
    // Alternating absorption beds and dichroic leaves. A radial strip
    // between the two layers stays nearly black even against the disk.
    float trough=abs(u*2.-1.);
    float core=1.-smoothstep(.082,.115,trough);
    float bed=smoothstep(.234,.256,trough)*(1.-smoothstep(.877,.906,trough));
    float filmStrength=.31+.19*fold+.39*id;
    vec3 film=mix(vec3(.113,.019,.004),vec3(.905,.418,.052),filmStrength);
    vec3 coating=mix(vec3(.007,.023,.044),vec3(.039,.078,.106),id);
    coating+=vec3(.024,.069,.16)*sq(fold*.5+.5);
    film=mix(film,coating,bed);
    film=mix(film,ink,.89*core);
    vec3 foil=vec3(.542,.218,.046);
    if(uAge<.5)film=mix(film,silver,.25);
    if(uAge>1.5)film=mix(film,vec3(.25,.043,.136),.13);
    float polka=1.-smoothstep(.3,.43,width);
    float etch=stripe(p.y*16.,.055);
    c=mix(film,mix(ink,foil,.42*extended),.59*hex);
    c=mix(c,ink,.87*frame);
    c=mix(c,foil,.53*diagonal);
    c=mix(c,gold,.16*etch*polka);
    c*=.97-.33*small;
    float rim=1.-smoothstep(.011,.026,min(u,1.-u));
    c=mix(c,gold,rim);
    float advance=pulse(-.71*vUv.y+.024*floor(24.*u)-.13*uTime);
    float bus=frame+diagonal*.47;
    float area=sin(t*3.14159);
    float band=step(.09,trough)*step(trough,.18);
    float centre=step(.9,trough)*step(trough,.944);
    em+=fire*bus*(.011+.017*live+advance*live*.51+wave*2.1);
    em+=heat*area*current*(.031+.072*id+.036*fold)*(1.-.77*bed)+path*tap*(.047+frame*.5);
    em+=fire*rim*.37+heat*(.19+.09*fold)*band+path*.086*centre;
    em+=wave*vec3(2.,.7,.19)*area;
    rough=.195+frame*.56;
    shading=.93;
  }else{
    vec3 textureA=texture2D(uAlloy,vP.xy*.059+vP.z*.021).rgb;
    vec3 B=normalize(cross(N,vec3(.18,.91,.31)));
    N=normalize(N+(textureA.r-.5)*B*.124+(textureA.g-.5)*cross(N,B)*.071);
    if(kind>3.5)c=kind<4.5||kind>7.5?ink:silver;
    if(abs(kind-8.)<.3){
      float rib=.5+.5*cos(vUv.x*100.531);
      float band=stripe(vUv.y*14.,.084);
      float recess=step(.75,rib)*smoothstep(.046,.056,vUv.y)*smoothstep(.15,.21,1.-vUv.y);
      c=mix(ink,silver,rib*.28);
      c*=1.-band*.66;
      em+=fire*recess*(.043+.25*pulse(vUv.y-uTime*.47));
    }
    c*=.84+.25*textureA.b;
    if(kind<1.5)c=silver;
    if(abs(kind-3.)<.3||abs(kind-10.)<.3)em+=fire*(.65+.46*live+1.7*rush+wave*2.1);
    if(abs(kind-6.)<.3)em+=mix(heat,path,tap)*2.;
    if(abs(kind-4.)<.3)em+=heat*current*.12;
    shading=kind>7.5?.67:1.;
  }
  float back=step(dot(N,V),0.);
  if(back>.5)N=-N;
  vec3 R=reflect(-V,N);
  float f=pow(1.-sat(dot(N,V)),3.);
  float s=.29+.62*sat(dot(N,L));
  s+=abs(dot(N,L))*.15;
  vec3 surface=c*(.114+uLocalKey*s)+.021*uLocalRim;
  vec3 mirror=orbitalLight(R,rough,reflectance(R,rough));
  float spec=pow(sat(dot(N,H)),77.);
  if(kind<.5){
    surface+=(mirror+uLocalKey*spec)*(.019+f*.43+c*.61);
    surface*=.76+.17*extended;
  }else{
    surface+=mirror*(.037+f*.54+c*.43)+uLocalKey*spec*.674;
  }
  surface*=shading;
  gl_FragColor=vec4(surface+em,1.);
}
