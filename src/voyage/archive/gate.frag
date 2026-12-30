varying vec2 at;
varying vec4 clip;
uniform sampler2D uWindow;
uniform float uUnseal,uNested;
uniform vec4 uCrop;
uniform vec2 uExtent;
uniform vec3 uThread;
// A recursive section in the closed watch. The inner rim is a repeating
// logarithmic spiral, so angular spans line up after a full revolution.
vec3 sealed(vec2 p){
  float r=max(.0003,length(p));
  float phi=atan(p.y,p.x)/TAU;
  float turn=phi+uAtlasSeed.y*.037+uTime*.003;
  float l=log2(r)*1.61;
  float z=fract(l-turn);
  float gap=abs(z-.48);
  float k=exp(-gap*27.);
  float arc=fract(turn*60.+z*.21);
  float marks=smoothstep(.016,.042,arc)*(1.-smoothstep(.079,.156,arc));
  vec2 page=dust(vec2(turn*7.,l*.54),.61);
  float tube=exp(-abs(z-.71)*91.);
  vec3 c=vec3(.003,.005,.011);
  c+=uThread*(.069*k+.092*marks*k+.17*tube)*(.18+page.r);
  c+=uIce*.089*pow(page.g,2.4)*(.17+.83*gap);
  return c;
}
void main(){
  float r=length(at);
  float face=smoothstep(.06,.98,uUnseal);
  vec3 c=sealed(at);
  if(uNested<.5&&face>.001){
    // Projective sampling, including asymmetric stereo frusta. Displacing
    // the border by its normal only leaves the entry sight line undistorted.
    vec2 st=clip.xy/max(.00001,clip.w);
    vec2 n=dust(at*2.3+uTime*.011,.49);
    vec2 bend=at*(.011+.009*n.y)*smoothstep(.74,.99,r);
    vec2 sampleAt=((st-uCrop.xy)*.5+bend)*uCrop.zw+.5;
    vec3 world=texture2D(uWindow,clamp(sampleAt,vec2(.003),vec2(.997))*uExtent).rgb;
    float reveal=1.-smoothstep(face-.16,face+.03,r);
    c=mix(c,world,max(reveal,smoothstep(.91,1.,face)));
  }
  float angle=atan(at.y,at.x)/TAU;
  vec2 eddy=dust(vec2(angle*2.,r-uTime*.047),.31);
  float ring=exp(-abs(r-.991)*142.);
  float little=exp(-abs(r-.944)*338.);
  float light=(.51+.93*eddy.r+.32*eddy.g);
  c+=uThread*(.52*light*ring+.26*little+.036*exp(-abs(r-.98)*17.));
  gl_FragColor=vec4(c,1.);
}
