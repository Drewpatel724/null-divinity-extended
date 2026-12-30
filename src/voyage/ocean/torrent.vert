varying vec3 w,n;
varying vec2 st;
varying vec4 clip;
varying float flow,broken,exitWater;
uniform float uFall,uFallSpeed,uRise;
uniform vec3 uJets[2];
uniform sampler2D uHeight;
// Sample the same grid as the suspended suit. The outer texels are clamped
// to the sea wall. Feather the inner edge into the unbroken spherical sheet.
vec3 current(vec2 xz){
  vec2 p=(xz-vec2(0.,-2360.))/vec2(1472.,828.)+.5;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  vec3 q=texture2D(uHeight,(p*vec2(64.,36.)+.5)/vec2(65.,37.)).rgb;
  return q*(1.-smoothstep(.41,.5,edge));
}
void main(){
  st=uv;
  flow=0.;broken=0.;exitWater=0.;
  #ifdef VAULT
    n=normalize(position);
    vec3 p=uBasin+n*INNER;
    vec3 river=current(p.xz);
    float hydro=.34*river.r*smoothstep(.32,.94,n.y);
    float swell=4.2*sin(p.z*.017+p.x*.011-uTime*.83)+1.7*cos(p.x*.029+uTime*.71);
    w=uBasin+n*(INNER-swell-hydro);
    n=-n;
    flow=length(river.gb)*.017;
  #endif
  #ifdef CREST
    float t=uv.y,x=(uv.x-.5)*1240.;
    float s=position.z;
    vec3 socket=s<0.?vec3(-157.,-144.,-2337.):vec3(178.,-122.,-2384.);
    float f=abs(x)/620.;
    vec3 c=current(vec2(x,-2305.));
    float lip=1.-smoothstep(.76,1.,f);
    float swell=sin(x*.018+uTime*.71)+.34*sin(x*.041-uTime*.58);
    float wave=sin(t*6.43+x*.011+uTime*.67);
    float z=-2372.+152.*sin(3.69*t-.41)+29.*swell+28.*t*wave+42.*t;
    z+=51.*sin(x*.0051+1.67)+13.*sin(5.*t+uTime);
    float y=uBasin.y+sqrt(max(0.,INNER*INNER-x*x-sq(z-uBasin.z)))+36.;
    float amplitude=126.+uFall*(1.-.39*f)+swell*28.+c.r*.26;
    vec3 p=vec3(x,y-t*(amplitude+22.)*lip,z);
    p.y+=26.*sin(t*6.28)+14.*sin(t*2.1)*wave+(21.+uFallSpeed*.27)*smoothstep(.76,1.,t);
    // Finer free-falling tendrils fan out as the crest tears apart.
    float tendril=sin(x*.128+uTime*1.1)+.58*cos(x*.204+t*5.71-uTime*.88);
    p.y+=tendril*3.27*smoothstep(.67,.99,t)*lip;
    p.z+=tendril*2.7*smoothstep(.13,.82,t)*lip;
    float gather=uSplit*smoothstep(.0,.91,t);
    vec3 end=socket+vec3(s*(f-.46)*53.,106.+18.*swell*f,19.*wave);
    p=mix(p,end,gather);
    p.x+=s*uSplit*77.*sin(3.14159*t);
    p.y+=uRise*t*539.;
    w=p;
    n=vec3(0.,-.617,.783);
    flow=length(c.gb)*.018;
    broken=lip*(1.-uSplit*.18)*(1.-smoothstep(.69,1.,uRise));
    exitWater=smoothstep(.18,.9,t)*uSplit;
  #endif
  #ifdef STREAM
    float k=position.z;
    vec3 jet=k<0.?uJets[0]:uJets[1];
    vec3 socket=k<0.?vec3(-157.,-144.,-2337.):vec3(178.,-122.,-2384.);
    socket.y+=106.+uRise*539.;
    vec3 delta=jet-socket;
    float bias=k<0.?-1.:1.;
    vec3 axis=normalize(delta+vec3(bias*.001,0.,.001));
    vec3 tangent=normalize(cross(axis,vec3(.07,1.,.014)));
    vec3 bitangent=cross(tangent,axis);
    float t=uv.y,v=sin(t*3.14159);
    float a=uv.x*TAU;
    n=tangent*cos(a)+bitangent*sin(a);
    float radius=8.+3.*sin(a*3.+t*12.-uTime*2.)+2.*sin(a*6.-t*20.+uTime*3.);
    radius+=10.*sq(1.-t);
    w=mix(socket,jet,t)+n*radius;
    w+=v*vec3(27.*bias,31.,24.*sin(t*4.7+uTime));
    flow=.78;broken=smoothstep(.46,1.,uSplit)*(1.-smoothstep(.55,.93,uRise));exitWater=1.;
  #endif
  clip=projectionMatrix*viewMatrix*vec4(w,1.);
  gl_Position=clip;
}
