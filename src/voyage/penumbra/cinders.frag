varying vec3 vLight;
varying vec2 vUV;
varying float vSpark;
void main(){
  vec2 z=abs(vUV);
  float d=dot(z,z);
  float f=exp(-17.*d)*1.86+.186*exp(-4.68*d);
  f+=vSpark*(exp(-36.*z.x-2.3*z.y)+exp(-36.*z.y-2.3*z.x));
  gl_FragColor=vec4(vLight*f*(1.-smoothstep(.63,1.,d)),1.);
}
