precision highp float;
varying vec3 wall;
varying vec2 local;
uniform vec3 uEye,uSource,uSear;
uniform sampler2D uNoise;
uniform float uTime,uCoarse,uCut,uOpen,uGlow,uCharge;
const float PI=3.14159265359;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
vec2 gas(vec2 uv){return texture2D(uNoise,uv).xy;}

void main(){
  vec2 xy=wall.xy-uSource.xy;
  float t=uTime;
  // The same world-space curve the lance intersects in the contact solver.
  float u=.5+xy.x/266.;
  float seam=23.*sin(PI*1.4*sat(u))-4.;
  float z=xy.y-seam;
  float outside=max(0.,abs(xy.x)-133.);
  float distanceToEnd=length(vec2((u-uCut)*266.,z));
  float reach=1.-smoothstep(0.,17.,outside);
  float trail=(1.-smoothstep(-.061,.003,u-uCut))*smoothstep(0.,.019,uCut)*reach;
  float rip=1.-smoothstep(.11,1.2,abs(2.*u-1.));
  float drag=trail*rip;
  vec2 uv=xy*.0027;
  float alt=abs(z);
  float upper=sign(z);
  float slide=(drag*18.+uOpen*259.)*upper;
  vec2 flow=uv-vec2(.028*t,slide*.0025);
  vec2 a=gas(flow*.81+vec2(.17,.011*t));
  vec2 b=gas(flow*2.63+a*.11+vec2(.021*t,.043*t));
  vec2 curl=(a.yx-.5)*.13+(b-.5)*.087;
  vec2 c=gas(flow*vec2(1.88,3.1)+curl+vec2(-.067*t,.041*t));
  vec2 d=gas(flow*vec2(3.67,5.6)+c*.21+curl+vec2(-.183*t,-.063*t));
  float grit=0.,threads=0.;
  if(uCoarse<.5){
    vec2 e=gas(flow*vec2(7.94,9.13)+d*.19+b*.081);
    float rope=(b.x-.5)*.61+(c.x-.5)*.74+.094*(e.y-.5)+.23*(d.x-.5);
    vec2 f=gas(flow*vec2(12.,27.)+vec2(e.x*.24,rope));
    grit=.33*e.x+.37*e.y+.62*f.x;
    threads=exp(-abs(rope)*77.)*(.67+.48*f.x)+sq(f.y)*.36;
  }
  float warp=(a.x-.5)*34.+(b.y-.5)*18.+(c.x-.5)*7.+(d.y-.5)*2.;
  float cloud=sat(.34*a.x+.53*b.x+.57*c.y+.31*d.x+.22*grit);
  float lightning=.37*b.y+.61*c.x+.34*d.y-.53;
  float ridges=exp(-abs(lightning)*51.)+.23*exp(-abs(lightning)*13.);
  float bound=1.-smoothstep(.49,.995,length(local));
  bound*=1.-smoothstep(198.,588.,abs(xy.y)+warp);
  // Atmospheric shear across the open wound pulls a chunk of the front up
  // and another down. Bright seams retreat all the way off the play area.
  float aperture=drag*14.+uOpen*(359.+warp*1.58-abs(xy.x)*.23);
  float notch=alt+warp*sat(.37*(uOpen+drag))+.47*(grit-.5);
  float open=smoothstep(aperture-5.,aperture+.17,notch);
  float curlEdge=exp(-abs(notch-aperture)*.133)*sat(uOpen*2.+drag);
  if(bound*open<.003)discard;
  float tongues=exp(-abs(alt+warp*1.98-83.)*.029);
  float blaze=exp(-alt*.0083);
  float plume=.51*a.x+.67*c.y+.64*d.x+.36*b.y+.26*grit;
  float veil=pow(plume*.72,3.)*(.31+.27*tongues+.31*blaze);
  vec3 red=vec3(.93,.069,.014);
  vec3 violet=vec3(.23,.049,.44);
  vec3 orange=vec3(1.4,.41,.057);
  vec3 blue=vec3(.061,.87,1.67);
  vec3 white=vec3(1.11,1.07,.96);
  vec3 rgb=mix(violet,red,sat(blaze*.42+.54*plume-.21*grit))*(.39*veil+.071*cloud);
  rgb+=red*(.24*tongues+.51*ridges+.17*threads)*veil;
  rgb+=orange*(.071*pow(veil,2.)+.031*threads+.052*ridges);
  rgb+=violet*(.13*cloud+.036*grit)*(.41+smoothstep(46.,269.,alt));
  // New cracks catch fire where the line stress exceeds the local strength.
  float beam=abs(z+.31*warp+1.37*(grit-.43));
  float fissure=(.51*exp(-beam*.19)+.29*exp(-beam*.047))*reach;
  float crack=.29*warp+4.16*(d.x-.46)+1.17*(grit-.63);
  float trace=1.-smoothstep(.32,1.15+fwidth(alt),abs(z+crack));
  float strands=exp(-abs(z+warp*.8)*1.7)*reach;
  float raw=reach*(1.-trail);
  float beat=.62+.31*sin(4.3*t-4.8*u);
  rgb+=red*.25*exp(-alt*.034)*raw;
  rgb+=orange*(fissure*.65+strands*.76+trace*raw);
  rgb+=vec3(1.28,.63,.22)*reach*exp(-abs(z-.43*warp+3.8*(d.x-.5))*1.91)*(.28+sq(c.y));
  rgb+=white*(sq(trace)*(.56+.39*beat+.32*grit)+.31*strands)*raw;
  rgb+=mix(blue,orange,.39*uOpen)*(curlEdge*.32+.23*threads*curlEdge+.051*trail*exp(-alt*.017));
  float star=(1./(1.+sq(distanceToEnd*.19))+.087*exp(-distanceToEnd*.032))*(1.-uOpen);
  float axis=abs(xy.x-(uCut-.5)*266.);
  float spike=exp(-axis*.92)*exp(-alt*.067);
  rgb+=(white+.6*blue)*(star*1.02+spike*.61)*(uCharge+.2);
  // A dark pressure pit forms where the beam actually hits, even when
  // it misses the bright pilot point. The hot lip boils into the clouds.
  float radius=length(xy-uSear.xy)+warp*.23;
  float rim=exp(-abs(radius-8.)*.56)*uSear.z;
  rgb*=1.-.73*uSear.z*(1.-smoothstep(5.,18.,radius));
  rgb+=mix(orange,blue,trail)*rim*(.91+.41*grit);
  float opacity=sat(.39+.46*cloud+.32*veil+.17*reach+.19*fissure);
  float amount=uGlow*open*bound;
  gl_FragColor=vec4(rgb*amount,opacity*amount);
}
