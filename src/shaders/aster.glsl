float segment(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(d,p-a)/dot(d,d),0.,1.));
}
// The same trace which was visible on the two monitors aboard Aster.
vec3 monitor(){
  vec2 p=vUv*vec2(1.2,.33)-vec2(.6,.005);
  p.x=-abs(p.x);
  vec2 a=vec2(-.58,.096),b=vec2(-.37,.096),c=vec2(-.31,.047),
       d=vec2(-.24,.312),e=vec2(-.145,-.006),f=vec2(-.078,.096);
  float dist=min(segment(p,a,b),min(segment(p,b,c),min(segment(p,c,d),min(segment(p,d,e),
    min(segment(p,e,f),segment(p,f,vec2(0.,.096)))))));
  // Only one trace moves on Aster during the anomaly. The other holds.
  float time=uTime;
#ifdef ASTER
  if(uAsterClock>=0.&&vUv.x>.5)time=uAsterClock;
#endif
  float sweep=fract(.918*time);
  vec2 g=abs(fract(vUv*vec2(14.,5.))-.5);
  float grid=smoothstep(.425,.5,max(g.x,g.y));
  float aa=max(.001,fwidth(dist));
  float beat=1.-smoothstep(.006,.011+.79*aa,dist);
  float light=2.61*exp(-10.*fract(sweep-vUv.x))+.75;
  return vec3(.006,.058,.077)*(1.+grid*1.58)+vec3(1.76,.932,.19)*beat*light;
}
