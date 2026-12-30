precision highp float;
uniform sampler2D uNoise;
uniform vec3 uEye;
varying vec3 vP;
varying vec2 vUv;
varying float vGlow;
void main(){
  vec2 st=vUv;
  float m=texture2D(uNoise,st*.62).y;
  float stripe=.5+.5*sin(st.x*44.+m*6.4);
  float edge=pow(clamp(st.y,0.,1.),3.);
  float d=length(vP-uEye);
  vec3 flesh=mix(vec3(.097,.76,.88),vec3(2.2,1.09,.29),vGlow);
  float layer=pow(m,3.)+stripe*.19+edge*.71;
  vec3 light=flesh*(.19+.81*layer);
  gl_FragColor=vec4(mix(vec3(.021,.043,.051),light,exp(-d*.0037)),1.);
}
