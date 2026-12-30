attribute vec4 aFoot,aWidth,aHeight,aService;
uniform float uAge,uSaved;
varying vec4 vAddress,vChart,vAge;
varying vec2 vCounts;
varying vec3 vWorld,vRight,vRise,vOut;

void main(){
  vRight=aWidth.xyz;
  vRise=aHeight.xyz;
  vOut=normalize(cross(vRight,vRise));
  float width=aWidth.w*mix(1.,aService.y,position.y);
  vChart=vec4(position.x*width,position.y*aHeight.w,.5*width,aHeight.w);
  float rail=step(3.5,aService.w);
  float width0=.5*aWidth.w*(1.+aService.y);
  bool terminal=aFoot.w>.5;
  float doublet=1.+rail;
  vCounts=max(vec2(doublet,1.),floor(.5+vec2(width0/((terminal?1.84:1.31)*doublet),
    aHeight.w/(terminal?1.17:.92)))*vec2(doublet,1.));
  float restored=mod(aService.w,4.)-1.;
  float power=step(0.,restored)*smoothstep(restored,restored+.65,uSaved);
  vAge.xyz=mix(vec3(1.-step(.5,uAge),1.-abs(1.-uAge),step(1.5,uAge)),vec3(1.,0.,0.),power);
  vAge.w=power;
  vAddress=vec4(aFoot.w,aService.z,aService.x,rail);
  vWorld=aFoot.xyz+vRight*vChart.x+vRise*vChart.y+vOut*.002;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
