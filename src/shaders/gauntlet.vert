attribute vec3 piece;
attribute vec4 paint;
attribute float shade;
uniform mat4 joints[17];
uniform vec3 dimensions[17];
uniform float uNow,uGrip,uShot,handed;
varying vec3 vPoint,vNormal,vPiece,vAxis;
varying vec2 vTex;
varying vec4 vPaint,vBody,vChart;
void main(){
  int joint=int(paint.w+.5);
  mat4 bone=joints[joint];
  float act=handed>0.?uShot:uGrip;
  vec3 local=position;
  // Dorsal shells slide on their rails as the contact pads compress.
  // Pivot transforms and the tracking origin stay fixed.
  if(joint>0&&joint<16&&shade>0.){
    if(paint.x==14.)local.y-=.74*act;
    if(paint.x==3.)local.z+=.51*act;
  }
  vec3 p=(bone*vec4(local,1.)).xyz;
  vAxis=normalize(mat3(modelMatrix)*bone[1].xyz);
  vec3 n=mat3(bone)*normal;
  vBody=vec4(position,paint.w);
  vec3 segment=dimensions[joint];
  vChart=vec4(position/segment.yxy,segment.z+position.y);
  vPiece=piece;
  vPaint=vec4(paint.xyz,shade);
  vTex=uv+vec2(17.13,47.61)*paint.y;
  if(shade<-.5){
    // Both anchors follow the actuated link. The tendon spans the joint
    // on a convex arc, taking up slack when the receiving link curls.
    mat4 other=joints[int(-shade+.5)];
    float t=uv.y;
    vec3 b=(other*vec4(piece,1.)).xyz;
    vec3 z=bone[2].xyz,w=other[2].xyz;
    float curl=1.-dot(normalize(z),normalize(w));
    float tension=sin(39.*uNow+float(joint)+2.*t)*act*.14;
    float bend=(.96+5.4*curl+tension)*4.*t*(1.-t);
    p=mix(p,b,t)+mix(z,w,t)*bend;
    n=mix(n,mat3(other)*normal,t);
    vBody=vec4(mix(position,piece,t),-shade);
    vec3 destination=dimensions[int(-shade+.5)];
    vChart=vec4(piece/destination.yxy,mix(vChart.w,destination.z+piece.y,t));
    vPaint=vec4(22.,paint.y,1.,.83);
    vPiece=vec3(uv,0.);
    vTex=uv*vec2(5.6,18.);
  }
  vNormal=normalize(mat3(modelMatrix)*n);
  vPoint=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPoint,1.);
}
