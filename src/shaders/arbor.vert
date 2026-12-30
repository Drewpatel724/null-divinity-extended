uniform vec4 uManifest;
uniform float uMotion,uTime;
attribute vec2 section;
varying vec3 vLocal,vNormal,vWorld;
varying vec2 vUv,vPart;
varying float vOpen;
void main(){
  vec3 p=position;
  float age=uManifest.w;
  float seed=fract(section.y*.61803399);
  float h=clamp((position.y-1.73)/17.,0.,1.);
  float rise=smoothstep(19.+3.31*h,29.53+1.94*h,age);
  float spread=smoothstep(19.32+2.7*h,30.32+2.*h,age);
  vOpen=smoothstep(23.21+3.164*h+4.651*seed,25.82+3.137*h+4.651*seed,age);
  p.y=1.731+(p.y-1.731)*rise;
  p.xz*=spread;
  float wind=sin(uTime*1.153-p.x*.467+p.z*.241);
  p.xz+=vec2(.173,.097)*wind*h*h*spread*uMotion;
  if(section.x>.5){
    p.y+=.118*(.35+wind)*sin(seed*43.6+uTime*2.371)*uMotion*uv.y*spread;
  }
  vec4 world=modelMatrix*vec4(p,1.);
  vWorld=world.xyz;
  vLocal=position;vUv=uv;vPart=section;
  vNormal=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*world;
}
