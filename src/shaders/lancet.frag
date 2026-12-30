precision highp float;
varying vec3 vNormal,vWorld,vCore,vPlate;
varying float vSector;
uniform vec3 uTint,uSun,uHole;
uniform sampler2D uNoise,uStars;
uniform float uTime,uSpan,uCoarse;

float ink(float d,float w){
  float aa=clamp(fwidth(d)*.61,.001,.38);
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
void main(){
  // Each wing uses the same compass construction in local metres. Two
  // pearl settings, orbital rings and a five-petalled central rosette.
  vec2 q=vec2(abs(vPlate.x),39.-vPlate.y);
  vec2 disc=q-vec2(3.62,9.56);
  float rho=length(disc);
  float a=atan(disc.y,disc.x);
  float petals=cos(5.*a+.29);
  float crown=abs(rho-1.43);
  float pearl=length((q-vec2(2.637,5.5))*vec2(1.,.788));
  float scroll=abs(rho-1.02-.187*petals);
  float cusps=abs(length((q-vec2(8.62,1.28))*vec2(1.,.62))-6.61);
  float brass=min(min(crown,abs(rho-.299)),min(abs(pearl-.714),cusps));
  float rays=abs(sin(5.*a+.29)*rho)*.20;
  float line=min(scroll,min(abs(rho-.74),rays+abs(clamp(rho,.34,1.4)-rho)));
  vec2 tile=vec2(.94*q.x+.434*q.y,-.57*q.x+1.13*q.y);
  vec2 frag=abs(fract(tile)-.5);
  float lead=min(.5-max(frag.x,frag.y),line);
  vec2 seed=floor(tile)+vec2(vSector*19.,3.4);
  float silica=textureLod(uNoise,(seed+.5)/512.,0.).b;
  float wave=pow(.5+.5*cos(vSector+uTime*.49),21.);
  vec2 grain=texture2D(uNoise,q*.29+silica*.61).rg;
  float swirls=texture2D(uNoise,q*.71+grain*.18).g;
  vec3 view=normalize(cameraPosition-vWorld);
  vec3 n=normalize(vNormal+vec3(grain-.45,0.)*.083);
  vec3 refl=reflect(-view,n);
  vec3 sun=normalize(uSun-vWorld);
  vec3 hole=normalize(uHole-vWorld);
  float through=pow(max(0.,dot(-view,hole)),6.);
  float glint=pow(max(0.,dot(refl,sun)),21.);

  float inside=1.-smoothstep(.94,1.34,rho);
  vec3 color=mix(vec3(.012,.047,.092),vec3(.113,.017,.052),smoothstep(.14,.76,silica));
  color=mix(color,.21*uTint,inside*(.45+.34*petals));
  color=mix(color,vec3(.79,.311,.049),.54*ink(pearl,.62));
  color*=.35+.64*grain.x+.55*swirls+.37*through;
  if(uCoarse<.5){
    vec2 st=vec2(.5+atan(refl.x,-refl.z)*.15915494,.5+asin(clamp(refl.y,-1.,1.))*.31831);
    vec3 env=textureLod(uStars,st,1.97).rgb;
    color+=env*env*.76;
  }
  color+=vec3(.31,.56,.89)*glint;
  color=mix(color,vec3(.014,.012,.019),ink(lead,.024));
  color=mix(color,vec3(.438,.212,.049)*(.27+grain.x+glint),ink(brass,.044));
  color+=vec3(.81,.392,.119)*ink(brass-.017,.013);
  color+=vec3(1.47,.89,.51)*(.41+1.12*wave)*(1.-smoothstep(.051,.29,rho));
  float alpha=.47+.18*silica+.24*max(ink(brass,.058),ink(lead,.032));
  alpha*=1.-smoothstep(168.,289.,length(cameraPosition-vCore-vWorld));
  gl_FragColor=vec4(color*(2.-uSpan),alpha);
}
