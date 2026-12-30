precision highp float;
varying vec2 xy;
uniform sampler2D uNoise;
uniform float uTime,uAge,uCold,uGlow,uSpent,uRecoil,uCoarse;
uniform vec2 uImpact;
const float TAU=6.28318530718;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec2 ice(vec2 p){return texture2D(uNoise,p).xy;}

// A standing shock in the liberated vapour. Along the almost transparent
// face, a family of travelling folds catches light at grazing incidence.
// The waves themselves stop when the pilot reaches for stasis.
void main(){
  vec2 p=xy*vec2(.00297,.00431);
  float t=uTime;
  float r=length(p);
  float envelope=1.-smoothstep(1.16,2.41,r);
  float impact=length((xy-uImpact)*.0041);
  float edge=impact-2.42*uSpent;
  if(envelope<.002||edge<-.14)discard;
  float angle=atan(p.y,p.x)/TAU;
  vec2 d=ice(p*1.38+vec2(.042*t,-.046*t));
  vec2 f=ice(p*5.1+d*.043);
  vec2 q=p+(d-.5)*.083+(f-.5)*.041;
  float drift=.56*t;
  float z=length(q)+sin(q.y*6.+t*.34)*.056+.091*q.x;
  float phi=angle*6.+r*5.76;
  vec2 uv=vec2(.85*z-.44*drift,phi*.5+.17*drift);
  vec2 a=ice(uv+d*.043);
  vec2 b=ice(uv*vec2(3.74,2.)+a*.064+vec2(-.07*t,0.));
  float fog=.43*a.x+.47*b.y+.31*f.x+.26*b.x;
  float soot=sat(.53*a.y+.67*b.x+.61*d.y-.27);
  float peaks=0.,spray=0.;
  if(uCoarse<.5){
    vec2 c=ice(q*vec2(9.,6.2)+.23*b+.14*d+.033*t);
    vec2 e=ice(p*23.+c*.14+f*.022-t*.086);
    peaks=sq(.67*c.x+.43*e.y)*sq(e.x+.37*b.y);
    spray=pow(sat(c.y*.76+e.x*.81-.18),6.);
  }
  float u=z+.071*(a.x-.5)+.046*(b.y-.5)+.021*(f.x-.5);
  float band=exp(-abs(u-.66+.048*sin(11.*angle*TAU))*9.);
  float second=exp(-abs(u-1.21)*4.46);
  float waves=.5+.5*cos(42.*u-8.*drift+1.34*d.x+.46*f.y);
  float knot=exp(-abs(.41*a.x+.23*d.y+.37*b.y-.57)*59.);
  float filaments=exp(-abs(sin(14.*u-3.7*drift+.68*a.y))*16.);
  float pearl=pow(waves,7.);
  float luminous=band*.66+.33*second+.093;
  float sunward=.55+.45*sat(1.1*(p.x+p.y)+.5);
  float radialCuts=pow(sat(sin(107.*angle*TAU+.94*r+5.3*f.y+11.*d.x)),9.)*sq(a.x);
  float scatter=.13*spray+.37*peaks+.18*knot+.11*radialCuts;
  float crest=luminous*(.17+.27*pearl+.16*filaments+.49*spray+.37*peaks+.31*knot);
  float flash=uRecoil*exp(-impact*1.93);
  vec3 warm=vec3(1.13,.74,.43);
  vec3 iceBlue=vec3(.22,.77,1.21);
  vec3 light=mix(vec3(.92,.96,1.),iceBlue,uCold);
  vec3 shadow=mix(vec3(.044,.16,.24),vec3(.21,.12,.42),step(1.5,uAge));
  vec3 rgb=shadow*luminous*fog;
  rgb+=light*(crest*(.59+fog)*sunward+scatter*soot*.68);
  rgb+=warm*(luminous*.38*sunward*pearl+.29*flash+.23*luminous*filaments);
  rgb+=vec3(1.61,1.76,1.87)*luminous*sq(knot+.43*spray)*sq(soot);
  rgb+=iceBlue*(.48*uCold*scatter+.36*uCold*luminous*(.34+f.x));
  rgb+=vec3(1.72,.31,.084)*flash;
  float glow=exp(-abs(edge)*14.)*smoothstep(0.,.11,uSpent);
  rgb+=iceBlue*glow*2.11;
  float attenuate=smoothstep(-.071,.014,edge+.11*(a.x-.49));
  float alpha=sat(.13+.33*soot+.27*luminous+.19*pearl);
  float density=uGlow*envelope*mix(1.,attenuate,step(.001,uSpent));
  gl_FragColor=vec4(rgb*density,alpha*density);
}
