varying vec3 vColor;
varying vec3 vShape;
varying vec2 vFace;
void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  uv.y=-uv.y;
  vec2 q=vec2(dot(uv,vFace),dot(uv,vec2(-vFace.y,vFace.x)));
  float t=vShape.y;
  float r=dot(q,q);
  float glow=exp2(-6.8*r)*.39;
  float wing=.0;
  if(vShape.z<1.5||vShape.z==3.){
    vec2 body=q-vec2(.087,.0);
    body.y*=1.72;
    float a=atan(body.y,body.x);
    float core=exp2(-dot(body,body)*27.);
    float fold=.39+.071*cos(a*6.+2.41*t)+.07*sin(4.*t);
    float lace=exp2(-abs(length(body)-fold)*26.);
    float tail=exp2(-abs(q.y-.043*sin(q.x*9.+t*3.1))*28.)*fade(.17,.89,r)*step(q.x,.0);
    wing=1.8*core+(.46+.29*cos(a*5.-t*3.))*lace+.52*tail;
  }else if(vShape.z<2.5){
    float cut=max(abs(q.x)*.71,abs(q.y-.27*q.x)*1.43);
    wing=fade(.12,.291,cut);
  }else{
    float streak=dot(q*vec2(.38,2.31),q*vec2(.38,2.31));
    wing=exp2(-streak*24.);
  }
  gl_FragColor=vec4(vColor*(glow+wing),1.);
}
