precision highp float;
attribute vec3 pigment,part;
uniform mat4 pose[BONES];
uniform float uAge;
varying vec3 vPoint,vPiece,vNormal,vColor;
varying float occlusion;
flat varying vec2 material;

// The brow, shoulders and forearms cast soft shadows on the jacket. Only
// the moving person needs this test. The desk shadows lie on a plane.
float shade(vec3 p,vec3 light,vec3 centre,float radius){
  vec3 d=light-p,c=centre-p;
  float a=clamp(dot(c,d)/max(.0001,dot(d,d)),0.,1.);
  float penumbra=.017+a*.153;
  return (1.-smoothstep(radius-penumbra,radius+penumbra,length(a*d-c)))*smoothstep(0.,.18,a);
}
void main(){
  // Each fold has a three-bit visibility mask. The old and new age can
  // both draw from this palette during one Reality Fracture frame.
  int age=1<<int(uAge+.5);
  if((int(part.z+.5)&age)==0){gl_Position=vec4(2.,2.,2.,1.);return;}
  int joint=int(part.x+.5);
  mat4 m=pose[joint];
  vColor=pigment;
  vPiece=position;
  vPoint=(m*vec4(position,1.)).xyz;
  mat3 r=mat3(m);
  vec3 d=vec3(dot(r[0],r[0]),dot(r[1],r[1]),dot(r[2],r[2]));
  vNormal=r*(normal/max(d,vec3(.0001)));
  material=part.xy;
  occlusion=1.;
  if(joint==JOINT_Body||(joint>=JOINT_UpperR&&joint<=JOINT_Thumb)){
    vec3 key=vec3(.315,.874,-.157);
    float head=shade(vPoint,key,pose[JOINT_Head][3].xyz,.115);
    vec3 hand=(pose[JOINT_Palm]*vec4(0.,.081,0.,1.)).xyz;
    float palm=joint<JOINT_Palm?shade(vPoint,key,hand,.078):0.;
    float fore=joint==JOINT_Body?shade(vPoint,key,(pose[JOINT_LowerL][3].xyz+pose[JOINT_Palm][3].xyz)*.5,.134):0.;
    float torch=joint==JOINT_UpperR||joint==JOINT_LowerR?shade(vPoint,key,(pose[JOINT_Lamp]*vec4(0.,.136,.08,1.)).xyz,.088):0.;
    occlusion=1.-.92*max(max(fore*.91,palm),max(head,torch));
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vPoint,1.);
}
