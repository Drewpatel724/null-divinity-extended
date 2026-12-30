precision highp float;
attribute vec3 finish;
attribute float piece;
uniform vec3 rotationClock;
uniform float uScaleTime;
uniform vec2 uPin[5];
uniform vec4 uManifest;
varying vec3 w,n,local,alloy;
varying float id;
void main(){
  vec3 p=position;
  vec3 norm=normal;
  float a=0.;
  vec2 pivot=vec2(0.);
  const float tau=6.28318531;
  int k=int(piece+.5);
  if(k>0&&k<4){
    a=-rotationClock[k-1]*uScaleTime;

  }
  if(k>=4){
    pivot=uPin[k-4];
    float driving=-rotationClock.y*uScaleTime;
    a=k==4?driving:k<7?-driving*2.+tau/32.:driving*2.;
  }
  if(k>0){
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    p.xy=pivot+rot*(p.xy-pivot);
    norm.xy=rot*norm.xy;
  }
  w=(modelMatrix*vec4(p,1.)).xyz;
  n=normalize(mat3(modelMatrix)*norm);
  alloy=finish;
  id=piece;
  local=p;
  gl_Position=(k==3&&uManifest.z<.5)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);
}
