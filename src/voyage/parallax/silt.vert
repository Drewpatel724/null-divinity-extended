attribute vec3 seed;
varying vec3 vShape;
void main(){
  float tier=step(.61,seed.z);
  float span=mix(116.,375.,tier);
  float t=uTime*(.29+seed.b*.46);
  vec3 drift=vec3(t*.59,-t*1.33,t*.43);
  drift+=vec3(sin(t+seed.y*91.),cos(t*.76+seed.x*87.),sin(t*.57+seed.z*142.))*.71;
  vec3 delta=mod(position*span+drift-uEye+span*.5,vec3(span))-span*.5;
  float d=max(.01,length(delta));
  float fade=(1.-smoothstep(.329,.498,d/span))*smoothstep(1.,6.,d);
  vec3 world=uEye+delta;
  vec3 ray=delta/d;
  vec3 toward=normalize(uSyzygy-uEye);
  vec3 view=mat3(viewMatrix)*delta;
  vec3 vel=mat3(viewMatrix)*uVelocity;
  float z=max(.34,-view.z);
  gl_Position=projectionMatrix*vec4(view,1.);
  // Project a short shutter interval, with a soft tail along the grain's
  // velocity in the camera plane. Brightness is conserved as it smears.
  vec2 speed=(vel.xy+view.xy*(vel.z/z))*uScale*.004/z;
  speed.y=-speed.y;
  float width=(.041+.217*pow(seed.x,3.4))*(1.+.82*smoothstep(.969,.998,seed.y));
  float diameter=width*(1.+2.31*tier)*uScale/z;
  float extent=min(27.,length(speed));
  float body=max(2.23,diameter);
  float aspect=1.+extent/body;
  gl_PointSize=min(42.,body+extent);
  vShape=vec3(normalize(speed+vec2(.00001,.0)),aspect);
  float side=max(dot(ray,toward),0.);
  float glint=pow(.5+.5*sin(t*3.17+seed.g*176.),12.);
  float silver=.19+.81*visibility(world);
  float energy=(.064+.52*pow(seed.y,3.))*(.87+2.24*glint);
  energy*=smoothstep(.093,1.69,diameter)*fade*silver*inversesqrt(aspect);
  vec3 pigment=mix(vec3(.54,.78,.94),vec3(1.23,.84,.49),step(.41,seed.x));
  vColor=pigment*energy*(.82+1.71*pow(side,14.)+.91*uShine);
}
