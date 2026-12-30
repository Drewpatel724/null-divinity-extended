varying vec3 vWorld,vNormal;
vec2 micro(vec2 p,float t){
  vec2 a=gas(p*vec2(.005,.014)+vec2(.003,.018)*t);
  vec2 b=gas(p*vec2(.017,.053)+vec2(.013,-.026)*t+a*.12);
  vec2 c=gas(p*vec2(.091,.171)+vec2(-.048,.036)*t+b*.076);
  return .59*a+.27*b+.14*c-.5;
}
void main(){
  vec3 p=vWorld;
  vec3 view=uEye-p;
  float d=length(view);
  vec3 v=view/max(.01,d);
  vec2 chop=micro(p.xz,uTime);
  vec3 n=normalize(vNormal+vec3(chop.x,.0,chop.y)*.61);
  vec3 r=reflect(-v,n);
  float grazing=1.-sat(dot(n,v));
  float fres=.039+.867*pow(grazing,4.);
  float flash=tremor*sq(sat(-r.x*.82-r.z*.43));
  vec3 sky=mix(vec3(.022,.047,.123),vec3(.15,.237,.316),awake);
  float colour=smoothstep(-.21,.43,r.y);
  vec3 reflection=sky*(.41+.73*colour);
  vec3 lampDir=normalize(iris-p);
  float spec=pow(sat(dot(r,lampDir)),58.);
  vec2 horizon=gas(r.xz*vec2(.82,1.97)+chop*.1);
  reflection*=.47+horizon.x*.8;
  reflection+=lamp*spec*awake*1.7;
  reflection+=vec3(.51,.74,1.34)*flash*max(.31,horizon.y);
  vec3 c=mix(vec3(.0022,.013,.024),vec3(.007,.032,.049),awake);
  c+=vec3(.01,.039,.059)*sat(chop.x*2.5)*(.59+awake);
  c+=reflection*(fres+.11);
  float wake=cone(length(p.xz-uEye.xz),.027)*fade(2.,54.,uEye.y-p.y);
  c+=callLight(p)*(.42+fres)+tide*(lampLight(p)*.91+wake*.37);
  c+=tide*sat(n.z-.28)*.27;
  gl_FragColor=vec4(haze(c,p),1.);
}
