varying vec2 vUv;
uniform mat3 uLook;
uniform vec2 uFocal,uCenter;
void main(){
  vec3 rd=normalize(uLook*vec3((vUv*2.-1.)*uFocal+uCenter,-1.));
  vec3 axis=solarAxis();
  float lod=max(0.,log2(785.*length(dFdy(rd)))-.42);
  vec3 col=heavens(rd,axis,lod);
  col=eclipse(rd,col,axis,solarRadius());
  float haze=volume(rd,1400.);
  col+=cool()*(.013+.024*haze);
  col+=warm()*(.027+.069*haze)*pow(max(dot(rd,axis),0.),21.);
  col+=mix(cool(),warm(),.46)*(.084*uShine+.37*uFinal)*pow(max(0.,dot(rd,axis)),7.);
  gl_FragColor=vec4(col,1.);
}
