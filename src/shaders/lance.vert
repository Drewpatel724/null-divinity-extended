attribute vec4 origin,endPoint,outbound;
varying vec4 vBeam;
varying vec4 vColor;
varying vec2 vPhase;
void main(){
  float t=position.x,side=position.y,k=position.z;
  vec3 a=origin.xyz,b=endPoint.xyz,n=outbound.xyz;
  float channel=endPoint.w;
  float extent=max(.0001,distance(a,b));
  float turn=origin.w,amp=outbound.w;
  bool feeder=channel>1.5;
  bool hot=abs(channel-1.)<.1||abs(channel-3.)<.1;
  float v=feeder?t:t*(.042+t*.958);
  float s=extent*v;
  vec3 p=mix(a,b,v);
  if(feeder){
    // A cubic contact at the far end flows continuously into the main ray.
    vec3 d=(b-a)/extent;
    p+=extent*(d-n)*(t*t*(1.-t))*.83;
    vec3 curve=d+(d-n)*(t*(2.-3.*t))*.83;
    n=dot(curve,curve)>1.e-7?normalize(curve):d;
  }
  vec3 u=abs(n.y)>.96?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec3 right=normalize(cross(u,n));
  vec3 up=cross(n,right);
  float bias=turn*8.27+1.256637*(k-2.);
  float twist=feeder?v*4.8:log(1.+s)*5.7;
  float angle=bias+twist+.55*sin(bias+twist*1.733)+.17*sin(t*24.+k*1.32);
  float shell=feeder?.018+.024*t:.029+.055*sqrt(s+.21);
  float bell=sin(3.1415926*v);
  // The induction sheath follows a pressure peak along the ionized axis.
  // Close both ends exactly on the simulation ray, even at long range.
  float front=1.-smoothstep(.012,.19,abs(turn*2.6-v));
  float radius=shell*(.6+turn*.8+front*.37)*(feeder?bell:pow(max(.0,bell),.335));
  if(t==0.||t==1.)radius=0.;
  float noise=.7+.39*sin(k*5.35+9.*t+turn*10.);
  if(k>=1.5)p+=(right*cos(angle)+up*sin(angle))*radius*noise;
  vec3 tangent=cross(cameraPosition-p,n);
  tangent=dot(tangent,tangent)<1.e-6?right:normalize(tangent);
  float w=(hot?1.17:1.)*(feeder?.010+.008*v:.025+min(.091,.0026*s));
  // Maintain a subpixel luminous thread when projected from a large distance.
  float unit=.00081*distance(p,cameraPosition);
  float size=max(unit,w*(1.+front*.48));
  float weight=1.;
  float brightness=.69;
  if(k<.5){
    size*=5.1;brightness=.33;
  }else if(k<1.5){
    size*=1.;brightness=1.51;
  }else{
    size=max(.62*unit,.23*w);
    brightness=.73;weight*=.34+.66*noise;
  }
  if(channel>3.5)brightness*=k<1.5?.34:1.5;
  float core=hot?1.:.86;
  vec3 tint=hot?vec3(1.,.324,.062):vec3(.028,.646,1.);
  // The near clip plane intersects an eye-origin shot. Fade the ribbon
  // there and let the visible coil connector carry the launch instead.
  float clear=smoothstep(.09,.39,distance(cameraPosition,a));
  vColor=vec4(tint,brightness*weight*amp*core*clear);
  vBeam=vec4(v,side,k,turn);
  vPhase=vec2(twist+angle*.31,feeder?1.:0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p+tangent*side*size,1.);
}
