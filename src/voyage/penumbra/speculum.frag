varying vec3 vP,vN,vEye;
varying vec2 vUv;
varying float mat;
uniform vec4 cycle,status;
uniform float side;
uniform sampler2D uNoise;
const float tau=6.283185307;
float thread(float offset,float size){
  float aa=length(vec2(dFdx(offset),dFdy(offset)))*.61;
  return 1.-smoothstep(max(0.,size-aa),size+aa+.0001,abs(offset));
}
float trace(float t,float x){
  float a=fract(x*4.71+t*.92);
  float w=(abs(a-.5)-.12)*4.;
  return .58*exp(-w*w*12.)-.18*exp(-w*w*62.);
}
void main(){
  vec3 n=normalize(vN),eye=normalize(vEye);
  float beam=step(0.,side),tick=mix(cycle.x,cycle.y,beam);
  vec3 spectral=mix(vec3(.053,.887,2.14),vec3(2.08,.77,.112),beam);
  float selection=(1.-step(.01,abs(status.x-2.*beam)))*(1.-status.y);
  float charge=step(0.,tick);
  spectral=mix(spectral,vec3(.356,1.504,1.107),status.y);
  float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
  vec3 ray=reflect(-eye,n);
  vec3 irradiance=orbitalLight(ray,.27,vec3(.123,.17,.206)+vec3(.735,.487,.14)*max(0.,n.y));
  float d=texture2D(uNoise,vP.xy*vec2(.063,.412)).g;
  float k=floor(mat+.5);
  vec3 c=vec3(.009,.018,.031);
  if(k==4.){
    // A memory is reconstructed in two finite apertures. Fit the whole
    // exposure even if the pilot rotated a phone during the return.
    vec2 uv=vUv-.5;
    float asp=1.777778/max(.02,uMemoryAspect);
    vec2 film=uv*max(vec2(asp,1./asp),1.)+.5;
    float flare=exp(-15.*abs(tick));
    float edge=min(.5-abs(uv.x),.5-abs(uv.y));
    vec3 signal=orbitMemory(film,beam);
    signal=signal/(1.+.124*signal);
    signal=pow(max(signal,vec3(.0)),vec3(.88))*1.31;
    float on=orbitValid(beam);
    float inside=1.-smoothstep(.49,.502,max(abs(film.x-.5),abs(film.y-.5)));
    float bleed=smoothstep(.005,.039,edge);
    vec2 cell=vec2(256.,144.)*vUv;
    float filmGrain=(.77+.23*d)*(.94+.084*sin(6.283*cell.y)*(1.-smoothstep(.14,.51,fwidth(cell.y))));
    vec2 p=vec2(1.777778*uv.x,uv.y);
    float distance=length(p);
    float phase=atan(p.y,p.x+.000001);
    float angle=phase+.48*cycle.z*side;
    float lock=thread(distance-.284,.0025)*(.25+.74*pow(.5+.5*cos(3.*angle),5.));
    lock+=thread(distance-.281-.026*cos(angle*2.),.0015)*.456;
    lock+=thread(distance-.29,.013)*thread(abs(fract(angle*7.64)-.5),.027);
    lock+=.41*thread(distance-.37,.001);
    float y=uv.y-.03*sin(46.*p.x-cycle.z*2.17)-.033*sin(17.*p.x+cycle.z*.65);
    float echo=thread(y,.002)*(.19+.74*pow(.5+.5*cos(10.*p.x+cycle.z*1.4),4.));
    float hand=thread(uv.y-.095*trace(tick,uv.x),.001)*.26;
    float vignette=.07+exp(-14.*edge)*.23;
    float star=exp(-23.*length(vec2(p.x,p.y*5.7)))+.46*exp(-28.*distance);
    vec3 idle=vec3(.014,.031,.049)*(.77+.28*d)+irradiance*(.026+.12*rim);
    idle+=spectral*(lock+echo+star+hand+.317*vignette)*(.371+selection*.32+.3*charge);
    c=mix(idle,filmGrain*signal,bleed*on*inside);
    c+=.033*irradiance*(.251+rim);
    c+=spectral*(.14*exp(-15.*edge)+flare*.061+rim*.032);
    c+=.064*pow(max(0.,dot(ray,vec3(.41,.42,.806))),38.)*vec3(.498,.616,.721);
  }else if(k==3.||k==6.||k==8.){
    c=spectral*(.33+.41*selection+.71*charge+.56*status.z);
    if(k==8.)c=charge*(vec3(2.)+.6*spectral)+.04*spectral;
    if(k==6.)c+=vec3(.283,.295,.319);
  }else{
    vec3 albedo=k==2.?vec3(1.13,.614,.17):k==1.?vec3(.139,.213,.285):
      k==9.?vec3(.484,.614,.717):k==7.?vec3(.921,.817,.666):vec3(.041,.065,.091);
    c=albedo*(.24+vec3(.19,.34,.43)*(.5+.5*n.y)+(.17+.47*rim)*irradiance);
    c*=.764+.417*d;
    c+=.036*spectral*rim;
  }
  gl_FragColor=vec4(c,1.);
}
