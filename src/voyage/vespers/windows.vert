varying vec3 vFacets,vPosition,vW,vNormal;
varying vec2 vPanel;
void main(){
  vec3 widths=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
  vPosition=p.xyz;
  vNormal=mat3(modelMatrix)*mat3(instanceMatrix)*(normal/(widths*widths));
  vW=mat3(modelMatrix)*instanceMatrix[1].xyz;
  vFacets=instanceColor;
  vPanel=uv*vec2(widths.x,widths.y);
  gl_Position=projectionMatrix*viewMatrix*p;
}
