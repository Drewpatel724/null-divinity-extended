precision highp float;
uniform mat3 uLook;
uniform vec3 uEye;
uniform float uTime,uAge,uCoarse,uDeep;
uniform vec4 uImpulse,uCold;
uniform vec2 uEmberSize;
attribute vec4 orbit,kind;
varying vec3 vLight;
varying vec2 vUV;
varying float vSpark;
const float M=300.;
const float c=395.;
const float a=.998;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
void main(){
  float r=orbit.x, inv=1./(r*sqrt(r)+a);
  float clock=uTime*c/M;
  float phase=clock*inv;
  float phi=orbit.y+phase;
  float epicycle=sqrt(max(.005,1.-4.*a/(r*sqrt(r))+3.*a*a/(r*r)));
  float wave=sin(orbit.w*12.57+epicycle*phase);
  vec3 unit=vec3(sin(phi),orbit.z*(1.+.48*wave)+.013*wave,cos(phi));
  vec3 p=r*M*unit;
  vec3 delta=p-uEye;
  float distanceToEye=length(delta);
  vec3 travel=vec3(unit.z,.014*cos(phase*epicycle),-unit.x);
  // Keep the distant iron rain behind the primary light image. A sprite
  // on the far side of the hole must not bleed through the shadow.
  float dist=distanceToEye;
  float alpha=smoothstep(7.,63.,dist)*(1.-smoothstep(411.,min(2400.,.91*r*M+510.),dist));
  vec3 dir=delta/max(.001,dist);
  float impact=length(uEye+dir*clamp(-dot(uEye,dir),0.,dist));
  alpha*=smoothstep(331.,428.,impact);
  vec4 here=viewMatrix*vec4(p,1.);
  if(alpha<.001||here.z>0.){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float sonic=uImpulse.w;
  float d=length(p-uImpulse.xyz);
  float flash=sonic>=0.?exp(-sq((d-c*sonic)*.017))*(1.-smoothstep(.03,2.39,sonic)):0.;
  float ext=1.-smoothstep(35.,236.,d);
  float alarm=ext*uCold.y;
  vec3 dir2=(viewMatrix*vec4(travel,0.)).xyz;
  vec2 line=normalize(dir2.xy+dir2.z*here.xy/max(-here.z,.01)+vec2(.0001,.0003));
  float ab=abs(dot(dir,normalize(travel)));
  float pixel=2.*(-here.z)*uEmberSize.y/projectionMatrix[1][1];
  float wax=kind.w*(1.+.72*flash+.31*alarm);
  float radius=max(wax,pixel*1.51);
  float lever=abs(uCold.x)*(.0045+.006*kind.x)*c*r*inv*(1.-ab*.88);
  float len=radius+lever;
  vec2 uv=position.xy;
  here.xy+=line*(uv.x*len)+vec2(-line.y,line.x)*(uv.y*radius);
  gl_Position=projectionMatrix*here;
  float lightness=.31+1.31*kind.x;
  float spark=pow(max(0.,cos(kind.y*37.+phase*21.68)),18.);
  float inner=1.-smoothstep(1.5,6.,r);
  float rare=smoothstep(.899,.986,kind.z);
  vec3 gold=vec3(1.97,.67,.175),ion=vec3(.176,.73,1.97);
  vec3 base=mix(gold,vec3(1.45,1.31,1.16),kind.y*.92);
  base=mix(base,ion,rare);
  if(uAge>1.5)base=mix(base,base.bgr*vec3(.81,.69,1.23),.72);
  if(uAge<.5)base=mix(base,ion,.33);
  base=mix(base,vec3(3.,1.55,.318),alarm);
  base+=flash*vec3(.59,1.89,3.12);
  float cover=min(1.,wax/radius);
  float clarity=(.73+.68*inner)*(.89+1.270*spark+rare*.76);
  vLight=base*alpha*cover*cover*lightness*clarity*(uCoarse>.5?1.58:.91);
  vUV=uv;
  vSpark=spark*kind.w;
}
