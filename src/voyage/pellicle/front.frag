varying vec3 vWorld,vNormal;
varying vec2 vUv;
uniform float returnWave;
void main(){
  vec3 n=normalize(vNormal),v=normalize(uEye-vWorld);
  float facing=abs(dot(n,v));
  float curve=pow(1.-facing,3.);
  float d=distance(uEye,vWorld);
  vec2 st=n.xy+vec2(.57,-.26)*n.z;
  vec2 dust=gas(st*.96+uTime*.011);
  vec2 air=gas(st*3.89+dust*.17-uTime*.017);
  vec2 fine=gas(st*10.7+air*.13+uTime*.013);
  float peaks=cone(dust.x*.47+air.y*.4+fine.y*.24-.72,39.);
  float foam=sq(peaks)*(.12+.88*fine.y);
  float angle=dot(n,normalize(reply.xyz-signalFront.xyz+vec3(.01,.0,.0)));
  float notch=cone(fract(angle*6.+dust.x*.17)-.43,43.);
  vec3 response=returnWave>.5?lamp:tide;
  float r=returnWave>.5?reply.w:signalFront.w;
  float aa=smoothstep(.5,26.,r)*fade(2140.,3020.,r)*fade(.0,2610.,d);
  float opacity=.011+foam*.094+curve*(.17+.23*air.x)+notch*.14;
  if(returnWave>.5){
    opacity+=curve*.21;
    opacity*=1.34;
  }
  gl_FragColor=vec4(response*opacity*aa,1.);
}
