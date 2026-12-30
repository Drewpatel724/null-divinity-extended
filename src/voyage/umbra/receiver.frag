varying vec2 lens;
varying vec3 view;
uniform float uLife,uMotion;
uniform sampler2D uStars,uNoise;
const vec3 fire=vec3(2.47,.74,.122);
const vec3 air=vec3(.044,.31,.88);
float sat(float x){return clamp(x,0.,1.);}
vec3 sampleAt(vec2 p){return texture2D(uNoise,p).rgb;}

// A living night side. The low frequencies describe a broken coast. A
// second, much finer field lights settlements preferentially on its edge.
// The width of the atmosphere and the ground footprint both increase at
// grazing angles, where subpixel lamps become a continuous band of light.
vec3 ground(vec2 p,float height,float dawn,float sunrise){
  vec2 flow=sampleAt(p*.38+vec2(.392,.079)).rg;
  vec2 uv=p*.67+.031*flow+vec2(.13,.39);
  vec3 shore=sampleAt(uv),detail=sampleAt(uv*2.73);
  vec3 basalt=sampleAt(uv*8.11+.034*detail.rg);
  float terrain=.62*shore.r+.28*detail.g+.23*basalt.r;
  float land=smoothstep(.482,.507,terrain);
  float coast=exp(-27.*abs(terrain-.539));
  float banks=exp(-31.*abs(.53-detail.r));
  vec2 cities=sampleAt(p*vec2(1.19,1.41)+.049*detail.rg).rg;
  float centre=smoothstep(.49,.83,cities.r+.21*cities.g+.12*coast);
  float roads=exp(-42.*abs(.71-basalt.g));
  vec2 lattice=p*vec2(47.,64.);
  vec3 tile=textureLod(uNoise,(floor(lattice)+.5)/512.,0.).rgb;
  vec2 jitter=.63*(fract(tile.rg*51.)-.5);
  vec2 spot=fract(lattice)-.5-jitter;
  float filterSize=max(.022,dot(fwidth(lattice),fwidth(lattice))*.28);
  float point=exp(-dot(spot,spot)/filterSize)*.025/filterSize;
  float small=textureLod(uNoise,p*vec2(.169,.242),0.).b;
  float lamps=.083+.54*small+1.96*small*small*small+point*(.46+tile.b*11.46);
  float light=(coast*.67+banks*.54+roads*.58+.14)*centre*centre*land*lamps;
  vec3 artificial=mix(vec3(1.34,.37,.068),vec3(1.42,1.04,.66),smoothstep(.46,1.,tile.b));
  vec3 ocean=vec3(.005,.017,.047)*(.51+.78*detail.r);
  vec3 rock=vec3(.046,.058,.088)*terrain;
  vec3 color=mix(ocean,rock,land)+artificial*light*1.67;
  // Sheared, thin cloud cover. Densest clouds scatter the city glow.
  vec2 surf=vec2(p.x*.47,p.y*.9)+.018*flow;
  vec2 w=sampleAt(surf+vec2(.431,.113)).rg;
  vec2 rain=sampleAt(surf*2.22+.091*w).rg;
  vec2 cirrus=sampleAt(surf*vec2(5.4,12.7)+.037*rain).rg;
  float clouds=smoothstep(.41,.89,w.r*.61+rain.r*.47+cirrus.g*.33-.08*cirrus.r);
  float mist=exp(-3.46*height);
  float glow=dawn*(.47+sunrise)*exp(-7.26*height);
  vec3 high=vec3(.074,.152,.251)*(.69+cirrus.x)+fire*glow*.95;
  color=mix(color,high,clouds*(.29+.42*rain.x));
  color+=air*(.17*mist+exp(-17.*height)*.57)+glow*vec3(.91,.243,.074);
  return color;
}

void main(){
  float time=uLife;
  float radius=length(lens);
  float width=max(.002,fwidth(radius));
  float opening=smoothstep(.02,.84,time);
  float arrival=smoothstep(.54,3.76,time);
  float boundary=opening-radius;
  vec2 uv=lens+.193*normalize(view).xy;
  // Refraction is strongest at the turned rim of the crystal.
  uv*=1.-.048*pow(radius,6.);
  vec2 center=vec2(-.216,-1.34);
  const float R=1.603;
  vec2 d=uv-center;
  float r=length(d);
  float height=R-r;
  float arc=atan(d.x,d.y);
  float depth=acos(clamp(r/R,0.,1.));
  vec2 sunrise=vec2(.223,.172+arrival*.107);
  float distanceToSun=length(uv-sunrise);
  float dawn=exp(-abs(arc-.283)*4.);
  vec2 map=vec2(arc+time*.009*uMotion,depth);
  vec3 world=ground(map,max(0.,height),dawn,arrival);
  vec3 field=texture2D(uStars,uv*vec2(.172,.271)+vec2(.381,.614)).rgb;
  vec3 sky=vec3(.0018,.0043,.014)+field.bgr*field.bgr*vec3(.44,.79,1.35);
  sky+=air*(exp(36.*min(0.,height))*.51+.18*exp(9.1*min(0.,height)));
  vec3 c=mix(sky,world,smoothstep(-width,width,height));
  float limb=abs(height);
  c+=mix(air*1.43,fire,dawn)*(exp(-57.*limb)*1.21+.37*exp(-14.*limb));
  float sunlight=.19+.81*arrival;
  float halo=exp(-10.*distanceToSun)*2.36+.51*exp(-3.2*distanceToSun);
  c+=fire*sunlight*halo;
  float disc=1.-smoothstep(.018,.028,distanceToSun);
  c+=vec3(5.1,4.32,2.94)*disc*smoothstep(-.027,0.,-height);
  float streak=exp(-abs(uv.y-sunrise.y)*141.)*exp(-abs(uv.x-sunrise.x)*3.47);
  c+=vec3(2.24,1.32,.73)*streak*sunlight;
  vec2 reflection=sampleAt(lens*.71).rg;
  float bevel=smoothstep(.958,.991,radius);
  c+=air*.113*reflection.r*pow(radius,3.);
  c=mix(c,vec3(.18,.22,.39)*(.27+reflection.g)+fire*.31*abs(lens.x),bevel);
  c+=mix(air*1.73,fire,smoothstep(.34,.97,opening))*(.25*exp(-abs(boundary)*124.)+
    (1.-opening)*(3.2*exp(-abs(boundary)*47.)+.61*exp(-abs(boundary)*6.)));
  if(boundary<0.)discard;
  gl_FragColor=vec4(c,1.);
}
