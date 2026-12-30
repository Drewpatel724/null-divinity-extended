attribute vec3 part;
attribute vec4 bay;
uniform float uTime,uAge;
varying vec3 vWorld,vLocal;
varying vec2 vUv,vId;
void main(){
  float cycle=fract(uTime*.047+bay.w);
  float travel=smoothstep(.07,.42,cycle)*(1.-smoothstep(.55,.92,cycle));
  float cabin=mix(bay.z+.14,10.72,travel);
  vec3 p=position;
  float k=abs(part.z);
  if(k>.5){
    // The departing families are visible in the Past. A few keep watch
    // in the Present. Looking into the Future reveals an empty room.
    if(uAge>1.5||(uAge>.5&&k>3.5)){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    float phase=bay.w*29.+5.*k;
    float lean=smoothstep(.14,.96,uv.y);
    p.x+=lean*.057*sin(.91*uTime+phase);
    p.z+=lean*.044*cos(.76*uTime+phase);
    float gesture=pow(.5+.5*cos(uTime*.59+phase),3.);
    if(part.z<0.)p.z+=smoothstep(.61,.8,uv.y)*gesture*.094*sin(3.24*uTime+phase);
  }
  vLocal=p;
  if(part.y>.5&&part.y<1.5)p.y+=bay.z;
  if(part.y>1.5&&part.y<2.5)p.y+=cabin;
  if(part.y>2.5)p.y=mix(cabin+3.43,16.35,p.y);
  p.x=bay.x+sign(bay.x)*p.x;
  p.z+=bay.y;
  vec4 w=modelMatrix*vec4(p,1.);
  vWorld=w.xyz;vUv=uv;vId=vec2(part.x,bay.w);
  gl_Position=projectionMatrix*viewMatrix*w;
}
