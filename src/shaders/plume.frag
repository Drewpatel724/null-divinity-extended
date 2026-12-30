varying vec3 vTint;
varying vec4 vTrail;
void main(){
 float t=vTrail.x,f=abs(vTrail.y);
 float fade=(1.-smoothstep(.22,1.,t))*smoothstep(0.,.082,t);
 float band=1.-smoothstep(.04,.92,f);
 if(vTrail.w>3.5){
   fade=(1.-t)*(1.-t);
   band=exp(-7.*f*f)+1.69*exp(-440.*f*f);
 }
 vec3 c=vTint+.24*band*mix(vTint,vec3(1.),.59);
 gl_FragColor=vec4(c*.62*vTrail.z*fade*band,1.);
}
