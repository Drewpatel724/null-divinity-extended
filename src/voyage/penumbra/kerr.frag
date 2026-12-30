// Backwards from a locally nonrotating observer. M = G = c = 1. The ray
// is past directed, so E=p_t and j=p_phi has the opposite sign to the
// angular momentum of the arriving radiation. No division by E in the
// ergosphere. Solve for 1/r and a *unit direction*, rather than angles:
// the winding rays pass the axis without a pole singularity.
precision highp float;
varying vec2 vUV;
uniform vec4 uHeat[6];
uniform int uSpots;
uniform vec3 uEye,uVelocity,uBroadcast,uSecondSignal;
uniform sampler2D uFlightTime;
uniform mat3 uLook;
uniform vec2 uFocal,uCenter,uGate;
uniform float uAge,uTime,uCoarse,uDeep,uReturn,uSplit,uFlare;
uniform sampler2D uStars,uNoise,uRing,uTransport,uShore,uRelays;
const float a=.998;
const float relayLatency=.15;
const float aa=.996004;
const float tau=6.283185307;
const float M=300.;
const float c=395.;
const float rh=1.0632139225;
const float isco=1.236970655;
const float pi=3.141592654;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
vec2 spin(vec2 v,float t){float k=cos(t),s=sin(t);return vec2(k*v.x+s*v.y,k*v.y-s*v.x);}
float az(vec3 v){return atan(v.x,v.z)/tau;}
vec3 warm(float t){
  vec3 gas=mix(vec3(1.,.108,.017),vec3(1.,.51,.198),smoothstep(.25,.75,t));
  gas=mix(gas,vec3(1.,.92,.793),smoothstep(.66,1.21,t));
  return mix(gas,vec3(.475,.797,1.28),smoothstep(1.24,1.98,t));
}
vec3 firmament(vec3 ray,float lod){
  vec3 p=ray;
  p.xy=spin(p.xy,-.61);p.yz=spin(p.yz,.532);
  vec2 uv=vec2(.5+az(p),.5+asin(clamp(p.y,-1.,1.))/pi);
  vec3 base=textureLod(uStars,uv,lod).rgb;
  vec2 cloud=textureLod(uNoise,uv*vec2(7.,2.25)+vec2(.25,.043),lod+.15).rg;
  vec3 gas=base*base*vec3(.99,1.13,1.48);
  gas+=.073*vec3(.06,.24,.59)*cloud.g*cloud.r;
  float lane=p.y+.07*cloud.r+.128*base.g-.062;
  float emission=1.55*exp(-abs(lane)*8.)*sq(.16+cloud.g);
  vec3 north=vec3(.15,.36,.72),south=vec3(.643,.256,.187);
  gas+=(.09+3.7*base.g)*emission*mix(north,south,smoothstep(-.51,.8,p.x));
  return gas*.67;
}
// A ray arrives at the station's direction in the global (untilted)
// Kerr coordinates. The emitter starts on the equator, so ±latitude
// give the same delay. Bilinear per layer, linear between source radii.
float broadcastDelay(vec3 ray,vec3 source,float layer){
  float floorLayer=floor(layer);
  vec2 uv=vec2(az(ray)-source.x,(clamp(abs(ray.y)*48./.53,.5,47.5)+48.*floorLayer)/528.);
  float d0=textureLod(uFlightTime,uv,0.).r;
  float d1=textureLod(uFlightTime,uv+vec2(0.,1./11.),0.).r;
  // 0.15 M for the relay to pick up and re-emit. This exceeds the
  // interpolation uncertainty at the fold of the arrival surface.
  return 32.+source.z+mix(d0,d1,fract(layer))+relayLatency;
}
// The foundries at r = 25.6 are closer than the background stars.
// Read the first outbound crossing of that sphere, including travel time.
// Kepler azimuth is a phase convention on the inclined atlas. The
// factories use station keeping, not a geodesic model for a rigid city.
vec3 harbour(vec3 ray,vec3 bg,float age,float lod,float transmission){
  vec3 p=ray;
  p.xy=spin(p.xy,.259);p.yz=spin(p.yz,-.283);
  if(abs(p.y)>.095)return bg;
  vec2 uv=vec2(4.*(az(p)-.001218*(uTime*c/M-age))+.186,.5+p.y/.19);
  float mip=clamp(lod,0.,7.);
  vec4 wharf=textureLod(uShore,uv,mip);
  vec3 lamps=textureLod(uRelays,uv,max(0.,mip-1.)).rgb;
  float twilight=.47+.53*sq(sat(.49-.57*p.z+.17*p.y));
  float clock=uTime*c/M-age;
  float response=uSplit*c/M-age;
  float dispatch=0.,flash=0.,again=0.;
  if(response>31.){
    float first=clamp((uBroadcast.y-1.54)/.011,0.,2.);
    float delta=response-broadcastDelay(ray,uBroadcast,first);
    dispatch=smoothstep(0.,.58,delta);
    flash=smoothstep(0.,.37,delta)*exp(-sq(.94*(delta-.6)));
    if(uSecondSignal.z>0.){
      float layer=3.+clamp((uSecondSignal.y-1.77)*7./.17,0.,7.);
      float d=response-broadcastDelay(ray,uSecondSignal,layer);
      again=smoothstep(0.,.31,d)*exp(-sq(.98*(d-.5)));
    }
  }
  float pendulum=.78+.22*sin(12.*uv.x+clock*2.17);
  vec3 fire=vec3(2.4,1.,.29)*lamps.r*(.32+dispatch*1.84);
  fire+=vec3(.18,1.,1.91)*lamps.g*(.81+dispatch+flash*1.72);
  fire+=vec3(2.7,1.84,.85)*lamps.b*(.59+pendulum*.47+flash*3.16);
  fire+=vec3(4.96,2.13,.55)*again*(lamps.b+.76*lamps.r);
  if(uGate.y>0.)fire+=uGate.y*vec3(.24,2.13,4.62)*exp(-sq((uGate.x-age)/.74))*dot(lamps,vec3(2.3));
  vec3 steel=1.4*wharf.rgb*twilight;
  vec3 ambient=vec3(.014,.031,.065)*wharf.a;
  return bg*(1.-wharf.a)+steel+ambient+fire*(.94+transmission*.05);
}
vec3 flow(vec2 uv,float lod){return textureLod(uRing,uv,clamp(lod,0.,8.)).rgb;}
// A thin photosphere of hot orbiting gas. The position is evaluated at
// the retarded emission time. An independent field of returning flux
// carries the redshifted light of the inner disk back onto its surface.
vec4 annulus(float x,float longitude,float travel,float ell,float E,float j,float Q,
             float incidence,float order,float blur,float face){
  if(x<.041||x>.815||ell<.035)return vec4(0.);
  float r=1./x, y=log(r/isco),f=x*sqrt(x);
  float omega=f/(1.+a*f);
  float proper=sqrt(max(1.e-6,1.-3.*x+2.*a*f))/(1.+a*f);
  float shift=clamp(proper/max(.002,E+omega*j),.16,3.16);
  float local=smoothstep(.11,1.27,ell);
  float inner=smoothstep(isco,1.69,r),outer=1.-smoothstep(10.,22.,r);
  float clock=uTime*c/M-travel;
  float alpha=longitude-clock*omega/tau;
  float shear=.32*y-.10*sin(y*3.);
  // Reset only the advecting coordinates, with two overlapping samples.
  // This prevents long flights and rewinds from drawing the texture
  // out to an infinitely thin spiral.
  float cycle=clock/31.;
  float h0=fract(cycle),h1=fract(cycle+.5);
  float material=longitude-.40*clock/tau*.16;
  vec2 uv0=vec2(material-(h0-.5)*31.*(omega-.064)/tau+shear,y*.731);
  vec2 uv1=vec2(material-(h1-.5)*31.*(omega-.064)/tau+shear,y*.731+.31);
  float fade=.5-.5*cos(h0*tau);
  vec3 eddy=mix(flow(uv1,blur),flow(uv0,blur),fade);
  vec2 turbulent=vec2(2.*alpha+eddy.g*.086,y*1.806+.039*eddy.r);
  float shoulder=textureLod(uNoise,turbulent,blur).r;
  vec3 streak=flow(vec2(longitude*3.-.007*clock+y*.358,y*2.87+.046*eddy.g),blur+.95);
  // Trace an additional pair of short-lived current sheets through
  // the same shear field. Both faces advect at their own retarded
  // time. The third simulation channel is magnetic energy, the second
  // is dissipation. The field stays periodic across the longitude cut.
  float sheet=0.,cool=0.;
  if(uCoarse<.5){
    vec2 delta=vec2(eddy.b-.48,eddy.r-.47);
    vec2 small=vec2(5.,6.3);
    vec2 bend=delta*vec2(.047,.123)+vec2(.0,shoulder*.15);
    vec3 cells=mix(flow(uv1*small+bend,blur+1.14),
                   flow(uv0*small+bend,blur+1.14),fade);
    float detail=1.-smoothstep(2.09,5.1,blur);
    float dissipation=.58*cells.g+.42*streak.g;
    float field=.54*cells.b+.46*eddy.b;
    sheet=smoothstep(.45,.86,dissipation)*smoothstep(.28,.86,field)*detail;
    cool=(1.-smoothstep(.16,.56,cells.r))*(.27+.73*field)*detail;
    shoulder+=detail*(cells.r-.46)*.48;
  }
  float line=sin(y*376.+9.*eddy.r+3.8*shoulder)*(1.-smoothstep(1.1,3.9,blur));
  float materialLight=.31+1.19*eddy.r+.35*eddy.g+.68*streak.r+.41*shoulder;
  float density=pow(max(.15,materialLight*.78),3.3)*(.948+.052*line)*(.92+.81*sheet-.52*cool);
  // Limb brightening is bounded at a grazing incidence. Cached returning
  // flux and spectral moments are indexed by emitter radius and direction.
  // Rows 0 and 1 are the constant and quadratic terms of the
  // azimuth-averaged Thomson phase function times irradiance.
  float slot=sat(y/2.96);
  float mu=sat(sqrt(max(Q,0.))*x*shift);
  float flux0=textureLod(uTransport,vec2(slot,.5/260.),0.).r;
  float flux2=textureLod(uTransport,vec2(slot,1.5/260.),0.).r;
  float colourT=textureLod(uTransport,vec2(slot,2.5/260.),0.).r;
  float multiple=textureLod(uTransport,vec2(slot,3.5/260.),0.).r;
  float back=flux0+mu*mu*flux2;
  float red=clamp(shift*.89+.165,.22,1.77);
  float flux=inner*outer*local*(.69+1.67*exp(-y*1.46))*exp(-y*.89);
  flux*=density*(.71+.47*(1.-mu))*(1.+.26*back)*clamp(multiple,.98,1.44);
  flux*=pow(red,2.75);
  float k=red*(1.21-.255*y+.27*(eddy.g-.5))+.087*back*min(1.6,colourT);
  // Self-absorption through the foreground filaments. Bound the
  // optical path for a near-tangent trajectory through the finite skin.
  float column=(.13+.87*cool)*(.33+.67*eddy.r)/(.33+.67*sat(mu));
  flux*=exp(-.56*column)*(1.11+.12*sheet);
  float temp=mix(.44,k,.91)+.115*sheet-.096*cool;
  vec3 glow=warm(temp)*flux;
  glow+=vec3(.19,.47,1.)*pow(streak.b,3.)*flux*.21;
  // A split first lights its own annulus. The weaker, delayed pulse
  // arrives by paths from that annulus that cross the gas a second time.
  float age=uSplit*c/M-travel;
  if(age>0.&&age<96.){
    float front=exp(-sq((r-1.55)/.28))*exp(-age*1.04);
    float echo=textureLod(uTransport,vec2(slot,clamp(4.+age*(256./96.),4.5,259.5)/260.),0.).r;
    glow+=vec3(.54,1.18,2.71)*inner*outer*local*(.46+eddy.g)*
        (front*2.7+sqrt(echo)*15.)*min(1.86,pow(red,1.29));
  }
  // A tracer can strike the photosphere long before we see it. Evaluate
  // the local emission event under the retarded clock of this very ray.
  // Each radius advects the original mark through its own Kepler angle.
  // A second ray to the same impact has its own independent lookback.
  for(int i=0;i<6;i++){
    if(i>=uSpots)break;
    vec4 pulse=uHeat[i];
    float dt=(uTime-pulse.z)*c/M-travel;
    if(dt<=0.||dt>39.||face*pulse.w<0.)continue;
    float dy=(r-pulse.x)/(.062+.044*pulse.x);
    if(abs(dy)>12.)continue;
    float rot=longitude-(pulse.y+dt*omega)/tau;
    float dx=(fract(rot+.5)-.5)*tau*(r/(.062+.044*pulse.x));
    float mag=length(vec2(dx,dy));
    float decay=exp(-dt*.153);
    float blank=1.-smoothstep(28.,39.,dt);
    float field=mod(4.*atan(dx,dy+.00001)+1.6*mag-dt*.64,tau);
    float halo=exp(-sq((mag-2.68*sqrt(dt))/(.31+.169*dt)));
    float lace=exp(-sq((mag-.91*sqrt(dt))/(.42+.135*dt)));
    float spark=exp(-mag*mag/(1.+dt*.23));
    float ion=(2.3*spark+halo+.92*lace)*(.55+eddy.r*.56+.128*cos(field))*
      smoothstep(0.,.47,dt)*blank*decay*abs(pulse.w);
    vec3 state=mix(vec3(.014,.641,2.13),vec3(.397,1.93,2.4),.38+.31*sin(field));
    glow=mix(glow,state*1.88+glow*.56,clamp(ion,0.,.96))+
      state*ion*1.54*sqrt(red)+vec3(.69,1.7,2.39)*spark*12.*exp(-dt*1.17);
  }
  if(uGate.y>0.){
    // Compare the actual integrated lookback of THIS image to the gate.
    // No angular distance proxy. Successive windings and each face of
    // the disk light independently. Blue is the leading edge, amber
    // the older signal, with four-second ticks on the fading wake.
    float lag=uGate.x-travel;
    float spread=.25+.019*travel+.37*order;
    float leading=exp(-sq(lag/spread));
    float wake=smoothstep(-.92,.76,lag)*(1.-smoothstep(2.3,11.7,lag));
    float trail=exp(-sq((lag-1.16)/(.69+spread)));
    float bands=pow(max(0.,cos(1.5707963*travel*M/c)),9.)*wake;
    float mass=inner*outer*local*min(1.9,.28+.64*density);
    vec3 photo=vec3(.018,.426,.97)*(1.19*wake+.44*bands);
    photo+=vec3(.031,1.13,1.57)*(leading*3.17+trail*.49);
    photo+=vec3(1.96,.674,.093)*bands*.59;
    float strength=uGate.y*mass;
    glow=glow*mix(vec3(1.),vec3(.23,.51,.86),uGate.y*wake)
        +photo*strength*(.28+.89*eddy.r)*(.4+.59*red)*(.96+.36*sheet-.24*cool);
  }
  glow*=order<.5?.93:order<1.5?.68:.394;
  return vec4(glow,clamp(inner*outer*local*(.21+.39*min(1.,density)+.18*(1.-mu)),0.,.89));
}
float accelerate(float x,float A,float B,float C){return x*(A+x*(3.*B-C*x));}
vec3 vertical(vec3 d,float K,float ae){return vec3(0.,ae*d.y,0.)-(K+2.*ae*d.y*d.y)*d;}
// Derivatives of dragging, coordinate lookback and the local fade
// distance. Only the dragging component is needed at infinity.
vec3 rates(float u,float y,float E,float j){
  float u2=u*u, delta=max(.00012,1.-2.*u+aa*u2);
  float phi=-a*(2.*E*u+a*j*u2)/delta;
  float duration=((sq(1.+aa*u2)-aa*delta*u2*(1.-y*y))*E+2.*a*j*u2*u)/delta;
  return vec3(phi,vec2(duration,1.)/max(.00001,u2));
}
// Cubic Hermite interpolation of a partial step. The derivatives are
// multiplied by the current step length before interpolation.
vec4 segment(vec4 y0,vec4 y1,vec4 v0,vec4 v1,float t){
  vec4 d=y1-y0;
  return mix(y0,y1,t)+t*(1.-t)*mix(v0-d,d-v1,t);
}
void main(){
  vec3 v=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  #ifdef OCTAHEDRON
    vec2 o=vUV*2.-1.;
    vec3 unitOct=vec3(o,1.-abs(o.x)-abs(o.y));
    unitOct.xy-=clamp(-unitOct.z,0.,1.)*(2.*step(0.,o)-1.);
    v=normalize(unitOct);
  #endif
  float size=length(dFdy(v));
  vec3 er=normalize(uEye);
  float r0=max(rh+.068,length(uEye)/M);
  float st=sqrt(max(.0001,1.-er.y*er.y));
  vec3 right=vec3(er.z,0.,-er.x)/st,up=cross(er,right);
  float r2=r0*r0,D=r2-2.*r0+aa,S=r2+aa*er.y*er.y;
  float H=sq(r2+aa)-aa*D*st*st;
  float j=sqrt(H/S)*st*dot(v,right);
  float E=sqrt(S*D/H)-2.*a*r0*j/H;
  float ae=aa*E*E;
  float polar=sqrt(S)*dot(v,up);
  float Q=polar*polar+er.y*er.y*(sq(j/st)-ae);
  float K=Q+j*j;
  float A=ae-K,B=sq(a*E+j)+Q,C=2.*aa*Q;
  float x=1./r0, dx=-sqrt(S*D)*dot(v,er)*x*x;
  vec3 n=er, dn=polar*up+j/st*right;
  float inv=1./max(.44,sqrt(K+ae+.40));
  float pitch=uCoarse>.5?.302:(uDeep>.5?.161:.214);
  float maxH=pitch*inv;
  float turn=0.,elapsed=0.,ell=0.,T=1.,hits=0.;
  vec3 emission=vec3(0.),escape=n;
  vec4 shore=vec4(0.,0.,0.,-1.);
  float minR=r0,heat=0.;
  bool sky=false;
  float exitWeight=1.;
  vec3 rate=rates(x,n.y,E,j);
  int count=uCoarse>.5?52:uDeep>.5?132:91;
  for(int i=0;i<132;i++){
    if(i>=count)break;
    // Resolve the 1/x² tail of coordinate time on inward rays
    // and the dragging term near the horizon on outward rays.
    float h=min(maxH, .42*max(.032,dx<0.?1./rh-x:x)/max(.0001,abs(dx)));
    // Fourth-order Nyström, in Mino time. The two accelerations
    // depend on coordinates alone, so they share the same three stages.
    float h2=h*h, startV=dx;
    float r1=accelerate(x,A,B,C);
    float xm=x+.5*h*dx+.125*h2*r1;
    float r2f=accelerate(xm,A,B,C);
    float r3=accelerate(x+h*dx+.5*h2*r2f,A,B,C);
    float nextX=x+h*dx+h2/6.*(r1+2.*r2f);
    dx+=(h/6.)*(r1+4.*r2f+r3);
    vec3 startN=dn;
    vec3 k1=vertical(n,K,ae);
    vec3 nm=n+.5*h*dn+.125*h2*k1;
    vec3 k2=vertical(nm,K,ae);
    vec3 k3=vertical(n+h*dn+.5*h2*k2,K,ae);
    vec3 nextN=n+h*dn+h2/6.*(k1+2.*k2);
    dn+=(h/6.)*(k1+4.*k2+k3);
    vec3 nextRate=rates(nextX,nextN.y,E,j);
    vec3 path=(h/6.)*(rate+4.*rates(xm,nm.y,E,j)+nextRate);
    float dPhi=path.x,duration=path.y,lengthStep=path.z;
    float u=max(.009,xm);
    minR=min(minR,1./u);
    vec4 P=vec4(n,x),P1=vec4(nextN,nextX);
    vec4 V=h*vec4(startN,startV),V1=h*vec4(dn,dx);
    // The two luminous surfaces have a slightly flared opening, leaving
    // an optically thin equatorial corridor through the launch apparatus.
    float thick=.032+.015*smoothstep(.18,.62,x);
    float nextThick=.032+.015*smoothstep(.18,.62,nextX);
    float f0=n.y, f1=nextN.y;
    bool above=f0>thick&&f1<=nextThick;
    bool below=f0< -thick&&f1>=-nextThick;
    bool inside=abs(f0)<=thick&&abs(f1)>nextThick;
    if((above||below||inside&&exitWeight>.0001)&&hits<3.){
      // Rays from the clear stratum see an exit. For a ray with
      // an illuminated entry already in view, suppress the far side.
      if(!inside)exitWeight=1.;
      float side=above?1.:below?-1.:sign(f1);
      float gap=side*f0-thick,finish=side*f1-nextThick;
      float t=sat(abs(gap)/max(1.e-8,abs(gap)+abs(finish)));
      vec4 trial=segment(P,P1,V,V1,t);
      float residual=side*trial.y-(.032+.015*smoothstep(.18,.62,trial.w));
      t=sat(t+residual/(gap-finish));
      vec4 hit=segment(P,P1,V,V1,t);
      float xHit=hit.w;
      if(xHit>.041&&xHit<.812){
        vec4 mid=segment(P,P1,V,V1,t*.5);
        vec3 partial=(t*h/6.)*(rate+4.*rates(mid.w,mid.y,E,j)+rates(xHit,hit.y,E,j));
        float angle=az(hit.xyz)+(turn+partial.x)/tau;
        float incidence=abs(mix(startN.y,dn.y,t))*xHit;
        float s=ell+partial.z;
        float blur=clamp(log2(max(.08,185.*size*(1.+s*xHit)*(1.+hits*3.))),0.,6.);
        vec4 band=annulus(xHit,angle,min(240.,elapsed+partial.y),s,E,j,Q,incidence,hits,blur,side);
        if(!inside){
          float radius=1./xHit;
          exitWeight=1.-smoothstep(.11,1.27,s)*smoothstep(isco,1.32,radius)*(1.-smoothstep(21.,22.,radius));
        }
        emission+=T*band.rgb*(inside?.39*exitWeight:1.);
        T*=1.-band.a*(inside?.71*exitWeight:1.);
        if(band.a>.03)hits+=1.;
      }
    }
    // Hot wind and higher-order images collect close to the unstable orbit.
    float sheath=exp(-30.*max(0.,abs(n.y)-.029));
    float hot=smoothstep(.058,.29,u)*(1.-smoothstep(.53,.765,u));
    heat+=h*sheath*hot*T;
    if(x>1./25.6&&nextX<=1./25.6){
      float s=clamp((x-1./25.6)/(x-nextX),0.,1.);
      s=sat(s+(segment(P,P1,V,V1,s).w-1./25.6)/(x-nextX));
      vec4 q=segment(P,P1,V,V1,s);
      vec4 c0=segment(P,P1,V,V1,s*.5);
      vec3 edge=(h*s/6.)*(rate+4.*rates(c0.w,c0.y,E,j)+rates(q.w,q.y,E,j));
      shore.xyz=normalize(q.xyz);shore.xz=spin(shore.xz,turn+edge.x);
      shore.w=elapsed+edge.y;
    }
    if(nextX<=0.){
      float t=x/max(1.e-7,x-nextX);
      t=sat(t+segment(P,P1,V,V1,t).w/(x-nextX));
      vec4 mid=segment(P,P1,V,V1,.5*t);
      float last=(t*h/6.)*(rate.x+4.*rates(mid.w,mid.y,E,j).x);
      escape=normalize(segment(P,P1,V,V1,t).xyz);
      escape.xz=spin(escape.xz,turn+last);
      sky=true;break;
    }
    if(nextX>1./rh||T<.01)break;
    turn+=dPhi;elapsed+=duration;ell+=lengthStep;
    n=nextN;x=nextX;rate=nextRate;
  }
  float lod=clamp(log2(max(.01,650.*length(dFdy(escape))))-.59,0.,5.5);
  vec3 bg=sky?firmament(escape,lod):vec3(.000093,.000128,.00023);
  vec3 da=dFdx(shore.xyz),db=dFdy(shore.xyz);
  float lane=log2(max(.01,4096.*sqrt(max(dot(da,da),dot(db,db)))))-.39;
  if(sky&&shore.w>=0.)bg=harbour(shore.xyz,bg,shore.w,lane,T);
  float anisotropy=clamp((E+.11*j)*1.34,.10,1.87);
  vec3 color=emission+T*bg;
  float farDisk=1.-smoothstep(4.,18.,minR);
  color+=warm(.82-.24*j/max(1.,r0))*(.108*heat+.023*farDisk*exp(-abs(v.y)*21.))*(.29+anisotropy*.69);
  color+=vec3(.06,.3,.54)*.027*farDisk*float(sky);
  if(uAge<.5)color=color*vec3(1.1,.931,.71)+emission*vec3(.04,.059,.021);
  if(uAge>1.5)color=mix(color,color.bgr,.72)*vec3(.74,.79,1.31)+color.r*vec3(.14,.015,.19);
  color+=vec3(.048,.15,.31)*uReturn*(.1+min(1.,heat));
  float response=clamp(1.+.35*dot(v,uVelocity)/c,.66,1.41);
  gl_FragColor=vec4(clamp(color*response,vec3(.00001),vec3(52.)),1.);
}
