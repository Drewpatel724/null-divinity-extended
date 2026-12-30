varying vec3 w,n,paint;
varying vec2 uvPart;
uniform vec3 uEye,uPole,uLamp,uKey;
uniform float uTime,uHorizon,uImage,uFinal,uCoarse,uSignal,uShadow,uProbe;
uniform sampler2D uAlloy,uNoise,uStars,uLampMap;
uniform mat4 uLampVP;
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
float contact(vec3 normal){
  if(uShadow<.001||uImage>.5)return 1.;
  vec3 p=(uLampVP*vec4(w,1.)).xyz;
  float d=max(abs(p.x-.5),abs(p.y-.5));
  if(d>.497||p.z<0.||p.z>1.)return 1.;
  vec3 axis=mat3(uLampVP)*normal*vec3(74.,74.,-240.);
  if(abs(axis.z)<.057)return 1.;
  vec2 slope=axis.xy/axis.z;
  vec2 q=p.xy*1024.-.5;
  vec2 center=floor(q+.5),f=q-center;
  float total=0.,dark=0.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){
    vec2 offset=vec2(x,y)-f;
    float z=texelFetch(uLampMap,ivec2(center)+ivec2(x,y),0).r;
    float gap=(p.z-z)*240.+dot(slope,offset)*(74./1024.);
    float weight=max(0.,1.-.45*dot(offset,offset));
    dark+=smoothstep(.008,.039,gap)*weight*weight;
    total+=weight*weight;
  }
  return 1.-uShadow*dark/total*smoothstep(.06,.27,abs(axis.z))*(1.-smoothstep(.38,.496,d));
}
vec3 field(vec3 r){
  float y=r.y+.108;
  float bend=abs(dot(r,uPole)-cos(uHorizon));
  vec3 hot=vec3(1.3,.541,.227),silver=vec3(.29,.51,.96);
  vec2 st=vec2(.5+.5*atan(r.x,-r.z)/PI,.5+asin(clamp(r.y,-1.,1.))/PI);
  vec3 sky=textureLod(uStars,st,2.85).rgb;
  // The two bright disk images also serve as broad strip lights.
  float plasma=.27+textureLod(uNoise,st*vec2(2.,3.8)-uTime*.003,2.).r;
  vec3 img=.82*sky*sky+vec3(.028,.046,.094);
  img+=hot*(exp(-8.*abs(y))*.72+.45*exp(-abs(y-.12)*24.)+1.7*exp(-bend*21.))*plasma;
  img+=silver*(.11+exp(-abs(r.y-.56)*17.)+.47*exp(-abs(y+.59)*22.));
  return img;
}
void main(){
  float id=floor(.5+paint.x);
  vec3 N=normalize(n),V=normalize(uEye-w);
  if(dot(N,V)<0.)N=-N;
  float range=distance(uEye,w);
  float nearPart=1.-smoothstep(45.,162.,range);
  vec2 uv=uvPart+paint.z*17.;
  vec2 d=uv*.27;
  vec4 plate=texture2D(uAlloy,d);
  float grain=texture2D(uNoise,uv*vec2(.078,.77)).b;
  vec2 wear=texture2D(uNoise,d*.29).rg;
  float m=wear.r;
  vec3 dx=dFdx(w),dy=dFdy(w);
  vec2 du=dFdx(d),dv=dFdy(d);
  bool enamel=id==3.||id==6.||id==12.;
  bool lamp=id==7.||id==8.||id==9.||id==13.;
  float rough=.38;
  if(!lamp&&nearPart>.001&&uCoarse<.5){
    vec3 v=cross(dy,N),u=cross(N,dx);
    vec3 tx=du.x*v+dv.x*u,ty=du.y*v+dv.y*u;
    float scale=inversesqrt(max(1.e-11,max(dot(tx,tx),dot(ty,ty))));
    float coat=id==0.||id==1.||id==4.?1.31:.49;
    vec2 slope=(plate.rg-.5)*coat+.094*vec2(grain-.5,m-.5);
    N=normalize(N+nearPart*scale*(tx*slope.x+ty*slope.y));
    rough=.165+.43*plate.a;
  }
  vec3 metal=vec3(.089,.109,.15);
  if(id==1.)metal=vec3(.47,.536,.69);
  if(id==2.)metal=vec3(.75,.382,.094);
  if(id==3.)metal=uProbe>.5?vec3(.064,.095,.142):vec3(.78,.703,.55);
  if(id==4.)metal=vec3(.054,.116,.275);
  if(id==5.)metal=vec3(1.,.62,.27);
  if(id==6.)metal=uProbe>.5?vec3(.91,.82,.69):vec3(.026,.027,.038);
  if(id==10.)metal=vec3(.042,.043,.046);
  if(id==11.)metal=vec3(.67,.17,.053);
  if(id==12.)metal=vec3(.825,.858,.94);
  float tarnish=smoothstep(.62,.86,wear.y+.17*m+.071*grain);
  if(id==5.||id==2.||id==11.)metal=mix(metal,vec3(.13,.168,.132),.77*tarnish);
  float visibility=contact(normalize(n));
  if(uImage>.5)visibility=1.;
  float facing=sat(dot(N,V));
  float edge=pow(1.-facing,3.7);
  vec3 R=reflect(-V,N);
  vec3 key=uKey,rim=normalize(vec3(.73,.38,-.52));
  vec3 K=vec3(1.18,.62,.29),F=vec3(.42,.68,1.24);
  float textureAO=mix(1.,.103+.91*plate.b,nearPart*(enamel?.21:.81));
  float occ=paint.y*textureAO*(.57+.44*m+.19*grain)*(.61+.39*visibility);
  occ*=1.-.23*tarnish;
  vec3 diffuse=vec3(.02,.033,.061)+.11*mix(F,K,.5-.5*N.y);
  diffuse+=K*(.076+1.19*visibility*max(0.,dot(key,N)))+F*.33*max(0.,dot(N,rim));
  diffuse+=uLamp*uSignal*(.034+.024*dot(N,V));
  float ks=max(0.,dot(R,key)),fs=max(0.,dot(R,rim));
  vec3 spec=field(R)*(.41+.47*edge);
  spec+=visibility*K*(pow(ks,31.)*1.34+5.*pow(ks,221.)) + F*(pow(fs,30.)*.97+3.8*pow(fs,196.));
  spec*=1.28-.81*rough;
  vec3 c=metal*(diffuse*(enamel?.66:.32)+spec*(enamel?.17:.83))*occ;
  c+=spec*(.014+.16*edge);
  if(lamp){
    vec3 color=id==7.?vec3(2.45,.74,.102):id==8.?vec3(.094,.91,2.82):uLamp;
    if(id==7.&&uProbe>.5)color=vec3(1.79,2.23,3.01);
    if(id==13.)color=mix(vec3(1.57,.7,.26),vec3(.65,.88,1.33),paint.z);
    c=color*(.62+.18*paint.z+.21*uSignal)*paint.y;
  }
  if(uImage>.5){
    float y=dot(V,normalize(vec3(.1,1.,.1)));
    vec3 chilled=mix(c,c.bgr,.71)*vec3(.77,1.07,1.53);
    c=.87*chilled+(edge*.33+.061+.11*pow(abs(y),3.))*F;
    if(lamp)c+=chilled*.85;
  }
  c+=uFinal*mix(vec3(.21,.362,.61),vec3(.81,.341,.11),sat(.35+.5*N.y+.28*N.z))*(.136+.68*edge);
  gl_FragColor=vec4(c,1.);
}
