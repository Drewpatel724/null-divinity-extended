attribute vec4 kind;
uniform float uTime,phase,entry,awake,gaze,particleScale;
uniform vec3 uEye,swimmer,drift;
uniform vec4 signalFront,reply,feed;
varying vec3 vColor;
varying vec3 vShape;
varying vec2 vFace;
const float tau=6.28318530718;
float fall(float a,float b,float x){return 1.-smoothstep(a,b,x);}
float front(vec3 p,vec4 s){
  return exp2(-abs(length(p-s.xyz)-s.w)*.018);
}
void main(){
  float group=kind.x;
  float index=kind.y;
  float size=kind.z;
  float seed=kind.w;
  float t=uTime;
  float a=index*167.81;
  float time=t*(.37+seed*.27)+a;
  vec3 p=position;
  float fade=1.;
  float power=.21;
  vec3 tint=mix(vec3(.056,.62,1.),vec3(.505,.41,1.68),seed);
  vec3 flow=vec3(sin(time*1.18),cos(time*.83),sin(time*.71));
  vec3 orbit=vec3(cos(time*1.18),-sin(time*.83),cos(time*.71));
  if(group<1.5){
    if(group>.5){
      // A second, finer cloud tiles only the immediate neighbourhood.
      // Its coordinates are inertial until the far edge has faded away.
      p=swimmer+mod(p-swimmer+vec3(227.),vec3(454.))-vec3(227.);
      fade=fall(149.,209.,length(p-swimmer));
      size*=.57;
    }
    float flight=dot(p-swimmer,drift)/max(1.,dot(drift,drift));
    vec3 wake=swimmer+drift*clamp(flight,-2.3,.0);
    vec3 delta=p-wake;
    float d=length(delta);
    float flash=fall(234.,67.+235.,d);
    float live=fall(61.,208.,d);
    p+=flow*(8.+seed*14.)+orbit*6.*live;
    p+=delta*(live*19./max(1.,d));
    float calling=0.;
    float answering=0.;
    if(phase>1.5&&phase<3.5){
      calling=front(p,signalFront);
      answering=front(p,reply);
      p+=orbit*(calling+answering)*13.;
    }
    float cluster=feed.w*fall(11.,183.,distance(p,feed.xyz));
    p=mix(p,feed.xyz+flow*(4.+seed*12.),cluster*.91);
    float beat=.68+.32*sin(time*4.71+flow.x*1.8);
    float glow=live*(.71+.97*beat)+calling+answering+cluster;
    tint=mix(tint,vec3(1.8,.932,.27),max(answering,awake*.59));
    tint=mix(tint,vec3(.37,1.63,1.38),live*.77);
    tint=mix(tint,vec3(.83,.92,1.14),cluster);
    power=.039+.21*awake+.16*flash*beat+glow;
    size*=1.01+glow*.48;
    orbit+=.25*flow;
    fade*=entry*fall(1338.,1481.,length(p))*smoothstep(-656.,-578.,p.y);
    if(phase>6.5)fade*=fall(856.,1147.,-swimmer.z);
  }else if(group<2.5){
    p.z=1410.+mod(p.z+t*(1.7+seed*6.4),1050.);
    p+=flow*(1.+8.*seed);
    tint=mix(vec3(.276,.527,.831),vec3(1.,.646,.319),index);
    size*=1.41;
    power=.58+.36*sin(time*2.7);
    fade*=smoothstep(1410.,1520.,p.z)*fall(2190.,2460.,p.z);
  }else if(group<3.5){
    // The returning pulse has a living source, a shoal of diatoms
    // arranged in the pressure lobes of the buried resonator.
    float t0=a+time*.31;
    float r=27.+126.*pow(seed,1.72)+17.*sin(time*.91);
    float activate=phase<1.5?0.:smoothstep(-526.,-9.,reply.w);
    float height=sin(t0*3.1+seed*8.)*r*.47;
    vec3 off=vec3(r*cos(t0),height,r*sin(t0));
    off.yz=mat2(.65,.76,-.76,.65)*off.yz;
    p=reply.xyz+off+(flow*8.)+orbit*activate*21.;
    tint=mix(vec3(.073,.691,.99),vec3(1.65,.881,.239),activate);
    size*=1.84;
    power=.13+activate*1.61;
    fade*=entry;
  }else{
    float t0=fract(position.x+uTime*(.039+.064*seed));
    float u=clamp((t0-.058)/.942,.0,1.);
    vec3 center=vec3(108.*sin(tau*u),83.*cos(tau*.5*u)+47.*sin(1.5*tau*u),-943.-1300.*t0);
    float narrow=sin(tau*t0);
    float r=158.-27.*sin(tau*.5*t0)*sin(tau*.5*t0)-49.*pow(abs(narrow),6.);
    float theta=position.z+.61*t+.89*sin(7.*t0);
    p=center+vec3(cos(theta),sin(theta),0.)*r*position.y;
    orbit=normalize(vec3(.61*cos(tau*u),-.39*sin(tau*.5*u),-1.));
    tint=mix(vec3(.18,.79,1.42),vec3(1.,.45,1.43),t0);
    power=.74+1.43*seed;
    size*=.86;
    fade*=gaze*smoothstep(.011,.142,t0)*fall(.92,1.,t0);
  }
  vec4 eye=modelViewMatrix*vec4(p,1.);
  vec3 vel=mat3(modelViewMatrix)*orbit;
  float d=max(.001,-eye.z);
  float apparent=size*particleScale/d;
  vFace=normalize(vel.xy+eye.xy*(vel.z/d)+vec2(.0001));
  vShape=vec3(index,time,group);
  float closeness=smoothstep(1.9,11.,d);
  vColor=tint*power*fade*closeness*min(1.,apparent*apparent);
  gl_PointSize=clamp(apparent,1.,62.);
  gl_Position=projectionMatrix*eye;
}
