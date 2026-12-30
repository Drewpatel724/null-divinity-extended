precision highp float;
varying vec3 vPosition,vNormal,vSeed,vRight;
varying vec2 vUv;
uniform vec3 uEye,vDirection;
uniform sampler2D uNoise,uAlloy;
uniform float vHeat,uTime,uAge;
float square(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}

void main(){
  vec3 n=normalize(vNormal);
  if(!gl_FrontFacing)n=-n;
  vec3 x=normalize(vRight),y=normalize(cross(n,x));
  vec3 look=normalize(vPosition-uEye);
  vec2 panel=vUv*vec2(8.,28.);
  vec2 grid=abs(fract(panel)-.5);
  vec2 aa=fwidth(panel);
  vec2 border=smoothstep(.454-aa*.49,.49+aa*.51,grid)*(1.-smoothstep(.4,1.,aa));
  vec2 h=abs(fract(panel*.25)-.5);
  float spine=smoothstep(.462,.5,max(h.x,h.y));
  float seam=max(border.x,border.y);
  float cable=1.-smoothstep(.44,.491,abs(vUv.x-.5));
  vec4 foil=texture2D(uAlloy,panel*.241+vSeed.xy);
  vec3 grain=texture2D(uNoise,panel*vec2(.082,.019)+vSeed.yy).rgb;
  float fluting=sin(71.*panel.x+13.*vUv.y)*exp(-9.*aa.x);
  float stagger=texture2D(uNoise,(floor(panel)+vSeed.xy*89.)/512.).b;
  n=normalize(n+x*(.08*grain.y+.091*foil.r+.072*stagger-.092+.014*fluting)
    +y*(.054*grain.x+.069*foil.g-.062));
  float fresnel=pow(1.-abs(dot(n,look)),3.);
  vec3 ray=reflect(look,n);
  float sun=max(0.,dot(ray,vDirection)),incidence=abs(dot(n,vDirection));
  float sea=smoothstep(-.54,.21,ray.y);
  float cloud=texture2D(uNoise,ray.xy*.86+.28*ray.z).x;
  float horizon=exp(-abs(ray.y+.164)*9.);
  float scratch=pow(max(0.,1.-abs(dot(x,ray-vDirection))),17.);
  vec3 sunbeam=vec3(2.17,1.11,.334)*(pow(sun,31.)*.54+pow(sun,247.)*4.41+scratch*.17*pow(sun,5.));
  vec3 mantle=mix(vec3(.24,.53,.54),vec3(.039,.089,.191),sea);
  mantle+=vec3(.51,.41,.28)*horizon*(.54+.62*cloud);
  vec3 plating=mix(vec3(.18,.43,.44),vec3(1.24,.724,.226),smoothstep(.24,.71,vSeed.z));
  vec3 metal=mix(vec3(.84,.44,.15),vec3(.74,.81,.92),vSeed.x);
  vec3 color=(.12+(.124+.334*incidence)*grain.y)*plating;
  color+=(sunbeam+mantle)*(.42+.52*fresnel)*metal;
  color*=.52+.58*foil.b+.36*stagger;
  color+=.073*cos(vec3(.0,1.9,3.7)+15.*dot(n,look)+grain.x*4.)*fresnel;
  color*=1.-.68*seam-.19*spine;
  float fold=1.-smoothstep(.003,.013,abs(vUv.x-.5));
  vec3 strut=metal*(.41+.57*foil.b)+.4*sunbeam;
  color=mix(color,strut,max(1.-cable,fold));
  vec2 s=abs(fract(panel*.5)-.5);
  float studs=exp(-590.*dot(s,s));
  color+=vec3(.13,1.26,1.61)*studs*(.19+.75*stagger);
  color+=vec3(1.46,.63,.11)*(.18*spine+.41*fold+.38*(1.-cable))*(.34+vHeat);
  float crest=exp(-abs(vUv.y-fract(.71*uTime+vSeed.y*.16))*24.);
  color+=vec3(.134,.81,.81)*crest*vHeat*spine;
  if(uAge>1.5)color*=vec3(1.,.74,1.48);
  gl_FragColor=vec4(max(vec3(.001),color),1.);
}
