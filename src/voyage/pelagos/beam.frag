precision highp float;
varying vec2 st;
varying vec3 world;
uniform sampler2D uNoise;
uniform float uTime,flux;
uniform vec3 uEye,tint;
void main(){
  float edge=abs(st.x);
  float profile=.062*exp(-edge*edge*5.4)+.11*exp(-edge*11.7)+.26*exp(-edge*92.);
  vec2 flow=vec2(st.x*.718,st.y*6.21-uTime*.27);
  vec2 haze=texture2D(uNoise,flow).rg;
  float threads=texture2D(uNoise,flow*vec2(7.17,.063)).r;
  float dust=(.14+.83*haze.x+.43*haze.y)*(.36+.94*threads);
  float pupil=smoothstep(7.,68.,distance(world,uEye));
  float envelope=smoothstep(0.,.063,st.y)*(1.-smoothstep(.97,1.,st.y));
  gl_FragColor=vec4(tint*profile*dust*flux*pupil*envelope,1.);
}
