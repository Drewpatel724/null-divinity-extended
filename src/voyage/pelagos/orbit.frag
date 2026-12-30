precision highp float;
varying vec2 vUV;
uniform mat3 uLook;
uniform vec2 uFocal,uCenter;
uniform sampler2D uNoise,uStars;
uniform vec3 uEye,sun;
uniform float uTime,uAge,uCoarse;
const float TAU=6.28318530718;
const float PI=3.14159265359;
const vec3 origin=vec3(-.13,.927,.567);
const vec3 storm=vec3(-.185,.896,.4);
const vec3 gold=vec3(1.,.734,.415);
const vec3 air=vec3(.081,.45,1.28);
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec2 cloud(vec2 p){return texture2D(uNoise,p).rg;}
vec2 project(vec3 r){return vec2(.5+atan(r.x,-r.z)/TAU,.5+asin(clamp(r.y,-1.,1.))/PI);}

vec3 corona(vec3 d){
  vec3 right=normalize(cross(sun,vec3(0.,1.,0.)));
  vec2 p=vec2(dot(d,right),dot(d,cross(right,sun)))/.019;
  float distance=length(d-sun)/.019;
  if(distance>39.)return vec3(0.);
  float theta=atan(p.y,p.x);
  vec3 heat=vec3(1.,.605,.307);
  vec3 c=heat*(.75/(.17+.143*distance*distance)+.049*exp(-.11*distance));
  c+=vec3(1.,.923,.716)*21.*(1.-smoothstep(.93,1.045,distance));
  c+=vec3(1.,.81,.58)*.19*exp(-abs(p.y)*8.)*exp(-abs(p.x)*.146);
  float spoke=pow(max(0.,cos(theta*8.)),23.);
  float rays=cloud(vec2(theta*.87,log(.1+distance)*.041-uTime*.002)).x;
  c+=heat*exp(-.29*distance)*(.49*spoke+.57*rays*rays);
  return c*(1.-smoothstep(24.,39.,distance));
}

// The crater floor and ejecta ring have opposite slopes. Use the projected
// light direction on the tangent plane to put each shadow on the right lip.
vec2 crater(vec2 point,vec2 light){
  vec2 p=fract(point)-.5;
  vec3 h=fract(floor(point).xyx*vec3(.11369,.13787,.10761));
  h+=dot(h,h.yzx+19.173);
  h=fract((h.xxy+h.zyx)*h.yzx);
  p-=.256*(h.xy-.5);
  float radius=.067+.191*h.z*h.z;
  float d=length(p)/radius;
  float edge=exp(-sq((d-.923)*9.3));
  float bowl=1.-smoothstep(.57,.96,d);
  float rim=exp(-sq((d-1.047)*11.7));
  float radial=dot(p,light)/max(.0001,length(p));
  float relief=radial*(.29*rim-.31*edge-.116*bowl);
  float age=smoothstep(.07,.76,h.x+.36*h.z);
  float albedo=.21*edge-.37*bowl+.077*exp(-sq((d-1.08)*3.7));
  return vec2(relief,albedo)*age;
}

vec3 satellite(vec3 d,vec3 col){
  // The shepherd's ice crags catch direct light on only one side.
  vec3 m=normalize(vec3(.469,.837,.293));
  float facing=dot(m,d);
  if(facing<.975)return col;
  vec3 offset=d*facing-m;
  float bound=1.-dot(offset,offset)/(.155*.155);
  if(bound<=0.)return col;
  vec3 n=offset/.155-sqrt(bound)*d;
  vec3 east=normalize(cross(m,vec3(0.,1.,0.))),north=cross(east,m);
  vec2 surface=vec2(dot(n,east),dot(n,north))/(1.-.31*dot(n,m));
  vec2 uv=n.xy*.417+n.z*vec2(.095,-.269);
  vec2 a=cloud(uv);
  vec2 b=cloud(uv*3.8+a*.087);
  vec2 c=cloud(uv*19.78+b*.055);
  vec2 cracks=cloud(uv*6.73+c*.026);
  vec2 lightDir=vec2(dot(east,sun),dot(north,sun));
  vec2 p=surface+vec2(6.37,4.08);
  vec2 impact=crater(p*3.1,lightDir)+crater(rot(1.1)*p*6.7,rot(1.1)*lightDir);
  if(uCoarse<.5)impact+=.71*crater(p*16.3,lightDir)+.52*crater(p*30.1,lightDir);
  float slope=b.x*.6+c.x*.41;
  float ridge=pow(max(0.,1.-abs(b.y-.23*c.y-.42)),24.);
  float frost=pow(max(0.,1.-abs(cracks.x-.25*cracks.y-.39)),67.);
  float light=sat(dot(normalize(n+vec3(b-.5,slope-.5)*.16),sun));
  light=max(0.,light+impact.x*smoothstep(.0,.17,light));
  float matter=a.x*.21+a.y*.52+b.x*.33+c.x*.23;
  vec3 albedo=mix(vec3(.085,.143,.226),vec3(.698,.736,.743),matter);
  albedo*=.47+.66*slope+.146*ridge+.22*frost+impact.y;
  albedo*=1.-.437*smoothstep(.63,.78,a.x+.18*b.y);
  vec3 color=albedo*(vec3(.018,.028,.047)+light*vec3(.91,.793,.663));
  color+=vec3(.09,.17,.29)*pow(1.-sqrt(bound),3.)*(light+.061);
  return mix(col,color,smoothstep(0.,.036,bound));
}

vec3 space(vec3 d,float lod){
  vec2 uv=project(d);
  vec3 s=textureLod(uStars,uv,lod).rgb;
  vec3 stars=s*s*vec3(.122,.132,.151);
  stars+=s*s*s*s*vec3(.67,.65,.68);
  vec2 f=cloud(uv*vec2(5.9,3.8));
  stars+=s.bbr*vec3(.005,.02,.04)*f.x*f.y;
  // Pinpoint lights remain visible over a much wider range of exposure.
  vec3 band=d.zyx;
  band.xy=rot(.934)*band.xy;
  band.xz=rot(-.762)*band.xz;
  vec3 atlas=textureLod(uStars,project(band),lod+.04).rgb;
  stars+=atlas*atlas*atlas*vec3(.27,.18,.074);
  // Above the spin axis a thin ridge of dust is backlit by distant stars.
  vec3 axis=normalize(vec3(.018,.846,.541));
  float high=smoothstep(.27,.89,dot(d,axis));
  if(high>.001){
    vec3 east=normalize(cross(vec3(0.,1.,0.),axis)),up=cross(axis,east);
    vec3 crown=vec3(dot(d,east),dot(d,up),-dot(d,axis));
    crown.xy=rot(.477)*crown.xy;
    vec3 ridge=textureLod(uStars,project(crown),lod).rgb;
    stars+=high*(ridge.bgr*ridge.bgr*vec3(.137,.107,.288)+ridge*ridge*ridge*.43);
  }
  stars+=vec3(.00032,.00093,.0028);
  return satellite(d,stars)+corona(d);
}

// The rings share an equatorial plane. Empty lanes between the denser
// ice beds let the stars through. The far arc passes into planetary shadow.
vec3 rings(vec3 o,vec3 d,vec3 color,float limit){
  vec3 normal=normalize(vec3(-.19,.53,.94));
  float t=-dot(o,normal)/min(-.0001,dot(normal,d));
  if(t>=limit||t>4.)return color;
  vec3 p=o+d*t;
  float radius=length(p);
  if(radius<1.34||radius>2.17)return color;
  float a=smoothstep(1.39,1.67,radius)*(1.-smoothstep(1.791,1.798,radius));
  a+=.71*smoothstep(1.814,1.817,radius)*(1.-smoothstep(1.864,1.945,radius));
  a+=.27*smoothstep(1.96,1.98,radius)*(1.-smoothstep(1.991,1.996,radius));
  a+=.19*smoothstep(2.04,2.062,radius)*(1.-smoothstep(2.065,2.074,radius));
  vec2 q=cloud(vec2(radius*1.61,.441)),b=cloud(vec2(radius*7.41,.592));
  float f=fwidth(radius);
  float fine=.71+.13*cos(114.*radius+q.x*2.)*(1.-smoothstep(.012,.029,f))
    +.09*cos(397.*radius)*(1.-smoothstep(.002,.008,f));
  float opacity=sat((.29+q.x*.62+.74*b.x)*fine*a);
  float shadow=length(p+sun*max(0.,-dot(p,sun)));
  float lit=smoothstep(.961,1.057,shadow);
  float forward=pow(max(0.,dot(d,sun)),12.);
  vec3 dust=mix(vec3(.22,.233,.27),vec3(.667,.555,.421),q.y);
  vec3 ring=dust*mix(vec3(.013,.02,.031),vec3(.264,.239,.203),lit);
  ring+=gold*lit*forward*(.16+.27*q.y);
  return mix(color,ring,opacity*.9);
}

// A shear field carries moisture around a cyclone. Winding declines
// continuously toward the outer front. The eye itself remains clear.
vec3 weather(vec2 p){
  vec2 r0=cloud(p*11.58);
  vec2 f=cloud(p*38.041+r0*.079);
  vec2 v=p+.005*(r0-.5)+.0016*(f-.5);
  float r=length(mix(p,v,smoothstep(.002,.03,length(p))));
  float stormMask=1.-smoothstep(.012,.12,r);
  float wind=(7.38+.020*uTime)*exp(-r*28.)+1.47*exp(-r*9.);
  vec2 q=rot(wind)*v;
  vec2 bands=cloud(q*6.81+vec2(.64,.375));
  vec2 curl=cloud(q*15.4+bands*.064+vec2(.001,-.00028)*uTime);
  vec2 heat=cloud(p*131.13+f*.049+uTime*.00047);
  vec2 fine=cloud(p*312.2+heat*.069);
  float front=smoothstep(-.41,.47,cos(dot(p,vec2(34.9,-41.6))+4.5*r0.x+3.8*bands.y));
  float coverage=.51*bands.x+.36*curl.x+.27*curl.y+.23*f.x+.26*r0.x;
  coverage+=front*.093-.104;
  coverage+=stormMask*(.083+exp(-sq((r-.006)/.023))*.42);
  coverage+=.185*heat.x+.17*fine.y-.148;
  coverage*=smoothstep(.0024,.0051,r);
  float height=smoothstep(.552,1.17,coverage);
  float billow=height*(.31+.23*heat.x+.26*f.x+.26*fine.x);
  return vec3(height,billow,mix(heat.y,fine.y,.56));
}

// Ocean microfacets. Use Smith masking at the limb so direct sunlight
// becomes a ribbon of glints on the water without blowing out the horizon.
float glitter(vec3 n,vec3 v,vec3 l,vec2 uv){
  vec2 waves=cloud(uv*417.+vec2(.018,-.021)*uTime);
  vec2 chop=cloud(uv*113.4+waves*.068);
  vec3 m=normalize(n+vec3(waves.x-.5,chop.x-.5,waves.y-.5)*.082);
  vec3 h=normalize(v+l);
  float rough=.009+.008*chop.y;
  float distribution=rough/(PI*sq(1.-(1.-rough)*sq(sat(dot(m,h)))));
  float nl=sat(dot(m,l)),nv=sat(dot(m,v));
  float F=.021+.979*pow(1.-sat(dot(h,v)),5.);
  float maskL=2.*nl/(nl+sqrt(rough+(1.-rough)*nl*nl));
  float maskV=2./(nv+sqrt(rough+(1.-rough)*nv*nv));
  return .25*distribution*maskV*maskL*F;
}

vec3 pelagos(vec3 o,vec3 d,float impact,float t){
  vec3 n=normalize(o+t*d),eye=-d;
  vec3 pole=normalize(storm);
  vec3 east=normalize(cross(pole,vec3(0.,0.,1.)));
  vec3 south=cross(east,pole);
  vec2 uv=vec2(dot(n,east),dot(n,south));
  uv+=uTime*vec2(-.00072,.000314);
  float mu=sat(dot(n,eye));
  float height=dot(n,sun);
  float lit=smoothstep(-.055,.109,height);
  float noon=smoothstep(.014,.34,height);
  float cloudLit=smoothstep(-.085,.132,height);
  float sunHalo=pow(sat(dot(d,sun)),9.);
  float grazing=pow(1.-mu,3.);
  vec3 lamp=mix(vec3(1.,.526,.268),vec3(1.,.93,.856),noon);
  vec2 current=cloud(uv*19.);
  vec3 vapor=weather(uv);
  float opacity=smoothstep(.017,.53,vapor.x);
  vec2 lightDir=vec2(dot(east,sun),dot(south,sun));
  vec3 upwind=uCoarse>.5?vapor:weather(uv+.0037*lightDir);
  float shadow=smoothstep(-.055,.29,upwind.x-vapor.x);
  vec3 water=mix(vec3(.00081,.003,.007),vec3(.001,.059,.134),lit*(.42+.55*current.x));
  water+=vec3(.004,.077,.128)*current.y*current.x*lit;
  float specular=glitter(n,eye,sun,uv)*(.29+2.67*sq(cloud(uv*259.).x));
  water+=lamp*lit*specular*.673;
  water*=1.-.72*shadow;
  vec3 top=n*(1.+.0021*vapor.y);
  vec3 normal=normalize(cross(dFdx(top),dFdy(top)));
  normal*=sign(dot(normal,n));
  float direct=sat(dot(normal,sun)*.92+.148);
  vec3 skyLight=mix(vec3(.01,.026,.068),vec3(.143,.26,.42),cloudLit);
  vec3 cumulus=skyLight*(.36+.55*vapor.y+.39*vapor.z)+lamp*cloudLit*(.11+direct*1.13);
  cumulus*=.63+.38*vapor.x+.15*vapor.z;
  cumulus*=1.-.62*shadow;
  vec3 sea=mix(water,cumulus,opacity);
  float radius=length(uv);
  vec2 cirrus=rot(-.69+4.8*exp(-radius*17.))*uv;
  vec2 silk=cloud(cirrus*vec2(12.,24.)+.12*current);
  vec2 ice=cloud(cirrus*vec2(52.,104.)+silk*.188);
  float veil=smoothstep(.46,.94,silk.x-.23*silk.y+.29*ice.y+.26*ice.x);
  sea+=veil*.127*(skyLight+lamp*cloudLit*.51);
  vec2 cells=uv*vec2(24.,31.);
  float cell=dot(floor(cells),vec2(29.147,42.19));
  float bolt=pow(.5+.5*cos(uTime*1.83+cell),93.)*pow(.5+.5*cos(cell*7.8),13.);
  vec2 flash=fract(cells)-.5;
  sea+=bolt*opacity*vec3(.11,.33,.7)*exp(-dot(flash,flash)*22.)*(1.-lit);
  float airMass=1./max(.035,mu+.03);
  vec3 transmission=exp(-vec3(.035,.053,.096)*airMass);
  vec3 scatter=(vec3(.001,.027,.084)+air*(.11+.49*cloudLit))*mix(.39,1.,lit);
  scatter+=lamp*(.37+1.21*sunHalo)*cloudLit*grazing;
  sea=sea*transmission+scatter*(1.-transmission);
  sea+=air*exp(-abs(1.-impact)*196.)*(.12+.84*cloudLit);
  return sea;
}
void main(){
  vec3 d=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  vec3 o=origin+uEye/6400000.;
  float lod=max(0.,log2(815.*length(dFdy(d)))-.4);
  float along=max(0.,-dot(o,d));
  vec3 closest=o+d*along;
  float impact=length(closest);
  float t=along-sqrt(max(0.,1.-impact*impact));
  float horizon=1.-smoothstep(.99965,1.00035,impact);
  vec3 c=vec3(0.);
  if(horizon<1.){
    c=space(d,lod);
    float h=max(0.,impact-1.);
    float sunward=smoothstep(-.108,.13,dot(normalize(closest),sun));
    float optical=exp(-h*483.);
    float halo=pow(sat(dot(d,sun)),13.);
    vec3 scatter=air*(.12+.98*sunward)+gold*sunward*(.19+2.5*halo);
    c=c*(1.-optical*.92)+scatter*(optical+.081*exp(-h*72.));
    c+=gold*.046*exp(-abs(h-.0109)*692.)*sunward;
  }
  if(horizon>0.)c=mix(c,pelagos(o,d,impact,t),horizon);
  c=rings(o,d,c,horizon>.5?t:1e5);
  if(uAge<.5)c*=vec3(1.09,1.025,.91);
  if(uAge>1.5)c*=vec3(.859,.872,1.18);
  gl_FragColor=vec4(c,1.);
}
