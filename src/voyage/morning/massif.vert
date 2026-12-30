attribute float horizon;
varying vec3 vP,vN;
varying float vH;
void main(){
 vP=position;vH=horizon;
 vN=normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}
