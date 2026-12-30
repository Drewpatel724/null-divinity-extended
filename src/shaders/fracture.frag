varying vec2 vUV;
uniform sampler2D uEarlier;
uniform float uAspect,uWave,uMotion;
uniform vec3 uTint;

// A discontinuous front divides two actual renders of the same place,
// each seen from the same moving camera in its own era.
float hash(float i){
  return fract(sin(i*71.731)*413.11);
}
void main(){
  vec2 c=vUV-.5;
  vec2 p=c*vec2(uAspect,1.);
  float a=atan(p.y,p.x)*.15915494+.5;
  float d=length(p);
  float tick=floor(a*71.);
  float shear=hash(tick);
  float front=d-uWave*(.65+uAspect*.6);
  float delta=(shear-.5)*.117*uMotion;
  float flank=front+delta+sin(a*6.2831853*9.)*.009;
  float edge=exp(-abs(flank)*24.);
  float mixAmount=smoothstep(-.014,.024,flank);
  if(flank<-.093)discard;
  vec2 uv=vUV+(.06+delta)*edge*c*uMotion;
  vec2 spread=c*edge*.052*uMotion;
  vec3 other=texture2D(uEarlier,uv).rgb;
  other.r=texture2D(uEarlier,uv-spread).r;
  other.b=texture2D(uEarlier,uv+spread).b;
  float fault=exp(-abs(fract(a*71.)-.5)*48.)*exp(-abs(flank)*6.5);
  vec3 seam=uTint*(.31*edge+.91*exp(-abs(flank)*319.)+fault*.71);
  gl_FragColor=vec4(other+seam,max(.63*edge,mixAmount));
}
