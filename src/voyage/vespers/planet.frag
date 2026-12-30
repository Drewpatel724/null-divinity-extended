precision highp float;
varying vec3 vPosition,vNormal,vLocal;
uniform vec3 vDirection,uEye,vNorth,vAcross,vAlong,vPlume;
uniform sampler2D uNoise,uEstuary,uShadow;
uniform float uTime,uAge,uCoarse,vDomain,vMorning,vRadius,vTide;
float sat(float x){return clamp(x,0.,1.);}
vec2 fb(vec2 p){return texture2D(uNoise,p).xy;}

vec2 current(vec3 p){
  vec2 ll=vec2(atan(dot(p,vAlong),dot(p,vNorth)),asin(clamp(dot(p,vAcross),-1.,1.)));
  return ll*(2./3.14159265)+vec2(.315,.411)+.164*p.xz-.091*p.zy;
}

float storm(vec2 uv){
  vec2 q=uv*1.25;
  q.x+=.00044*uTime;
  vec2 a=fb(q+vec2(.285,.143));
  vec2 b=fb(q*2.8+.18*a);
  vec2 c=fb(q*7.2+.22*b+.11*a);
  vec2 d=fb(21.*q+.15*c+.29*b);
  float front=.51*a.x+.26*b.x+.19*c.y+.14*d.x;
  return smoothstep(.54,.881,front);
}

void main(){
  vec3 p=normalize(vLocal),n=normalize(vNormal);
  vec3 sun=vDirection,eye=normalize(uEye-vPosition);
  vec2 uv=current(p);
  // Switch to a tangent-plane projection over each pole. In the
  // orbital view the observer can pass directly over either pole.
  float cap=smoothstep(.71,.92,abs(dot(p,vAcross)));
  vec2 polar=vec2(dot(p,vNorth),dot(p,vAlong))*.79+vec2(.33,.41);
  float vertical=sat(dot(eye,n)),incidence=dot(n,sun);
  float day=smoothstep(-.155,.25,incidence);
  float sunset=exp(-abs(incidence+.032)*8.2);
  float dusk=1.-smoothstep(-.28,.14,incidence);
  float forward=max(0.,dot(sun,-eye));
  vec3 sunColor=mix(vec3(1.44,.52,.147),vec3(1.05,.91,.74),smoothstep(-.015,.46,incidence));
  vec3 haze=vec3(.024,.123,.202)*(.31+.67*day)+vec3(.813,.283,.094)*sunset;
  haze+=vec3(1.71,1.15,.42)*pow(forward,8.)*day;
#ifdef CLOUD
  float cover=storm(uv);
  float fiber=fb(uv*80.+vec2(.3,uTime*.0006)).y;
  float shade=storm(uv+vec2(.0014,.002));
  if(cap>.001){
    cover=mix(cover,storm(polar),cap);
    fiber=mix(fiber,fb(polar*80.).y,cap);
    shade=mix(shade,storm(polar+vec2(.0014,.002)),cap);
  }
  float edge=pow(sat(.7+cover-shade),4.);
  vec3 white=mix(vec3(.023,.078,.157),sunColor*(.39+edge*.78),day);
  white+=vec3(.34,.145,.027)*sunset*edge;
  white+=haze*.46*(1.-vertical);
  float opacity=cover*mix(.47,.84,day)*(.57+.51*fiber);
  gl_FragColor=vec4(white,opacity*smoothstep(.016,.24,vertical));
#else
  // Great-circle coordinates of this coast in metres.
  vec2 loc=vec2(asin(clamp(dot(p,vAcross),-1.,1.)),atan(dot(p,vAlong),dot(p,vNorth)))*2024.;
  vec2 town=(loc+vec2(1536.,732.))/3072.;
  vec4 grid=texture2D(uEstuary,town);
  vec2 guard=min(town,1.-town);
  grid*=smoothstep(0.,.034,min(guard.x,guard.y));
  vec2 a=fb(.75*uv),b=fb(2.25*uv+.132*a);
  vec2 c=fb(6.25*uv+.117*b+.18*a),d=fb(19.75*uv+.093*c);
  vec2 e=fb(64.5*uv+.074*d),f=fb(192.*uv+.085*e);
  vec2 gravel=fb(636.*uv+.159*f);
  if(cap>.001){
    a=mix(a,fb(.75*polar),cap);
    b=mix(b,fb(2.25*polar+.132*a),cap);
    c=mix(c,fb(6.25*polar+.117*b+.18*a),cap);
    d=mix(d,fb(19.75*polar+.093*c),cap);
    e=mix(e,fb(64.5*polar+.074*d),cap);
    f=mix(f,fb(192.*polar+.085*e),cap);
    gravel=mix(gravel,fb(636.*polar+.159*f),cap);
  }
  float cliff=.059*c.y+.038*d.y+.021*e.y+.014*f.y+.006*gravel.y;
  float continental=.51*a.x+.26*b.x+.13*c.x+.07*d.x+.035*e.x+.016*f.x;
  float coast=continental+cliff-.593;
  float bay=1.-smoothstep(.07,.49,abs(loc.x*.001)+abs(loc.y-613.)*.00017);
  float estuary=.47*coast+.32*(b.x-.51)+.16*(c.x-.56)+cliff*.62-.069;
  coast=mix(coast,estuary,bay);
  coast+=.239*grid.a;
  float aa=.0013+min(.041,fwidth(coast)*.51);
  float land=smoothstep(-aa,aa,coast);
  float sand=exp(-abs(coast)*307.);
  float shoal=exp(-abs(coast)*54.);
  float peaks=sat((.46*c.y+.34*d.y+.18*e.y-.31)*2.);
  float rock=smoothstep(.024,.127,coast)*peaks;
  float ice=smoothstep(.75,1.09,abs(dot(p,vAcross))+.071*c.x+.23*rock);
  vec3 water=mix(vec3(.002,.019,.048),vec3(.006,.147,.167),.88*shoal+.28*b.x);
  water+=vec3(.05,.153,.139)*shoal*e.y;
  vec3 vegetation=mix(vec3(.045,.166,.088),vec3(.217,.169,.079),sat(.37*a.x+.68*b.y-.21*c.x));
  vec3 stone=mix(vec3(.11,.079,.063),vec3(.28,.218,.159),c.x);
  vec3 shore=mix(vegetation,stone,sat(.79*rock+.43*grid.g));
  shore*=.55+.51*e.y+.39*f.x;
  shore=mix(shore,vec3(.74,.79,.82),ice*land);
  vec3 albedo=mix(water,shore,land);
  albedo+=vec3(.29,.281,.153)*sand*(.55+.45*gravel.y);
  // Surface-gradient relief. The signed determinant preserves normals
  // on the back side of the planet and at the dawn crossing.
  float waves=.000006*(f.y+gravel.x)+.000039*e.x;
  float crags=rock*(1.-.87*grid.g);
  float bump=mix(waves,.00051*crags+.000106*e.y+.000081*f.x+.000019*gravel.x,land);
  vec3 dx=dFdx(n),dy=dFdy(n),r1=cross(dy,n),r2=cross(n,dx);
  float det=dot(dx,r1);
  vec3 grad=(dFdx(bump)*r1+dFdy(bump)*r2)*sign(det);
  vec3 normal=normalize(n*max(abs(det),1.e-11)-grad);
  float diffuse=max(.0,dot(normal,sun)+.061);
  vec3 h=normalize(eye+sun);
  float sunImage=max(0.,dot(h,normal));
  float mirror=pow(sunImage,88.)*.19+pow(sunImage,384.)*.87;
  float wet=1.-land;
  float fair=1.;
  if(uCoarse<.5){
    fair=1.-.49*storm(uv+vec2(-.009,.018));
    if(cap>.001)fair=mix(fair,1.-.49*storm(polar+vec2(-.009,.018)),cap);
  }
  vec3 lambert=albedo*(vec3(.079,.172,.267)*(1.-.41*day)+sunColor*fair*day*(.32+1.49*diffuse));
  vec3 image=sunColor*mirror*wet*day*fair;
  float urban=texture2D(uShadow,(loc+vec2(1024.,256.))/2048.).r;
  float lively=1.-.64*urban;
  lambert*=lively;
  image*=lively*lively;
  image*=1.23-vertical*.77;
  // Low grazing angles catch the pink horizon and the upwelling tide.
  if(vDomain<1.5){
    vec3 ray=reflect(-eye,normal);
    float h=exp(-abs(dot(ray,n))*3.86);
    float caustic=.29+.38*d.y+.44*f.x+.37*gravel.y;
    vec3 horizon=mix(vec3(.041,.163,.241),vec3(.71,.241,.073),sunset*.63);
    float ripple=pow(max(.0,dot(ray,sun)),21.);
    vec3 atmosphere=horizon*(.043+.34*h)+sunColor*ripple*.14;
    float tidal=max(.0,dot(ray,normalize(vPlume-vPosition)));
    atmosphere+=vec3(.023,.521,.71)*(pow(tidal,28.)*.31+pow(tidal,84.)*.39)*(1.-vMorning);
    image+=wet*atmosphere*caustic*lively;
    image+=sand*vec3(.087,.223,.313)*(.47+.53*gravel.y);
  }
  float islands=land*(1.-ice)*sat(1.-peaks*.91);
  vec2 lots=mat2(.93,.37,-.37,.93)*loc*.81;
  vec2 tile=abs(fract(lots)-.5);
  float row=1.-smoothstep(.031,.26,min(tile.x,tile.y));
  float on=textureLod(uNoise,(floor(lots)+.5)/512.,0.).b;
  float bulbs=(.07+1.54*row)*(.16+1.49*on);
  float micro=mix(bulbs,.71,smoothstep(.29,1.38,length(fwidth(lots))));
  float lamps=grid.r*grid.r*(1.43+.84*gravel.x)*micro+.127*grid.g*gravel.y;
  float hamlets=smoothstep(.622,.79,.51*d.x+.27*e.x+.22*f.x)*smoothstep(.56,.92,gravel.x);
  lamps+=hamlets*islands*(.37+.44*f.x);
  lamps*=1.-.39*urban;
  vec3 lights=mix(vec3(1.46,.56,.082),vec3(.41,.72,1.05),smoothstep(.31,.87,grid.b));
  float wave=length(loc-vec2(13.,1074.))-vTide*496.;
  float answer=exp(-abs(wave)*.023)*step(.001,vTide);
  lights+=vec3(.29,1.91,1.43)*answer;
  vec3 color=lambert+image+lights*lamps*(.08+.59*dusk+.54*answer);
  float volume=pow(1.-vertical,2.7);
  float column=1.-exp(-.059/max(.031,vertical));
  float lowAir=step(vDomain,1.5)*smoothstep(.0,.38,distance(uEye,vPosition)/vRadius);
  color=mix(color,haze,(.18*volume+.23*column+.08*lowAir));
  color+=vec3(.056,.297,.427)*volume*(.24+.76*day);
  color+=sunColor*sunset*pow(max(.0,1.-vertical),9.)*.79;
  color+=vec3(.089,.451,.33)*answer*grid.g;
  if(uAge<.5)color=mix(color,color.gbr*vec3(.91,.77,1.15),.17);
  if(uAge>1.5)color=mix(color,color.rbg*vec3(1.,.61,1.38),.24);
  gl_FragColor=vec4(color,1.);
#endif
}
