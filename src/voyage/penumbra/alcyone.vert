attribute vec2 section;
uniform vec4 uSeal,uCall;
// PARTS
varying vec2 vUv,vSection;
varying vec3 vNormal,vWorld,vPart;

void main(){
  vUv=uv;
  vSection=section;
  vPart=position;
  vec3 p=position,n=normal;
  if(section.x==M_Hand){
    float flex=smoothstep(1.91,5.29,p.y);
    float close=.143*(1.-uCall.w)+.051*(uCall.z-uCall.y);
    p.x*=1.-close*flex;
    p.z-=.27*flex*(1.-uCall.w);
    n=normalize(n+vec3(n.x*close*flex,0.,0.));
  }
  if(section.x==M_Pupil){
    p.xy*=mix(.001,32.31,mix(smoothstep(.012,.998,uSeal.x),1.,uv.y))/length(p.xy);
  }
#ifdef USE_INSTANCING
  // A pivot on the annular bearing. Only the borrowed seconds drive
  // this escapement. The surrounding receiver can be frozen throughout.
  float a=stopAngle*smoothstep(.012,.998,uSeal.x);
  mat2 bearing=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 pin=vec2(pivot,0.);
  p.xy=bearing*(p.xy-pin)+pin;
  n.xy=bearing*n.xy;
  p=mat3(instanceMatrix)*p;
  n=mat3(instanceMatrix)*n;
#endif
#ifdef FLAME
  float burn=smoothstep(0.,.063,uSeal.w)*(1.-smoothstep(.49,.586,uSeal.w));
  p.z=-17.+(p.z+17.)*burn;
#endif
  vWorld=(modelMatrix*vec4(p,1.)).xyz;
  vNormal=mat3(modelMatrix)*n;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
