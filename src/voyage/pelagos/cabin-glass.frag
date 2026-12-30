precision highp float;
varying vec3 panel;
uniform sampler2D uNoise,uStars;
uniform mat3 toOrbit;
uniform vec3 observer,bulb,lens;
uniform float visitor,reply,uAge,uCoarse;

float sq(float x){return x*x;}
void main(){
  vec3 view=normalize(observer-panel);
  vec2 p=panel.xy;
  vec3 grime=texture2D(uNoise,p*vec2(.816,2.173)).rgb;
  vec3 n=normalize(vec3(.018*p+(grime.xy-.44)*.007,1.));
  vec3 ray=toOrbit*reflect(-view,n);
  float sea=dot(ray,vec3(.119,-.847,-.518))-.406;
  float rings=dot(ray,normalize(vec3(-.19,.53,.94)))+.51;
  float rim=1.-clamp(dot(n,view),0.,1.);
  float edge=max(abs(p.x)*.5,abs(p.y)*1.04);
  float frost=smoothstep(.71,1.28,edge+grime.y*.21)*smoothstep(.27,.89,grime.r);
  float deposit=.009*sq(grime.z)+frost*(uAge==1.?.25:.081);
  vec3 reflection=vec3(.018,.074,.14)*smoothstep(-.048,.048,sea);
  reflection+=vec3(.061,.31,.54)*exp(-41.*abs(sea));
  reflection+=vec3(.231,.168,.106)*exp(-74.*abs(rings));
  if(uCoarse<.5){
    vec2 sky=vec2(.5+atan(ray.x,-ray.z)*.15915494,.5+asin(clamp(ray.y,-1.,1.))*.31830989);
    reflection+=.31*textureLod(uStars,sky,1.3).rgb;
    // Fine wipe marks swept in arcs through the frost on the pressure pane.
    float arc=length(p+vec2(.621,.737));
    vec3 flakes=texture2D(uNoise,vec2(arc*2.38,p.x*.147)).rgb;
    float stroke=flakes.b*.67+grime.g*.29;
    deposit+=(.074*stroke-.027)*smoothstep(.429,.88,edge);
  }
  float glare=exp(-2.21*dot(p+.24,p+.24));
  vec3 cold=vec3(.084,.684,1.);
  reflection+=vec3(.46,.65,.837)*deposit;
  reflection+=cold*visitor*glare*(.63+.43*grime.r);
  vec3 light=normalize(panel-bulb);
  float scatter=exp(-13.*sq(length(light-view)))*smoothstep(.51,.94,dot(light,lens));
  reflection+=vec3(1.,.51,.145)*reply*scatter*(.23+.59*grime.g);
  float stripe=abs(p.y+.49);
  reflection+=vec3(.37,.58,.65)*(1.-smoothstep(.001,.002,stripe))*smoothstep(1.51,1.61,abs(p.x));
  float cover=.051+.29*sq(rim)+.123*visitor*glare+.087*frost+.066*reply*scatter;
  gl_FragColor=vec4(reflection,cover);
}
