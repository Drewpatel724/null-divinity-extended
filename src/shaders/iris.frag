precision highp float;
// The sensor sits beneath the bloom glass. A single fragment can take
// a regular 16 x 10 reading without a full-screen reduction pyramid or a
// synchronous readback. Ignore pinpoints, the suit and peripheral darkness.
uniform sampler2D image,prior;
uniform float delta;
void main(){
  float weight=0.,sum=0.;
  for(int j=0;j<10;j++)for(int i=0;i<16;i++){
    vec2 p=(vec2(float(i),float(j))+.5)/vec2(16.,10.)-.5;
    vec2 at=vec2(.5,.534)+p*vec2(.95,.84);
    float w=exp2(-8.6*dot(p,p));
    vec3 c=textureLod(image,at,0.).rgb;
    float y=dot(clamp(c,vec3(0.),vec3(8.)),vec3(.2126,.7152,.0722));
    sum+=w*clamp(log2(.002+y),-7.5,.85);
    weight+=w;
  }
  // Bounded trim in stops. Bright light closes the aperture faster
  // than the eye opens after returning into shadow. Preserve true night.
  float goal=clamp((-4.25-sum/weight)*.135,-.342,.217);
  float last=texelFetch(prior,ivec2(0),0).r;
  float k=goal<last?3.75:1.35;
  float stops=delta<0.?goal:mix(last,goal,1.-exp(-k*delta));
  gl_FragColor=vec4(stops,0.,0.,1.);
}
