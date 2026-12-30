precision highp float;
varying vec3 vWorld,vNormal;
varying vec2 panel;
varying float cell;
uniform vec3 sun,uEye;
uniform mat3 toWheel;
uniform sampler2D uStars,uNoise;
uniform float seated,landed,uTime,uAge;
const float tau=6.28318530718;
const vec3 amber=vec3(1.,.671,.257);
float sat(float a){return clamp(a,0.,1.);}

// Intersect the pressurised drum in its own frame. The moving reflection
// of the inhabited side is visible when a loose dish sweeps over the rim.
vec3 station(vec3 ray,vec3 sky){
  vec3 o=toWheel*vWorld,r=toWheel*ray;
  float a=max(.00001,dot(r.xy,r.xy)),b=dot(o.xy,r.xy);
  float c=dot(o.xy,o.xy)-452.*452.;
  float h=b*b-a*c;
  if(h<0.)return sky;
  float t=(-b+(c<0.?1.:-1.)*sqrt(h))/a;
  if(t<=1.)return sky;
  vec3 p=o+r*t;
  float face=1.-smoothstep(67.,79.,abs(p.z));
  float angle=mod(atan(p.y,p.x)+.112+tau,tau);
  if(uAge>.5&&angle>5.67)return sky;
  float rib=cos(angle*97.);
  vec2 plates=texture2D(uNoise,vec2(angle*3.9,p.z*.041)).rg;
  float rows=pow(.5+.5*cos(p.z*.51),9.);
  vec3 shell=mix(vec3(.013,.024,.056),vec3(.074,.091,.12),plates.x+.32*rib);
  if(c<0.)shell*=vec3(.71,1.12,.58);
  shell+=amber*rows*smoothstep(.48,.69,plates.y)*.65;
  return mix(sky,shell,.93*face);
}

// Each silvered panel sees the same star, ocean and equatorial ring
// plane as the pilot. The small normal offsets focus them independently.
vec3 reflection(vec3 ray){
  vec2 uv=vec2(.5+atan(ray.x,-ray.z)/tau,.5+asin(clamp(ray.y,-1.,1.))*2./tau);
  vec3 stars=textureLod(uStars,uv,.52).rgb;
  vec3 c=stars*stars*.81+vec3(.004,.008,.022);
  vec3 o=vec3(-.13,.927,.567)+vWorld/6400000.;
  float near=max(0.,-dot(o,ray));
  float disc=1.-length(o+near*ray);
  float range=1.e5;
  if(disc>-.014){
    range=near-sqrt(max(0.,disc*(2.-disc)));
    vec3 n=normalize(o+ray*range);
    vec2 p=n.xy+vec2(-.00072,.000314)*uTime;
    vec2 a=texture2D(uNoise,p*7.4).rg;
    vec2 b=texture2D(uNoise,p*31.7+a*.139).rg;
    vec2 f=texture2D(uNoise,p*99.+b*.031).rg;
    float wind=smoothstep(.45,.77,.44*a.x+.19*a.y+.48*b.y+.19*f.y);
    float light=smoothstep(-.083,.17,dot(n,sun));
    float spec=pow(sat(dot(reflect(ray,n),sun)),71.);
    vec3 sea=vec3(.006,.071,.207)+wind*vec3(.627,.621,.697)*(.61+.76*f.y);
    sea+=vec3(.98,.84,.736)*(1.-wind)*spec*2.97;
    sea*=.071+.929*light;
    c=mix(c,sea,smoothstep(-.004,.005,disc));
    c+=vec3(.129,.529,1.16)*exp(-abs(disc)*177.)*(.3+.83*light);
  }
  vec3 axis=normalize(vec3(-.19,.53,.94));
  float t=-dot(o,axis)/min(-.001,dot(ray,axis));
  if(t<range&&t<4.){
    float r=length(o+ray*t);
    float lane=smoothstep(1.38,1.68,r)*(1.-smoothstep(1.78,1.8,r));
    lane+=.78*smoothstep(1.82,1.86,r)*(1.-smoothstep(1.9,1.96,r));
    c=mix(c,vec3(.339,.263,.178)*(.92+.19*cos(r*183.)),lane*.73);
  }
  float glint=sat(dot(sun,ray));
  c+=vec3(1.,.867,.618)*(.23*pow(glint,27.)+5.6*pow(glint,583.));
  return station(ray,c);
}
void main(){
  vec3 toEye=normalize(uEye-vWorld);
  vec3 n=normalize(vNormal);
  vec2 p=panel;
  float radius=max(abs(p.y),max(abs(.8660254*p.x+.5*p.y),abs(.8660254*p.x-.5*p.y)));
  float aa=max(.002,fwidth(radius));
  float rim=smoothstep(.793-aa,.807+aa,radius);
  float edge=pow(1.-sat(dot(n,toEye)),3.);
  float r=length(p);
  float bevel=exp(-abs(radius-.774)*68.);
  vec2 polish=texture2D(uNoise,p*vec2(1.8,.04)+cell).rg;
  n=normalize(n+vec3(polish-.5,.13)*(.003+.056*bevel));
  vec3 reflected=reflection(reflect(-toEye,n));
  float film=.51+.32*cell;
  vec3 alloy=mix(vec3(.329,.112,.019),vec3(.156,.037,.003),cell);
  vec3 color=alloy*(.76+.22*polish.r)+reflected*mix(amber,vec3(1.),film);
  color+=amber*pow(sat(dot(n,sun)),1.8)*.143;
  color+=vec3(.218,.348,.457)*edge;
  color*=.86+.24*cell;
  color+=vec3(.97,.816,.497)*(.25+.31*polish.y)*bevel;
  // Optical fiducials are inset into the protective gasket.
  float theta=atan(p.y,p.x);
  float marks=pow(.5+.5*cos(6.*theta),14.);
  float pin=marks*smoothstep(.747-aa,.769+aa,r);
  color=mix(color,vec3(.041,.025,.019),max(rim,pin*.86));
  color+=vec3(1.,.777,.285)*.37*exp(-abs(radius-.721)*174.);
  color+=vec3(.139,.617,.738)*pin*exp(-abs(r-.851)*45.);
  color+=vec3(.102,.431,.362)*seated*.108;
  color+=amber*landed*.141;
  gl_FragColor=vec4(color,1.);
}
