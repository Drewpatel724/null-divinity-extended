vec3 chroma(vec3 c){
 return vec3(.25*c.r+.5*c.g+.25*c.b,.5*(c.r-c.b),.5*c.g-.25*(c.r+c.b));
}
vec3 rgb(vec3 x){return x.x+vec3(x.y-x.z,x.z,-x.y-x.z);}
void main(){
 vec3 now=clean(texture2D(source,vUV).rgb);
 float z=texture2D(depth,vUV).r;
 vec3 transmission;
 vec3 bounced=nearField(now,z,transmission);
 now=now*transmission+bounced;
 float range=packDepth(z);
 if(reuse<=.0){
   gl_FragColor=vec4(now,range);
   return;
 }
 vec4 track=mapPoint(z);
 vec2 old=track.xy;
 vec2 boundary=min(old,1.-old);
 if(track.w<.001||min(boundary.x,boundary.y)<.0001){
   gl_FragColor=vec4(now,range);
   return;
 }
 vec4 prior=texture2D(previous,old);
 // A logarithmic distance channel gives fine rejection in front of the
 // hand and a stable threshold on ships thousands of metres away.
 float dz=abs(prior.a-packDepth(min(1.,track.z)));
 float keep=1.-smoothstep(.0027,.011,dz);
 vec3 a=chroma(now);
 vec3 lo=a,hi=a,sum=a,sq=a*a;
 for(int i=0;i<4;i++){
   vec2 s=i<2?vec2(i==0?-1.:1.,0.):vec2(0.,i==2?-1.:1.);
   // Clamp history inside the locally illuminated neighbourhood. Apply
   // the same transfer to the taps to keep steady shadows from eroding.
   vec3 tap=chroma(clean(texture2D(source,vUV+s*pixel).rgb)*transmission+bounced);
   lo=min(lo,tap);hi=max(hi,tap);sum+=tap;sq+=tap*tap;
 }
 vec3 mean=sum*.2;
 vec3 pad=max(vec3(.0015),sqrt(max(vec3(0.),sq*.2-mean*mean))*1.47);
 lo=max(lo-.005,mean-pad);hi=min(hi+.005,mean+pad);
 vec3 hist=chroma(prior.rgb);
 float change=abs(a.x-hist.x)/(.063+max(hist.x,a.x));
 float speed=length((old-vUV-travel)/pixel);
 vec3 past=rgb(clamp(hist,lo,hi));
 float weight=reuse*keep*(1.-.59*smoothstep(.19,.85,change))*(1.-.34*smoothstep(2.,27.,speed));
 float cap=1.+max(0.,a.x);
 vec3 c=mix(now,past,weight*cap/(cap+abs(hist.x-a.x)));
 vec3 detail=now-rgb(mean);
 gl_FragColor=vec4(clean(c+clamp(detail,-.04,.069)*.113),range);
}
