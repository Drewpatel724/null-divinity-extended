uniform vec3 startOfNerve,endOfNerve,deflection;
uniform float travel,uTime,glow;
varying vec3 vWorld,vNormal;
varying vec2 vUv;
varying float vStrand;
float tent(float x){
  float t=mod(x,2.);
  return t<.5?2.*t:t<1.5?2.-2.*t:2.*t-4.;
}
vec3 curve(float s){
  float amp=.5*(tent(s+travel)+tent(s-travel))*exp(-1.79*travel);
  return mix(startOfNerve,endOfNerve,s)+deflection*amp;
}
void main(){
  float s=uv.y;
  float strand=normal.x;
  float a=uv.x*6.28318531;
  vec3 k=curve(s);
  vec3 T=normalize(curve(s+.0004)-curve(s-.0004));
  vec3 B=normalize(cross(T,vec3(0.,0.,1.)));
  vec3 N=cross(T,B);
  vec3 n=cos(a)*B+sin(a)*N;
  float knot=exp2(-abs(s-.5)*67.);
  float radius=2.7+.33*cos(s*171.-uTime*3.7)+knot*(1.73+glow*.79);
  if(strand>.5){
    float phase=strand*1.57079633+s*27.+sin(s*8.)*.4+.17*uTime;
    float r=6.87+1.5*knot+1.19*cos(s*58.+strand);
    k+=(cos(phase)*B+sin(phase)*N)*r;
    radius=.81+.17*cos(s*151.-uTime*4.);
  }
  vec3 p=k+radius*n;
  vWorld=p;
  vNormal=n;
  vUv=uv;
  vStrand=strand;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
