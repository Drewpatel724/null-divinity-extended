precision highp float;
varying vec4 vUv;
varying float vDistance;
uniform float uTime,uCoarse,vKind,vIntensity;
uniform sampler2D uNoise;
float sq(float x){return x*x;}
vec2 flow(vec2 p){return texture2D(uNoise,p).xy;}
void main(){
  bool star=vKind<.5,light=vKind>1.5;
  float x=vUv.x,f=vUv.y,seed=vUv.z;
  float dt=uTime*(star?.074:(light?.006:.041));
  float t=f*(star?1.63:1.)-dt*(.71+.44*seed);
  vec2 uv=vec2(x*.22+seed*3.,t);
  vec2 a=flow(uv*vec2(1.31,.94)+vec2(.14,dt*.29));
  vec2 b=flow(uv*vec2(2.57,1.17)+a*.29+vec2(.0,-dt*.43));
  vec2 c=flow(uv*vec2(7.77,3.36)+.32*a+.12*b+vec2(.0,dt*.78));
  vec2 d=uCoarse>.5?b:flow(uv*vec2(24.,8.)+.27*a+.13*c);
  float radial=exp(-3.5*sq(x))*(1.-smoothstep(.56,1.,abs(x)));
  float ridge=.45*a.x+.28*b.y+.22*c.x+.13*d.y;
  float density=smoothstep(.23,.89,ridge);
  float core=abs(x+.59*(a.x-.47)+.31*(b.x-.52)+.21*(c.x-.5));
  float tongue=exp(-core*27.);
  float thread=exp(-93.*abs(ridge-.61));
  float envelope=smoothstep(.0,.06,f)*(1.-smoothstep(.84,1.,f));
  float fade=smoothstep(.001,star?.13:29.,vDistance);
  if(vKind<-.5)fade=smoothstep(.029,1.19,vDistance)*.69;
  vec3 color;
  if(star){
    vec3 outer=vec3(1.41,.094,.009),heat=vec3(2.1,.97,.134);
    color=mix(outer,heat,density*density)*(.16+1.67*density)*density;
    color+=heat*(.28*thread+.46*tongue)*(.43+.71*d.x);
    if(vKind<-.5)color*=.49+.81*smoothstep(.34,.81,.51*d.x+.46*b.x);
  }else if(light){
    color=vec3(1.14,.672,.27)*(.27+.82*density+.16*thread);
    envelope*=exp(-f*1.3);
  }else{
    vec3 tail=vec3(.95,.32,.117);
    vec3 base=mix(vec3(.133,.46,.74),vec3(.184,.83,.73),b.y);
    color=mix(base,tail,smoothstep(.23,.81,f+.19*(a.x-.5)));
    float veil=pow(density,1.69);
    color*=.063+1.38*veil+.29*thread+.48*tongue;
    color+=vec3(.41,.75,.84)*tongue*(.43+.76*c.x);
    envelope*=.73+.61*pow(1.-f,2.);
  }
  color*=vIntensity*vUv.w*envelope*radial*fade;
  gl_FragColor=vec4(color,1.);
}
