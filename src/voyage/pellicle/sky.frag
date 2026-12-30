varying vec2 vUV;
void main(){
  vec3 ray=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  vec3 st=stars(ray);
  vec3 c=st*vec3(.73,.66,.65);
  // Turbulent dust from a nearby ionisation front.
  vec3 axis=normalize(vec3(.39,.83,-.36));
  vec2 p=vec2(dot(ray,axis),dot(ray,vec3(-.82,.44,.27)));
  vec2 sweep=gas(p*.316+vec2(.36,.16));
  vec2 warp=gas(p*vec2(.86,.67)+sweep*.079);
  float edge=p.x-.21+(sweep.x-.5)*.31+(warp.y-.5)*.09;
  float lane=exp2(-abs(edge)*9.);
  vec2 thread=gas(p*vec2(2.43,1.31)+.12*warp+.041*sweep);
  float extinction=sat(warp.x-.15+thread.y*.39);
  c*=1.-lane*.89*extinction;
  c+=mix(vec3(.0031,.0081,.017),vec3(.034,.027,.032),warp.y)*lane*(.21+sweep.y*.79);
  c+=vec3(.17,.038,.009)*exp2(-abs(edge)*27.)*sq(thread.x)*extinction;
  float d=length(ray-sun);
  float exposed=.061+.939*directSun();
  float r=.0247;
  vec3 axisX=normalize(cross(sun,vec3(0.,1.,0.)));
  vec2 uv=vec2(dot(ray,axisX),dot(ray,cross(axisX,sun)));
  float a=atan(uv.y,uv.x);
  float angle=d/max(.0001,r);
  float grains=fb(uv*103.+uTime*.007);
  float corona=fb(vec2(a*(1./tau),d-.003*uTime));
  float spikes=pow(abs(cos(a*4.+.43)),22.);
  float line=exp2(-abs(uv.y+.08*uv.x)*640.)*exp2(-d*3.);
  float flare=.36+spikes*1.6+pow(abs(cos(a*6.+.36)),65.)*.7;
  float rim=exp2(-max(0.,d-r)*(33.+corona*18.));
  c+=copper*exposed*(.077/(.048+4.68*d*d)+rim*(.45+corona)*.68);
  c+=lamp*exposed*(flare*.54*exp2(-d*15.)+.087*line);
  float body=fade(r-.00024,r+.00024,d);
  c+=lamp*body*(6.+5.*sqrt(max(0.,1.-angle*angle))+grains);
  gl_FragColor=vec4(c,1.);
}
