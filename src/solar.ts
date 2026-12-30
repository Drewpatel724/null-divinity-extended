// The flare is a camera effect. Its brightness is constant across the sky
// quad, so estimate it at the four vertices using the local shadow map.
// The sky itself still draws behind opaque structures at the far plane.
export const solarVertex=`
varying vec2 vUV;
varying float vLensOpen;
uniform vec3 uEye,uSun,uHole;
uniform float uRadius,uInterval,uCoarse;
uniform sampler2D uContactDepth;
uniform mat4 uContactMatrix;
uniform vec4 uContactInfo;
const float solarRadius=101.;

// Compare depths before filtering near the camera. Here a single depth
// texel can subtend most of the photosphere as seen through a narrow gap.
float closeHit(vec2 q,float z,float depth,float width){
  vec2 uv=q*vec2(textureSize(uContactDepth,0))-.5;
  ivec2 p=ivec2(floor(uv));
  vec2 f=fract(uv);
  vec4 gap=z-vec4(
    texelFetch(uContactDepth,p,0).r,
    texelFetch(uContactDepth,p+ivec2(1,0),0).r,
    texelFetch(uContactDepth,p+ivec2(0,1),0).r,
    texelFetch(uContactDepth,p+ivec2(1),0).r
  );
  vec4 error=abs(gap-depth)/max(.00001,width);
  vec4 hit=smoothstep(.00007,.00043,gap)*(1.-smoothstep(1.,1.18,error));
  return mix(mix(hit.x,hit.y,f.x),mix(hit.z,hit.w,f.x),f.y);
}

// Each ray to a point on the extended photosphere projects to a straight
// line in light-space UV and depth. Search along that line with shorter
// intervals at the observer, where even a thin rail can cover the star.
float hasBlocker(vec3 eye,vec2 slope){
  float blocked=0.;
  const float count=12.;
  float thickness=eye.z/(count*count);
  for(int i=0;i<12;i++){
    float start=float(i*i)*thickness;
    float width=(float(i)+.5)*thickness;
    float depth=start+width;
    vec2 q=eye.xy+slope*depth;
    if(any(greaterThan(abs(q-.5),vec2(.499))))break;
    float hit;
    if(i<3)hit=closeHit(q,eye.z,depth,width);
    else{
      float gap=eye.z-textureLod(uContactDepth,q,0.).r;
      float error=abs(gap-depth)/max(.00001,width);
      hit=smoothstep(.00007,.00043,gap)*(1.-smoothstep(1.,1.58,error));
    }
    blocked=max(blocked,hit);
    if(blocked>.99)break;
  }
  return blocked;
}
float hullVisibility(vec3 axis){
  vec4 q=uContactMatrix*vec4(uEye,1.);
  vec3 eye=q.xyz/q.w;
  vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
  vec3 up=cross(right,axis);
  float inverseSpan=uContactInfo.y;
  float blocked=0.;
  vec2 turn=vec2(.707107,-.707107);
  // Opposite points on a spiral give equal solid angles on either side
  // of an eclipsing edge, with no temporal jitter.
  for(int i=0;i<10;i++){
    vec3 offset=(right*turn.x+up*turn.y)*solarRadius*sqrt((float(i)+.5)/10.);
    vec4 d=uContactMatrix*vec4(offset,0.);
    vec3 delta=(d.xyz-eye*d.w)*inverseSpan;
    blocked+=hasBlocker(eye,delta.xy/(1.-delta.z));
    blocked+=hasBlocker(eye,-delta.xy/(1.+delta.z));
    turn=mat2(-.737369,.67549,-.67549,-.737369)*turn;
  }
  return 1.-blocked*.05;
}
void main(){
  vUV=position.xy*.5+.5;
  gl_Position=vec4(position.xy,1.,1.);
  vLensOpen=1.;
  if(uInterval>.5)return;
  vec3 star=uSun-uEye,hole=uHole-uEye;
  float distanceToStar=length(star),distanceToHole=length(hole);
  vec3 axis=star/distanceToStar;
  if(distanceToHole<distanceToStar){
    vec3 pole=hole/max(.01,distanceToHole);
    float size=min(1.,uRadius/max(.01,distanceToHole));
    float gap=length(cross(pole,axis))*sqrt(max(0.,1.-size*size))-dot(pole,axis)*size;
    // Fraction of a circular source above a locally straight limb.
    float x=clamp(gap*distanceToStar/solarRadius,-1.,1.);
    vLensOpen=(acos(-x)+x*sqrt(max(0.,1.-x*x)))/3.14159265;
  }
  if(uCoarse<.5&&uContactInfo.w>0.&&vLensOpen>.001)vLensOpen*=hullVisibility(axis);
}
`
