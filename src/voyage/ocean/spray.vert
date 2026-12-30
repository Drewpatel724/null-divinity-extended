attribute vec4 grain;
varying float size,sun,fog;
varying vec2 st;
uniform vec3 uJets[2];
uniform float uFall,uRise,uFallSpeed;
#ifdef SPRAY
  uniform sampler2D uHeight,uSpray;
  // 4,096 integrated trajectories. Sample a fresh path after the previous
  // drop has already faded. No cross-trajectory filtering at row ends.
  vec3 path(float id,float age){
    vec2 cell=vec2(mod(id,32.)*32.+31.*clamp(age,0.,1.),floor(id/32.));
    vec3 q=textureLod(uSpray,(cell+.5)/vec2(1024.,128.),0.).rgb;
    return (q-vec3(.5,.59,.13))*vec3(156.,202.,119.);
  }
#endif
void main(){
  float x=grain.x,seed=grain.y;
  float a=fract(seed*7.338+uTime*.248);
  vec3 p;
  size=grain.w;
  #ifdef SPRAY
    float f=abs(x/620.);
    float s=x<0.?-1.:1.;
    float r=fract(seed*401.473);
    vec3 jet=x<0.?uJets[0]:uJets[1];
    float history=mod(float(gl_InstanceID)+floor(seed*7.338+uTime*.248)*431.,4096.);
    vec3 delta=path(history,a);
    float z=-2246.+53.*sin(x*.0063+1.4)+77.*r+46.*a;
    vec2 grid=(vec2(x,z+2360.)/23.+vec2(32.5,18.5))/vec2(65.,37.);
    vec3 river=textureLod(uHeight,grid,0.).rgb;
    delta.xz+=river.gb*(a*.79);
    delta.y-=.259*river.r;
    float lip=1.-smoothstep(.76,1.,f);
    float y=uBasin.y+sqrt(max(0.,INNER*INNER-x*x-sq(z-uBasin.z)))+28.;
    float fall=(126.+uFall*(1.-.39*f))*lip;
    p=vec3(x+grain.z*28.*a,y-fall-a*62.+grain.z*66.,z)+delta;
    p=mix(p,jet+vec3((r-.5)*181.,grain.z*91.,62.*(a-.5))+.51*delta,uSplit*.96);
    p.y+=uRise*506.;
    size*=smoothstep(.02,.12,a)*(1.-smoothstep(.81,1.,a))*lip;
    size*=1.-.48*uSplit;
  #else
    vec3 cell=vec3(218.,137.,267.);
    vec3 orig=vec3(grain.x,grain.y,grain.z);
    vec3 drift=vec3(sin(seed*61.+.13*uTime)*7.,.88*uTime,cos(seed*31.+.24*uTime)*6.);
    p=uEye+mod(orig*cell+drift-uEye+.5*cell,cell)-.5*cell;
    vec3 edge=abs((p-uEye)/cell);
    size*=1.-smoothstep(.39,.5,max(edge.x,max(edge.y,edge.z)));
  #endif
  vec4 view=viewMatrix*vec4(p,1.);
  vec3 v=normalize(p-uEye);
  fog=exp(-.00194*max(0.,-view.z))*smoothstep(2.,15.,-view.z);
  sun=positive(dot(v,SUN),8.);
  st=position.xy;
  vec2 shape=position.xy;
  #ifdef SPRAY
    if(uMode!=1.){
      vec3 vSpray=vec3(grain.z*7.,-15.-uFallSpeed,11.41)+
        (path(history,a+.019)-path(history,a-.019))*6.53;
      float speed=max(.1,length(vSpray));
      vec2 down=(viewMatrix*vec4(vSpray/speed,0.)).xy;
      shape+=down*dot(down,shape)*(.011*speed*grain.y*grain.y);
    }
  #endif
  view.xy+=shape*size;
  gl_Position=projectionMatrix*view;
}
