precision highp float;
uniform mat4 modelMatrix;
varying vec3 vN,vP,vPosition;
varying vec2 vFinish;
uniform vec3 uEye,uEast;
uniform float uMorning,uRegion,uCurrent,uBorrowed;
uniform sampler2D uAlloy,uStars;
const float PI=3.141592654;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec3 highlights(vec3 N,vec3 V,vec3 L,vec3 F0,float rough){
  float nv=max(.0001,dot(N,V)),nl=sat(dot(N,L));
  vec3 h=normalize(L+V);
  vec3 f=F0+(1.-F0)*pow(1.-sat(dot(V,h)),5.);
  float a2=sq(sq(rough));
  float d=a2/max(.000001,PI*sq(sq(sat(dot(N,h)))*(a2-1.)+1.));
  float v=.5/max(.0001,nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl));
  return min(vec3(8.),d*v*nl*f);
}
void main(){
  float id=floor(vFinish.x+.5);
  float occ=mix(.12,1.,sat(vFinish.y));
  vec3 V=normalize(uEye-vPosition);
  vec3 N=normalize(vN);
  vec2 uv=vec2(atan(vP.y,vP.x)/6.2831853+.5,vP.z);
  vec4 s=texture2D(uAlloy,uv*vec2(7.,1.76));
  vec4 t=texture2D(uAlloy,uv.yx*vec2(6.34,27.));
  vec3 dx=dFdx(vPosition),dy=dFdy(vPosition);
  vec3 a=cross(dy,N),b=cross(N,dx);
  vec2 u=dFdx(uv),v=dFdy(uv);
  vec3 X=a*u.x+b*v.x,Y=a*u.y+b*v.y;
  vec2 dust=(s.xy-.5)*.15+(t.yx-.5)*.082;
  N=normalize(N+(X*dust.x+Y*dust.y)*inversesqrt(max(1.e-14,max(dot(X,X),dot(Y,Y)))));
  float ndv=sat(dot(N,V));
  float horizon=pow(1.-ndv,4.);
  vec3 albedo=vec3(.019,.051,.073);
  if(id==1.)albedo=vec3(.653,.257,.096);
  if(id==2.)albedo=vec3(.984,.662,.264);
  if(id==3.)albedo=vec3(.908,.813,.697);
  if(id==6.)albedo=vec3(.617,.712,.86);
  if(id==7.)albedo=vec3(.023,.034,.037);
  float ceramic=float(id==3.);
  float rough=clamp(.128+.124*s.a+.096*t.a+.059*ceramic-.054*float(id==7.),.116,.42);
  bool coast=uRegion>10.5;
  vec3 S=coast?uEast:normalize(vec3(.236,.311,-1.));
  vec3 B=normalize(vec3(-.56,.49,.712));
  vec3 tint=coast?mix(vec3(.249,.239,.531),vec3(1.87,.943,.437),uMorning):vec3(1.7,.774,.246);
  vec3 cold=mix(vec3(.216,.766,1.48),vec3(.667,.851,1.),float(coast));
  vec3 lit=mix(vec3(.078,.641,1.52),vec3(1.961,.743,.184),float(coast));
  vec3 V0=mix(albedo,vec3(.041),ceramic);
  vec3 R=reflect(-V,N);
  vec2 sky=vec2(.5+atan(R.x,-R.z)/(2.*PI),.5+asin(clamp(R.y,-1.,1.))/PI);
  vec3 env=textureLod(uStars,sky,rough*6.+1.).rgb;
  vec3 reflected=env*env*.89+.049+cold*(.076+.15*R.y+.51*exp(-abs(R.y+.12)*13.));
  reflected+=tint*(.68*exp(-abs(R.y-.53)*24.)+1.63*pow(sat(dot(R,S)),23.));
  reflected+=cold*(1.6*pow(sat(dot(R,B)),17.)+.97*pow(sat(dot(R,normalize(vec3(.82,-.4,.52)))),33.));
  vec3 glow=lit*(.3+uCurrent)*sq(sat(-dot(N,normalize(vPosition-(modelMatrix[3].xyz)))));
  float diffuse=.18+.66*ceramic;
  vec3 body=albedo*(vec3(.042,.071,.091)+diffuse*(cold*sat(dot(B,N))+.75*tint*sat(dot(S,N))));
  vec3 spec=tint*highlights(N,V,S,V0,rough)*.55+cold*highlights(N,V,B,V0,rough)*.32;
  vec3 c=(body+spec+reflected*mix(V0,vec3(.94),horizon)*(.551-.3*rough))*occ;
  c+=glow*.37+horizon*cold*.092;
  float tick=.5+.5*cos(12.*atan(vP.y,vP.x)-uBorrowed*3.2);
  if(id==4.||id==5.)c=(id==5.?vec3(2.,.791,.16):lit)*(.456+uCurrent*(.539+.571*tick));
  gl_FragColor=vec4(max(vec3(.0001),c),1.);
}
