precision highp float;
varying vec3 vPosition,vNormal,vLocal;
uniform vec3 uEye,vDirection;
uniform float uTime,vTide;
uniform sampler2D uNoise,uAlloy;
const float TAU=6.28318531;
vec2 field(vec2 p){return texture2D(uNoise,p).xy;}

void main(){
  vec3 n=normalize(vNormal),object=normalize(vLocal),view=normalize(uEye-vPosition);
  vec2 uv=vec2(.5+atan(object.x,-object.z)/TAU,.5+.31830989*asin(clamp(object.y,-1.,1.)));
  float f=max(.0,dot(n,view));
  float edge=pow(1.-f,2.7);
  float t=.036*uTime;
  vec2 a=field(uv*2.+vec2(t*.27,.0));
  vec2 b=field(uv*vec2(5.,9.)+a*.26+vec2(.0,-t*.63));
  vec2 d=field(uv*vec2(3.,41.)+.21*a+.14*b+vec2(.13,t*.74));
  vec2 s=field(uv*63.+.28*d);
  float power=.52*a.x+.23*b.y+.17*d.x+.14*s.y;
  float strand=exp(-81.*abs(power-.57));
  float core=exp(-abs(uv.y-.5)*74.);
  float cycle=.5+.5*sin(4.31*uTime);
  float reception=smoothstep(.0,.64,vTide);
  vec3 ray=reflect(-view,n);
  float hot=max(0.,dot(ray,vDirection));
  float line=abs(fract(uv.y*18.)-.5);
  float track=smoothstep(.434,.499,line);
  vec4 plate=texture2D(uAlloy,uv*4.);
  vec3 brass=vec3(.46,.231,.093)*(.24+.71*plate.z);
  vec3 blue=mix(vec3(.006,.031,.039),vec3(.018,.49,.64),smoothstep(.44,.77,power));
  vec3 water=mix(blue,vec3(.249,1.47,1.09)*(.24+.93*power),reception);
  water+=vec3(.15,.61,.71)*(.27+.47*cycle)*strand;
  water+=vec3(.081,.234,.376)*(.11+.47*sin(uv.y*41.+2.*t));
  vec3 color=mix(water,brass,track*(1.-.7*reception));
  color+=vec3(1.78,.816,.147)*(.71+cycle*.53+reception)*core;
  color+=vec3(.61,1.19,1.72)*edge+vec3(1.84,1.53,.89)*pow(hot,91.)*3.8;
  gl_FragColor=vec4(max(vec3(.001),color),1.);
}
