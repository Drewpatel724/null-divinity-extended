varying vec4 band;
varying vec3 tint;
varying float strength;
uniform sampler2D uNoise;
uniform float uTime;
void main(){
  vec2 p=vec2(band.x*.42+.46*band.z-uTime*.072,band.y*.087+band.z);
  float arch=step(1.5,band.w);
  vec2 w=texture2D(uNoise,p*.57).rg-.5;
  float s=band.y+(.18+.23*arch)*w.x+.084*sin(p.x*11.+band.z);
  vec2 q=vec2(.47*p.x,s*.235+band.z)+.041*w;
  vec2 c=texture2D(uNoise,q).rg;
  vec2 f=texture2D(uNoise,q*vec2(1.81,4.2)+.057*c).rg;
  vec3 fine=texture2D(uNoise,q*vec2(5.7,11.1)+.28*f.x).rgb;
  float warp=.48*(c.r-.5)+.19*(f.r-.5)+.089*(fine.r-.5);
  float x=s+warp;
  float footprint=1.+fwidth(x)*9.;
  float strand=(exp(-19.*abs(x)/footprint)+.27*exp(-15.*abs(abs(x)-.21+.054*w.y)/footprint))/footprint;
  float knot=clamp(.6*c.r+.31*f.r+.27*f.g+.26*fine.r+.19*fine.b,.09,1.17);
  float luminous=(.49+strand*2.26)*pow(knot,2.45);
  float veil=exp(-3.13*x*x)*(.51+.31*knot);
  float fade=(1.-smoothstep(.72,1.,abs(band.y)))*strength;
  vec3 plume=mix(tint*.53,tint+.45*vec3(.9,.94,1.),min(1.,luminous))*(.31+luminous);
  float alpha=clamp((veil+strand)*(.12+.38*knot)*fade,0.,.82);
  gl_FragColor=vec4(plume,alpha);
}
