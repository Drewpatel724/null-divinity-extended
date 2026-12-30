precision highp float;
varying vec3 vLocal,vOrigin,vHue,vStorm;
uniform float uTime,uAge,uThunder;
uniform sampler2D uNoise;
void main(){
 vec3 d=normalize(vLocal-vOrigin);
 float b=dot(vOrigin,d);
 float disc=b*b-dot(vOrigin,vOrigin)+1.;
 if(disc<0.)discard;
 float h=sqrt(disc);
 float start=max(0.,-b-h);
 float len=-b+h-start;
 if(len<=.0)discard;
 // Integrate emissivity and extinction between the ray's two intersections
 // with a shaped volume. The same physical time drives rewind and stasis.
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float stepSize=len/8.;
 vec3 pos=vOrigin+d*(start+jitter*stepSize);
 float transmittance=1.;
 vec3 color=vec3(0.);
 vec3 hue=vHue;
 if(uAge<.5)hue=hue.bgr*vec3(.91,.91,.64);
 if(uAge>1.5)hue=mix(hue,vec3(.31,.069,.46),.66);
 float t=uTime*.0098;
 for(int i=0;i<8;i++){
   float edge=clamp(1.-dot(pos,pos),0.,1.);
   vec2 uv=pos.xy*vec2(.63,.32)+pos.z*vec2(.251,.427)+vec2(t,-.28*t);
   vec2 mass=textureLod(uNoise,uv,.61).rg;
   vec2 fine=textureLod(uNoise,(pos.yz+pos.x*.74)*1.62+mass*.42-vec2(.61,.3)*t,1.).rg;
   float density=max(0.,(mass.r*.46+fine.y*.64+edge*.43-.69))*edge;
   float alpha=1.-exp(-density*stepSize*1.2);
   vec3 light=hue*(.21+fine.x*.63+.61*mass.y);
   light+=vec3(.18,.54,1.)*uThunder*3.77*exp(-dot(pos-vStorm,pos-vStorm)*2.);
   color+=transmittance*light*alpha;
   transmittance*=1.-alpha;
   pos+=d*stepSize;
 }
 gl_FragColor=vec4(color*.66,1.);
}
