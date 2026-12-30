attribute vec4 seed;
attribute vec4 shape;
uniform vec3 uEye;
uniform float uTime,uTrack,uSlip,uLaunch,uFrequency;
varying vec4 band;
varying vec3 tint;
varying float strength;
const float PI=3.14159265;
vec3 polar(float r,float t,float y){return vec3(r*sin(t),y,r*cos(t));}
vec3 centre(float t){
  float phase=seed.x,kind=shape.w;
  float r=seed.y;
  float k=phase*34.1,tide=uTime*.18+phase;
  if(kind<1.5){
    float a=phase+(t-.5)*seed.z+uTime*.42578/(pow(r/256.,1.5)+.867);
    float wave=sin(6.2*t+k+tide);
    r+=(14.*wave+6.*sin(t*4.1-k))*shape.z;
    float h=seed.w+shape.x*sin(t*PI)*(.63+.24*wave+.17*sin(11.8*t+k-tide));
    return polar(r,a,h);
  }
  // Two families of reconnection arches move with the footpoints of
  // the disk. Their legs are sheared at different angular velocities.
  float foot=cos(PI*t);
  float a=uLaunch+phase+uSlip*(.016-.004*foot)+shape.z*foot;
  float curl=t*PI*2.+k+uSlip*.52;
  float peak=sin(PI*t);
  r+=seed.z*foot+peak*(22.*sin(curl)+9.*sin(curl*2.7));
  float h=seed.w+shape.x*peak*(.81+.13*sin(curl)+.066*cos(2.9*curl));
  a+=peak*(.036*sin(curl*1.3)+.028*cos(3.*t+tide));
  return polar(r,a,h);
}
void main(){
  float t=position.x,s=position.y;
  float kind=shape.w;
  vec3 p=centre(t),v=uEye-p;
  float d=length(v);
  float h=1./float(RIBBON_STEPS);
  vec3 a=centre(t-h),b=centre(t+h);
  vec3 stepAlong=(b-a)*.5;
  vec3 axis=cross(stepAlong,v/max(.01,d));
  float range=max(.001,length(axis));
  vec3 side=axis/range;
  float open=smoothstep(0.,.14,t)*(1.-smoothstep(.82,1.,t));
  float width=shape.y*(.82+.24*sin(t*12.8+seed.x*32.7))*(.41+.59*open);
  // A grazing view can squeeze the projected bend below the plume width.
  // Limit that width by the local curvature before the edges fold over.
  float curvature=abs(dot(a+b-2.*p,side))/(range*range);
  float limit=1.45*width*curvature;
  width*=inversesqrt(1.+limit*limit);
  p+=side*s*width;
  vec3 hot=mix(vec3(1.8,.271,.051),vec3(1.16,.74,.31),.54+.36*sin(seed.x*44.));
  float approaching=dot(v/max(.01,d),normalize(vec3(p.z,0.,-p.x)));
  hot=mix(hot,vec3(.57,.84,1.42),smoothstep(.44,1.,approaching));
  float blue=smoothstep(.91,1.55,uFrequency);
  strength=smoothstep(12.,53.,d)*(1.-smoothstep(347.,783.,d))*open;
  strength*=smoothstep(.057,.37,range/max(.001,length(stepAlong)));
  if(kind<.5){
    tint=hot;
    strength*=.58;
  }else if(kind<1.5){
    tint=mix(vec3(.025,.27,.93),vec3(.26,1.22,2.43),blue);
    strength*=uTrack*(.5+.67*blue);
  }else{
    tint=kind>2.5?mix(vec3(.158,.42,.98),vec3(.52,1.54,2.44),blue):hot;
    strength*=uTrack*(.68+.21*cos(473.*seed.x));
  }
  band=vec4(t,s,seed.x*7.,kind);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
