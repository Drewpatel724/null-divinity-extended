varying vec3 vWorld,vN,vP;
varying vec2 vUv,vCode;
uniform sampler2D uAlloy,uNoise,uStars;
uniform vec3 uEye,uLocalSun,uLocalKey,uLocalRim;
uniform float uTime,uAge,uArmed,uDivide,uBurst,uStop,uPair;
const float pi=3.141592654;
float sat(float s){return clamp(s,0.,1.);}
float sq(float x){return x*x;}
float smoothLine(float q,float s){
  float p=max(.0001,fwidth(q)*.63);
  return 1.-smoothstep(s-p,s+p,abs(q));
}
void main(){
  float k=vCode.x;
  vec3 N=normalize(vN),V=normalize(uEye-vWorld);
  if(dot(N,V)<0.)N=-N;
  vec2 uv=vUv;
  float chisel=0.;
  vec3 pulsar=mix(vec3(.095,1.46,3.17),vec3(2.57,1.4,.287),uArmed);
  if(vCode.y>0.&&vCode.y<1.5)pulsar=mix(pulsar,vec3(3.1,.154,.037),uDivide);
  vec3 ivory=vec3(1.,.893,.692),gold=vec3(.849,.431,.134);
  if(k>9.5){
    float edge=pow(1.-sat(dot(N,V)),1.06);
    float theta=atan(vP.x,vP.y);
    float r=length(vP.xy);
    vec2 s=vec2(theta/(2.*pi),r*.371)+vec2(.097,-.16)*uTime;
    vec3 tex=texture2D(uNoise,s).rgb;
    float pulse=.241*pow(max(0.,sin(32.*r+3.07*uTime-1.1*tex.y)),3.);
    float aim=smoothLine(r-1.44,.099)+smoothLine(r-2.35,.035);
    float wave=texture2D(uNoise,s*vec2(3.,2.)+tex.xy*.075).r;
    float node=pow(sat(1.-abs(cos(6.*theta))),1.61)*(1.-smoothstep(1.54,2.37,abs(r-1.414)));
    float gate=smoothLine(r-2.91,.119)*smoothstep(-.06,.63,cos(theta*2.));
    vec3 em=pulsar*(.06+edge*1.34+.281*wave+.08*tex.g+.28*node+pulse);
    em+=pulsar*(aim*(.79+uArmed)+gate*(1.+1.86*uPair)+2.64*exp(-r*r*3.2));
    em+=uBurst*pulsar*.73;
    if(k>10.5)em=.96*pulsar+3.*em;
    gl_FragColor=vec4(em,1.);return;
  }
  vec3 Al=texture2D(uAlloy,vec2(.083*vP.x+.068*vP.z,.18*vP.y-.053*vP.z)).rgb;
  vec2 xy=vP.xy;
  bool plate=k<.5||abs(k-3.)<.4;
  vec3 tangent=normalize(cross(N,abs(N.y)>.883?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 bit=cross(N,tangent);
  vec2 bevel=vec2(0.);
  float inlay=0.,rank=0.,cut=0.,pip=0.;
  if(plate){
    vec2 e=min(uv,1.-uv)*vec2(1.,1.84);
    float b=min(e.x,e.y);
    bevel=(1.-smoothstep(.0,.082,e))*sign(.5-uv);
    cut=smoothLine(b-.066,.0082);
    inlay=smoothLine(b-.118,.0067);
    float port=length(vec2((uv.x-.5)*.65,uv.y-.68));
    float rim=smoothLine(port-.084,.011);
    float slot=smoothLine(uv.x-.5,.147);
    rank=slot*smoothLine(abs(fract(uv.y*23.)-.5),.175)*smoothstep(.168,.23,uv.y)*(1.-smoothstep(.414,.465,uv.y));
    chisel=clamp(cut+rim+.67*rank,0.,1.);
    pip=.76*smoothLine(port,.037)+.77*smoothLine(uv.x-.325,.012)*smoothLine(uv.y-.461,.24);
    if(uPair>.5)pip+=smoothLine(uv.x-.68,.015)*smoothLine(uv.y-.432,.171);
  }
  N=normalize(N+(.17*bevel.x+.063*(Al.r-.5))*tangent+(.18*bevel.y+.056*(Al.g-.5))*bit);
  vec3 R=reflect(-V,N);
  vec3 key=normalize(-vWorld),H=normalize(V+uLocalSun);
  float dist=length(vP);
  float cuticle=.41+.59*smoothstep(9.94,13.71,dist);
  float incoming=dot(N,uLocalSun);
  vec3 alloy=vec3(.056,.093,.127);
  if(k>.5)alloy=gold;
  if(k>1.5)alloy=vec3(.317,.371,.432);
  if(k>2.5)alloy=vec3(.114,.207,.243);
  if(k>3.5)alloy=vec3(.035,.046,.07);
  if(k>8.5)alloy=mix(vec3(.13,.078,.021),gold,uDivide);
  alloy=mix(alloy,gold,inlay);
  float micro=.72+.49*Al.b;
  vec3 c=alloy*micro*(.194+.552*uLocalKey*sat(incoming)+uLocalRim*.421*sat(N.y+.29));
  vec2 st=vec2(.5+atan(R.x,-R.z)/(pi*2.),.5+asin(clamp(R.y,-1.,1.))/pi);
  vec3 stars=texture2D(uStars,st).rgb;
  float light=exp(-abs(R.y)*17.)*(.41+.73*dot(R,key));
  vec3 sky=stars*stars*1.05+.12*uLocalRim+uLocalKey*max(0.,light)*1.36;
  sky=orbitalLight(R,.266,sky);
  float f=pow(1.-sat(dot(V,N)),3.);
  c+=(.151+f*.8)*sky*(.64+alloy);
  c+=uLocalKey*(1.41*pow(sat(dot(N,H)),78.)+.492*pow(sat(dot(H,N)),11.));
  c+=uLocalRim*1.19*pow(sat(dot(R,normalize(-key+vec3(.1,.6,0.)))),46.);
  c*=cuticle*(1.-chisel*.72);
  c+=pulsar*(.011+.62*pip+.036*inlay);
  if(k>4.5&&k<6.5)c+=ivory*(1.61+.34*sin(uTime));
  if(k>6.5&&k<7.5)c+=pulsar*(.155+.021*micro);
  if(k>7.5&&k<8.5)c+=pulsar*(.49+.44*uArmed+.64*sq(sin(vP.z+uTime*3.14)));
  if(k>8.5){
    // The parting surface exposes the two faces of the collector.
    float theta=atan(xy.y,xy.x);
    float radius=length(xy);
    float q=radius-.22*sin(6.*theta);
    float keyhole=smoothstep(2.6,3.2,radius);
    float spoke=smoothstep(.03,.09,abs(cos(theta*13.)));
    float ring=.58+.38*sin(3.89*q);
    float groove=smoothLine(abs(fract(radius*.71)-.5),.127);
    float cells=smoothLine(abs(fract(theta*8.276)-.5),.25);
    float sun=smoothLine(radius-2.31,.236)+smoothLine(radius-8.3,.13)*cells;
    float coil=smoothLine(abs(fract(radius*.27)-.5),.084)*spoke;
    c=c*(.141+.22*ring)+vec3(.053,.057,.064)*groove*keyhole;
    c+=pulsar*(.04+uDivide*(1.3*sun+.43*coil+.217*groove*ring*spoke+2.91*exp(-.46*radius*radius)));
  }
  c+=uBurst*pulsar*(.032+.126*f);
  gl_FragColor=vec4(c,1.);
}
