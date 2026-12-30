precision highp float;
varying vec3 normalLocal,incident;
uniform sampler2D uStars,uNoise;
uniform vec3 uColor;
uniform float uTime,uStrength,uCoarse;

mat2 turn(float a){
  vec2 sc=vec2(cos(a),sin(a));
  return mat2(sc,vec2(-sc.y,sc.x));
}
vec2 coords(vec3 r){
  return vec2(.5+atan(r.x,-r.z)*.15915494,.5+asin(clamp(r.y,-1.,1.))*.31830989);
}
float sq(float x){ return x*x; }
// Point-spread width in the coordinates of each stellar population. Keep
// integrated power approximately constant as its parent arm recedes.
float specks(vec2 p,float seed){
  vec2 index=(floor(p)+seed+.5)/512.;
  vec2 offset=vec2(textureLod(uNoise,index,0.).b,
    textureLod(uNoise,index+vec2(7.,13.)/512.,0.).b);
  vec2 st=fract(p)-(.067+.866*offset);
  float hot=textureLod(uNoise,index+vec2(34.,0.)/512.,0.).b;
  float w=clamp(length(fwidth(p))*.45,.078,.49);
  return exp(-3.1*dot(st,st)/(w*w))*pow(hot,7.)*(.024/(w*w));
}
void main(){
  vec3 surface=normalize(normalLocal);
  vec3 I=normalize(incident);
  float rim=1.-clamp(-dot(I,surface),0.,1.);
  vec3 ray=refract(I,surface,.83);
  float halfPath=-dot(ray,surface);
  vec3 exitN=normalize(surface+2.*halfPath*ray);
  vec3 outRay=refract(ray,-exitN,1./.83);
  vec3 behind=texture2D(uStars,coords(outRay),.93).rgb;
  vec3 reflection=reflect(I,surface);
  vec3 reflected=texture2D(uStars,coords(reflection)).rgb;

  // Inclined spiral seen through the glass. Integrate only the segment
  // of the bent sightline occupied by the disk, including edge-on views.
  mat3 orbit=mat3(vec3(.892,.452,0.),vec3(-.371,.731,-.574),vec3(-.259,.512,.819));
  vec3 p=surface*orbit,d=ray*orbit;
  float extent=(uCoarse>.5?.103:.146)/max(.125,abs(d.z));
  float plane=clamp(-p.z*d.z/(d.z*d.z+.00012),0.,halfPath*2.);
  float lo=max(0.,plane-extent),hi=min(halfPath*2.,plane+extent);
  float n=uCoarse>.5?3.:7.;
  float dt=(hi-lo)/n,visibility=1.;
  vec3 light=vec3(0.);
  float phase=uTime*.148-.54;
  mat2 axes=turn(phase);
  vec3 middle=p+d*plane;
  vec2 stars=axes*middle.xy;
  for(int j=0;j<7;j++){
    if(float(j)>=n)break;
    vec3 at=p+d*(lo+dt*(.5+float(j)));
    float r=length(at.xy);
    // Shear a pair of arms. Small bends travel through the pattern and
    // keep the dark leading edges offset from the hot, trailing knots.
    float a=phase+3.13*log(r+.151)+.065*sin(16.*r+.42*uTime);
    vec2 uv=turn(a)*at.xy;
    vec2 gas=texture2D(uNoise,uv*1.21+vec2(.04,.27)*at.z).rg;
    vec2 grit=texture2D(uNoise,(turn(phase*.42+a*.58)*at.xy)*5.46+gas*.068+vec2(.55,.36)*at.z).rg;
    float lane=(uv.y+(gas.x-.5)*(.057+.247*r)+.033*(grit.x-.5))/(r+.028);
    float lead=lane+.259*uv.x/(r+.026);
    float arm=exp(-sq(lane)*10.);
    float cloud=max(0.,.81*gas.y+.86*grit.x-.219);
    float starsBorn=cloud*sq(cloud);
    float core=exp(-r*19.);
    float cold=smoothstep(.081,.176,r);
    float z=(at.z+.014*(gas.x-.5))/(.032+.083*core+.018*gas.y);
    float mass=exp(-sq(z)-1.36*r)*(1.-smoothstep(.65,.91,r));
    float old=exp(-r*6.25)*(.095+.41*cloud);
    vec3 young=mix(vec3(1.33,.68,.24),vec3(.135,.52,1.56),smoothstep(.10,.36,r));
    float knot=pow(max(.01,grit.y+.23*grit.x),6.);
    vec3 emission=young*(.147+.86*starsBorn)*(.09+2.93*arm);
    emission+=vec3(1.91,.109,.137)*knot*(.045+1.23*arm);
    emission=emission*cold+vec3(1.5,.76,.32)*(old+core*.61);
    float dust=exp(-sq(lead)*34.)*(.236+2.8*grit.y)+.49*sq(1.-gas.x);
    float optical=dust*mass*dt*28.*cold;
    float absorb=exp(-optical);
    light+=visibility*emission*mass*(dt*16.2)*(.16+.84*absorb);
    visibility*=absorb;
  }
  vec3 nearest=p+halfPath*d;
  float center=length(nearest);
  float disk=(1.-smoothstep(.4,.84,length(stars)))*exp(-sq(middle.z)*25.);
  vec3 starColor=mix(vec3(1.71,.81,.38),vec3(.64,1.19,2.45),smoothstep(.08,.31,center));
  // Dust in front of recent star formation is thin enough to resolve
  // against the background. Sample it at the midplane crossing.
  vec2 grain=texture2D(uNoise,stars*1.94).rg;
  vec2 curl=texture2D(uNoise,stars*7.1+.19*grain).rg;
  float veils=clamp((.69*grain.x+curl.y-.52)*1.58,0.,1.);
  float outer=smoothstep(.094,.32,center)*disk;
  light*=1.-vec3(.83,.93,.989)*veils*outer;
  float birth=pow(max(0.,curl.y*1.27+grain.y*.61-.245),5.);
  light+=outer*birth*light.b*vec3(.57,.84,1.32)*1.09;
  float nodes=specks(stars*125.,11.);
  if(uCoarse<.5)nodes+=specks(stars*209.,556.);
  light+=starColor*nodes*disk*(.16+visibility+.93*light.b)*1.93;
  // A foreground population crosses the arms with actual parallax.
  vec3 halo=p+d*(.63*halfPath);
  light+=vec3(.71,.94,1.33)*specks(halo.xy*43.+halo.z*13.,412.);
  float nucleus=exp(-center*32.);
  vec2 bar=turn(phase+1.6)*nearest.xy;
  float bulge=exp(-length(vec3(bar.x*9.,bar.y*22.,nearest.z*17.)));
  light+=vec3(1.67,.62,.131)*bulge*(.37+.63*visibility);
  light+=vec3(3.2,1.67,.66)*nucleus*(.27+.73*visibility);
  light+=vec3(.003,.008,.021)+behind*behind*visibility*.34;
  light+=reflected*reflected*(.13+rim*1.6);

  // A second reflection, faint and much sharper, on the inside face.
  float fresnel=rim*rim;
  light+=uColor*(.36*fresnel+.91*pow(rim,18.)+.079*exp(-sq((rim-.68)*39.)));
  float spec=max(0.,dot(reflection,normalize(vec3(-.88,.61,.16))));
  light+=vec3(.51,.76,1.41)*(.21*pow(spec,23.)+1.31*pow(spec,512.));
  gl_FragColor=vec4(light*uStrength,1.);
}
