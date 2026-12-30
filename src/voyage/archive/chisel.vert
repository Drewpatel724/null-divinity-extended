attribute vec4 coat,uv4;
uniform vec4 uAtlasSeed,uState,uStyle;
uniform float uTime,uAge;
varying vec3 wall,N;
varying vec4 paint,mark;
varying float chamber;
void main(){
  paint=coat;mark=uv4;
  vec3 p=position,n=normal;
  chamber=0.;
  if(coat.w>10.5){
    chamber=mod(coat.w,10.);
    float sweep=smoothstep(chamber-1.,chamber,uState.y*5.);
    if(coat.w>20.5)p.x+=(coat.w>30.5?1.:-1.)*sweep*15.9;
  }
#ifdef USE_INSTANCING
  p=(instanceMatrix*vec4(p,1.)).xyz;
  n=normalize(mat3(instanceMatrix)*n);
  #ifdef CITY
    // Each column hangs from one address in the local helical stack.
    float arc=instanceMatrix[3].y;
    float seed=instanceMatrix[3].x;
    float phi=instanceMatrix[3].z;
    float sense=sign(arc);
    chamber=mod(floor(seed*1003.),5.)+1.;
    float shift=sin(phi*1.37+uAtlasSeed.w)*.4+.12;
    float family=uStyle.x,tier=uStyle.y;
    float fluted=step(.5,mod(family,2.));
    float stretch=1.+fluted*.2;
    float height=(1.+.18*cos(seed*23.+uAtlasSeed.y))*uAtlasSeed.z;
    float age=uAge==2.?1.:uAge==0.?-1.:0.;
    // The upper and lower cities exchange their impossible horizons.
    vec3 at=p-instanceMatrix[3].xyz;
    at.y*=height*stretch;
    at.xz/=stretch;
    n.y/=height*stretch;
    n.xz*=stretch;
    mat2 tilt=mat2(cos(shift),sin(shift),-sin(shift),cos(shift));
    at.xz=tilt*at.xz;
    n.xz=tilt*n.xz;
    float theta=phi*(.22+.13*uStyle.z)+uAtlasSeed.y*.53+age*.17;
    if(family==1.)theta+=step(.5,seed)*1.57;
    if(family==3.)theta+=sin(phi*.29+uStyle.y)*.64;
    if(family==4.)theta=floor(phi)*6.283185/tier+uAtlasSeed.y;
    float x=(seed-.5)*1470.;
    float y=arc+51.*sin(phi*.74+uAtlasSeed.w)+sense*89.*age*seed;
    float z=phi*71.-310.;
    // Paired hyperbolic streets on one level, radial stacks on another.
    if(family==2.)y+=sense*(abs(x)*.37-61.);
    if(family==4.)x*=.44;
    float u=cos(theta),v=sin(theta);
    mat2 fold=mat2(u,v,-v,u);
    p=at+vec3(x,y,z);
    p.xy=fold*p.xy;n.xy=fold*n.xy;
  #endif
  #ifdef ASH
    float t=instanceMatrix[3].x*.018+uAtlasSeed.w;
    float k=sin(t+uTime*.068);
    float h=t+uTime*(.009+.003*k);
    mat2 rot=mat2(cos(h),sin(h),-sin(h),cos(h));
    p.xy=rot*p.xy;n.xy=rot*n.xy;
    p.z+=6.*k;
    paint.y=fract(73.39*t);
  #endif
#endif
  wall=(modelMatrix*vec4(p,1.)).xyz;
  N=normalize((normalMatrix*n)*mat3(viewMatrix));
  gl_Position=projectionMatrix*viewMatrix*vec4(wall,1.);
}
