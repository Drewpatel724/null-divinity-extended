varying vec3 normalLocal,incident;
void main(){
  // Model scale is uniform. Recover the incoming ray in the moving
  // reference frame of this little universe, including camera translation.
  vec4 world=modelMatrix*vec4(position,1.);
  incident=(world.xyz-cameraPosition)*mat3(modelMatrix);
  normalLocal=normal;
  gl_Position=projectionMatrix*viewMatrix*world;
}
