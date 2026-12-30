varying vec2 at;
uniform float uClosure,uImprint;
void main(){
  float distance=length(at);
  float r=distance*(1.53+.46*uClosure);
  float t=uTime*.11;
  vec2 p=at;
  float angle=atan(p.y,p.x)/TAU;
  float l=log(max(.001,r));
  vec2 n=dust(vec2(angle*3.-t*.14,l*.59-t*.21),0.);
  vec2 h=dust(vec2(angle*15.,l*.82+t)+n*.173,0.);
  vec2 gas=dust(vec2(angle*39.-t*.24,l*.93+t*.87)+h*.073+n*.063,0.);
  float rim=exp(-abs(r-1.07)*28.);
  float edge=exp(-abs(r-1.)*82.);
  vec2 a=vec2(angle*11.+t*.18,l*.59+t*.16);
  float stem=abs(sin(3.1416*a.x+.79*n.y+.48*h.x+.47*l));
  float light=.77*exp(-stem*9.)+.26*exp(-stem*3.);
  float tissue=(.51+.43*n.x+.42*h.g+.38*gas.g)*smoothstep(.67,1.07,r);
  vec3 col=(vec3(1.22,.123,.043)*light+vec3(.22,.04,.02))*tissue;
  col+=vec3(2.21,.57,.071)*(rim*.86+edge*.72)*(.13+.79*h.x);
  float halo=exp(-abs(r-.76)*7.)*sq(gas.y+.63*h.x);
  float ripple=exp(-abs(r-.58-.031*n.x-.033*h.x)*77.);
  col+=uIce*(.053*pow(n.r,3.)+.079*halo+.21*ripple)*(1.-uClosure);
  // The fibres precede the imprint. The inward surface then acquires
  // a second lens and an eyelid that resolves from the radial grain.
  float pupil=length(vec2(at.x*(1.1+.32*h.r),at.y*1.91));
  float thread=exp(-18.*abs(pupil-.42-.043*n.r));
  float vein=exp(-abs(at.y+.043*sin(at.x*9.+t))*61.);
  float fleck=exp(-abs(at.y+.047*sin(at.x*9.+t))*103.)*sq(gas.x);
  col+=uImprint*vec3(1.67,.34,.071)*(thread+vein+fleck)*(.32+.64*h.r);
  float fade=1.-smoothstep(.71,.997,distance);
  gl_FragColor=vec4(col,fade);
}
