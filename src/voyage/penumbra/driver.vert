attribute vec2 section;
uniform vec3 uEye,uInjector,uBarrel;
uniform vec2 uFocal,uTexel;
uniform vec4 uPulseState;
uniform float uTime,uMotion;
varying vec2 vUv,vSection;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vAttenuation;
// FINISHES

void main(){
  vUv=uv;
  vSection=section;
  vNormal=normal;
  vAttenuation=1.;
  vec3 p=position;
#ifdef MAGNETIC
  float kind=section.x;
  float tag=section.y;
  float release=uPulseState.y;
  vec3 axis=normal;
  float width=kind==D_Guide?3.3:kind==D_Coil?5.1:kind==D_Flux?5.7:
    kind==D_Fringe?1.63:kind==D_Trap?10.41:kind==D_Filament?2.11:4.39;
  if(kind==D_Trap||kind==D_Filament){
    float arch=sin(uv.x*3.14159);
    float phase=uv.x*8.1-.86*uTime+tag*.84;
    p+=(sin(phase)*cross(uBarrel,axis)+cos(phase)*uBarrel)*arch*(kind==D_Trap?.69:1.64)*uMotion;
    p+=uBarrel*uv.x*min(57.,uPulseState.z);
    width*=.33+.4*uv.x+.57*arch;
  }else if(kind==D_Flux||kind==D_Fringe){
    float z=dot(position-uInjector,uBarrel);
    vec3 radial=normalize(position-uInjector-z*uBarrel);
    float phase=uTime*.661+uv.x*11.704+tag;
    vec3 wave=cos(phase)*uBarrel+sin(phase)*radial;
    p+=sin(uv.x*3.141593)*(wave*(.41+.83*abs(tag))*uMotion+radial*release*12.7);
  }
  // Stretch to one filtered pixel at the far end of the corridor.
  // Use a true tangent in view space for a comfortable binocular cue.
  vec3 eye=uEye-p;
  float footprint=length(eye)*uFocal.y*min(uTexel.y,.004)*2.;
  float size=max(width,2.17*footprint);
  vAttenuation=width/size;
  vec3 side=cross(axis,eye);
  p+=side*inversesqrt(max(.00001,dot(side,side)))*size*uv.y;
#endif
  vWorld=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
