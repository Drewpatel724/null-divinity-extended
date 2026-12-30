varying vec3 vN,vLocal,vEye;
uniform sampler2D uNoise,uStars,uEtch;
uniform vec3 uAccent;
uniform float uTime,uRadiance,uStrike,uCoarse;
const float tau=6.28318531;
vec2 coords(vec3 n){
  return vec2(.5+atan(n.x,-n.z)/tau,.5+asin(clamp(n.y,-1.,1.))*.31830989);
}
vec3 cavity(vec3 ro,vec3 rd,float depth){
  vec3 q=ro+rd*depth;
  vec3 exitNormal=normalize(q+rd*depth);
  vec3 sky=refract(rd,-exitNormal,1.51);
  if(dot(sky,sky)<.001)sky=reflect(rd,exitNormal);
  vec3 back=textureLod(uStars,coords(sky),1.34).rgb;
  vec3 stars=back*back*1.38;
  float r=length(q),a=atan(q.y,q.x)/tau;
  float angle=a+uTime*.016;
  float h=angle*3.+r*1.23;
  vec2 layer=texture2D(uNoise,vec2(h,.814*r-uTime*.02)+q.z*.17).rg;
  vec2 caustic=texture2D(uNoise,vec2(h*4.,r*4.1)+layer*.29-uTime*.024).rg;
  float f=abs(r-.305-.015*layer.x);
  float glow=exp(-9.*f);
  float density=pow(.23+layer.y*.39+caustic.x*.57+caustic.y*.18,3.);
  float halo=exp(-148.*f)*5.6+exp(-34.*f)*1.1;
  vec3 fire=uAccent*(.21+.79*density)*(.29+glow*1.31);
  fire+=vec3(1.,.92,.84)*halo+uAccent*glow*(.41+layer.x);
  // The bearing marks are engraved into three internal laminae, each
  // at a different optical depth. They slide apart at oblique angles.
  for(int i=0;i<3;i++){
    float s=float(i);
    vec3 pt=q+rd*(.27-.26*s);
    float d=length(pt.xy)-.46+s*.061;
    float t=atan(pt.y,pt.x)+uTime*(.53-s*.41);
    float ticks=smoothstep(.3,.65,cos(t*(32.+s*16.)));
    float line=exp(-140.*abs(d))*(.16+.41*ticks);
    float graduations=exp(-52.*abs(d))*smoothstep(.82,.93,cos(t*12.));
    fire+=uAccent*(line+.63*graduations);
  }
  float occult=smoothstep(.273,.314,r);
  return stars*(.12+.45*occult)+fire*(.025+.92*occult);
}
void main(){
  vec3 I=normalize(vLocal-vEye);
  vec3 s=normalize(vLocal);
  vec3 n=normalize(mix(vN,s,.23));
  vec3 ray=refract(I,n,.663);
  float depth=max(.01,-dot(vLocal,ray));
  vec3 p=cavity(vLocal,ray,depth);
  vec3 refl=reflect(I,n);
  vec2 uv=coords(refl);
  vec3 star=textureLod(uStars,uv,.52).rgb;
  vec4 sky=texture2D(uEtch,uv*vec2(2.,1.));
  float f=pow(1.-max(0.,-dot(n,I)),4.);
  float strip=exp(-16.*abs(refl.y-.32))+.36*exp(-71.*abs(refl.y+.16));
  float glint=max(dot(normalize(vec3(.16,.787,-.61)),refl),0.);
  vec3 film=vec3(.84,.97,1.08)*(strip*sky.r*1.45+4.1*pow(glint,128.));
  film+=uAccent*.26*sky.r+star*star;
  p=p*(.16+.67*uRadiance)*(.91-.35*f)+film*(.31+1.64*f);
  p+=uAccent*(.13*f+.043*sky.a)+vec3(.76,.88,1.11)*uStrike*(.53+f);
  gl_FragColor=vec4(p,1.);
}
