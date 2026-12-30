varying vec3 vWorld,vNormal;
varying vec2 vUv;
float crest(float x,float w){
  return fade(w,w+max(fwidth(x),.001),abs(fract(x+.5)-.5));
}
void main(){
  vec3 p=vWorld,n=normalize(vNormal+vec3(0.,0.,.00001));
  vec3 v=normalize(uEye-p);
  bool back=dot(n,v)<0.;
  if(back)n=-n;
  float fres=sq(1.-sat(dot(n,v)));
  float type=floor(vUv.x);
  float u=fract(vUv.x);
  float s=sat(vUv.y);
  vec2 uv=p.xy*.00214+p.z*vec2(.00113,-.0008);
  vec2 stain=gas(uv);
  vec2 surface=gas(uv*4.66+.24*stain);
  vec2 veins=gas(vec2(u*3.+.21*stain.x,s*6.1));
  vec3 R=reflect(-v,n);
  vec3 L=normalize(iris-p);
  vec3 sunward=normalize(vec3(.31,.65,.51));
  float day=sat(.25+.75*dot(n,L));
  float glint=pow(sat(dot(R,L)),14.);
  float top=sat(dot(n,sunward));
  float critical=smoothstep(.17,.83,awake);
  float sine=.72+.28*sin(.008*p.z+.012*p.y-uTime*1.71);
  vec3 green=mix(vec3(.037,.195,.183),vec3(.342,.471,.177),stain.y);
  vec3 nacre=mix(vec3(.124,.143,.154),vec3(.61,.472,.274),stain.x);
  vec3 m,lit=vec3(0.);
  float shine=.23;
  if(type<.5){
    float rib=abs(u*2.-1.);
    float spine=cone(rib,28.);
    float tendon=crest(s*16.-rib*1.77+veins.x*.079,.029);
    float tributary=crest(s*82.-rib*(8.74-u*2.)+.19*veins.y,.049);
    float plate=crest(s*16.-rib*1.77,.21);
    float tissue=smoothstep(.41,.82,stain.x*.52+surface.y*.43+veins.y*.26);
    m=mix(nacre,green,tissue);
    m*=.66+.18*surface.y+.26*veins.x;
    m*=1.-.4*plate-.16*tributary;
    vec3 bulb=mix(lamp,tide,veins.x);
    lit+=bulb*(spine*.36+tendon*.41+tributary*.064)*(.093+critical*sine);
    lit+=tide*cone(1.-rib,38.)*(.114+.53*awake);
    shine=.34;
  }else if(type<1.5){
    m=nacre*(.49+.37*veins.x);
    lit+=lamp*critical*cone(u-.61,26.)*sine;
    shine=.56;
  }else if(type<2.5){
    m=green*(.69+.51*surface.y);
    float rib=abs(u-.5);
    lit+=mix(tide,lamp,stain.x)*(.026+.36*awake)*(cone(rib,17.)+.34*pow(s,3.))*sine;
    lit+=green*awake*sat(.36+.64*dot(-n,L))*.41;
    shine=.12;
  }else{
    float bulb=cone(s-.908,19.);
    float stroke=cone(fract(s*.74-uTime*.143+stain.x*.15)-.5,37.);
    m=mix(green,nacre,bulb)*.67;
    lit+=tide*critical*(.53*stroke+.13*sq(s));
    lit+=lamp*bulb*(.11+1.26*awake)*(.71+.49*sine);
  }
  vec3 c=m*(vec3(.024,.052,.088)*(.67+top)+vec3(.151,.269,.591)*tremor);
  c+=m*lamp*critical*(.178+.79*day);
  c+=m*vec3(.191,.374,.451)*awake*top;
  c+=mix(vec3(.041,.133,.211),vec3(.34,.61,.551),critical)*fres*shine;
  c+=lamp*glint*shine*awake;
  c+=lit;
  c+=callLight(p)*(.28+.57*surface.x)+tide*lampLight(p);
  gl_FragColor=vec4(haze(c,p),1.);
}
