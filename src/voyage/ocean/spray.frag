varying vec2 st;
varying float size,sun,fog;
void main(){
  float d=dot(st,st);
  if(d>.996||size<.001)discard;
  float h=sqrt(1.-d);
  vec3 normal=vec3(st,h);
  float rim=positive(1.-h,2.);
  float point=positive(dot(normal,vec3(-.472,.568,.674)),67.);
  float cap=positive(dot(normal,vec3(.293,-.797,.529)),24.);
  vec3 col=vec3(.16,.74,.81)*(.31+rim*.97+sun*.36);
  col+=vec3(1.01,1.2,1.1)*(.13*st.y+1.48*point+.69*cap);
  float alpha=clamp(.35+.83*rim+point+cap,.0,1.);
  #ifndef SPRAY
  alpha*=.68;
  col+=vec3(.17,.42,.48)*h;
  #endif
  gl_FragColor=vec4(col,fog*alpha*(1.-smoothstep(.81,1.,d)));
}
