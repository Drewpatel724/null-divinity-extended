varying vec3 vWorld,vNormal;
varying vec2 vUv;
uniform float lensPart;

float cable(float a,float n){
  float d=abs(fract(a+.5)-.5);
  return fade(n,n+max(.001,fwidth(a)),d);
}
vec3 diaphragm(vec3 p,vec3 n,vec3 v){
  vec2 uv=p.xy-iris.xy;
  float r=length(uv);
  float spoke=vUv.x;
  float radius=(r-151.)/268.;
  vec2 base=gas(p.xy*.00193);
  vec2 pore=gas(p.xy*.0148+.031*base);
  vec2 veins=gas(p.xy*vec2(.0021,.017)+pore*.022);
  float pulse=sin(.034*r-2.15*uTime+base.x*2.);
  float darkening=fade(278.,922.,r);
  float lip=cone(r-161.,.072);
  float sclera=smoothstep(322.,397.,r);
  float rim=sat(1.-dot(v,n));
  // Bundles of radial fibres seen through a wet, curved cornea. The
  // outer ring and inner sphincter turn in opposite directions.
  float turn=spoke+.024*(1.-radius)*awake+.0023*(base.x-.5)+.0018*sin(9.*radius+base.y*4.);
  vec2 strand=gas(vec2(12.*turn,radius*.36+.99));
  vec2 thread=gas(vec2(turn*37.,radius*.73+strand.x*.27));
  float wisps=fb(vec2(turn*79.,radius*1.5+thread.y*.11));
  float breaks=fb(vec2(turn*9.+.61,radius*3.46+thread.x*.53));
  float width=smoothstep(.01,.11,radius)*fade(.71,.99,radius);
  float strands=sat(.37*strand.x+.36*thread.y+.28*wisps+.31*thread.x-.121);
  float depth=width*(.23+strands*strands*1.7);
  float burn=sq(strands)*(.33+.57*breaks+.21*pulse);
  float cut=cone(radius-.079,.11*182.)*strand.x;
  vec3 body=mix(vec3(.026,.172,.193),vec3(.062,.59,.673),strand.x);
  body=mix(body,vec3(.479,.768,.58),smoothstep(.68,.96,strands));
  body=mix(body,lamp*.73,fade(.064,.58,radius+.36*(breaks-.5)));
  body*=width*(.21+.42*depth+.87*burn);
  body+=lamp*(lip*.43+cut*.95);
  body+=tide*cone(radius-.79+strand.x*.13,36.)*thread.x*.33;
  float trace=turn*111.+1.37*breaks+radius*3.;
  body+=vec3(.72,.91,.79)*cable(trace,.028)*width*sq(wisps)*.47;
  vec2 lacquer=gas(vec2(turn*4.5,p.y*.0036+base.y*.31));
  float fin=cos(64.*tau*turn+radius*2.);
  float shell=sq(.54+.46*fin);
  float outer=.61*pore.x+.31*base.y+.34*lacquer.x;
  vec3 cape=mix(vec3(.017,.024,.041),vec3(.198,.151,.118),sq(outer));
  cape*=.41+.52*shell+.39*veins.x;
  float rings=cable((r+7.*base.x)*.023,.029);
  cape+=lamp*rings*.055*outer;
  float lines=cable(turn*64.+radius*.32,.036);
  cape+=mix(tide,lamp,base.y)*lines*sq(outer)*(.36+.41*pulse);
  cape+=tide*cone(r-386.-fin*3.,.13)*.76*lacquer.y;
  vec3 tissue=mix(body,cape,sclera);
  vec3 R=reflect(-v,n);
  vec3 clear=vec3(.051,.12,.196)*(.31+pow(rim,3.));
  clear+=vec3(.49,.587,.71)*pow(sat(dot(R,normalize(vec3(.216,.28,.89)))),39.)*.71;
  clear+=lamp*pow(sat(dot(R,normalize(vec3(-.71,.399,.74)))),17.)*.26;
  tissue*=.076+awake*.847;
  tissue+=clear*(.22+.78*awake)*(.29+.56*darkening);
  tissue+=callLight(p)*(.33+.38*lacquer.x)+tide*lampLight(p);
  return tissue;
}
vec3 eyelid(vec3 p,vec3 n,vec3 v){
  vec2 uv=p.xy-iris.xy;
  float s=vUv.y;
  float angle=vUv.x;
  vec2 grain=gas(uv*.0031+vec2(.13,.69));
  vec2 fold=gas(uv*vec2(.0027,.0135)+.21*grain);
  vec2 thread=gas(uv*vec2(.013,.048)+fold*.074);
  vec2 fine=gas(uv*.076+.089*thread);
  float fiber=sq(.25+.44*fold.y+.41*thread.x+.17*fine.x);
  float slit=cone(s,101.);
  float lip=cone(s-.023,47.);
  vec3 wet=mix(vec3(.051,.077,.101),vec3(.416,.288,.177),grain.x);
  float ridges=cable((s*7.+.41*fold.x),.049);
  float sinew=cos(227.*angle+grain.y*4.-s*7.);
  float lobe=.71+.29*sinew;
  wet*=fiber*(.61+.29*ridges+.31*lobe);
  vec3 R=reflect(-v,n);
  float fres=sq(1.-sat(dot(v,n)));
  vec3 key=normalize(vec3(.1,.8,.4));
  vec3 spec=vec3(.113,.263,.436)*pow(sat(dot(R,key)),17.);
  spec+=lamp*pow(sat(dot(R,normalize(vec3(-.81,.26,.66)))),7.)*.37;
  vec3 c=wet*(.075+.78*awake+.21*tremor);
  c+=spec*(.12+.51*awake)*(.26+.79*thread.y);
  c+=vec3(.064,.178,.28)*fres*(.16+.48*awake)*lobe;
  c+=lamp*lip*(.047+glow*.18+awake*.68)*thread.y;
  c+=mix(copper,tide,awake)*slit*(.147+glow*.28+awake*.92);
  c+=callLight(p)*(.46+.21*fiber)+tide*lampLight(p);
  return c;
}
void main(){
  vec3 p=vWorld;
  vec3 v=normalize(uEye-p);
  vec3 n=normalize(vNormal);
  vec3 col;
  if(lensPart<.5)col=diaphragm(p,n,v);
  else if(lensPart<1.5){
    vec3 edge=normalize(cross(dFdx(p),dFdy(p)));
    n=normalize(n+edge*.12*sign(edge.z));
    col=eyelid(p,n,v);
  }else{
    float r=length(p.xy-iris.xy)/161.;
    if(r<smoothstep(.14,.67,gaze)*1.03)discard;
    vec3 sphere=normalize(vec3((p.xy-iris.xy)/221.,.95));
    vec3 R=reflect(-v,sphere);
    col=stars(R)*.54;
    col+=vec3(.017,.057,.102)*pow(sat(dot(R,normalize(vec3(.28,.71,.57)))),11.);
    col+=tide*cone(r-.91,39.)*.071+lamp*cone(r,8.)*awake;
    if(gaze>.0)col+=lamp*cone(r-smoothstep(.14,.67,gaze),25.);
  }
  gl_FragColor=vec4(haze(col,p),1.);
}
