attribute vec3 fold;
varying vec3 w;
varying vec2 st;
varying float organ,pattern;
uniform float uBreath;
// A glass siphonophore. Every mantle rib, sail, gill and distal filament
// uses the same travelling midline. Cross sections lag behind the nose.
vec3 spine(float t,float clock){
  float s=t*7.56-clock*1.43;
  return vec3(171.-t*361.,16.*sin(t*4.01+.07)+t*27.*sin(s),t*26.*cos(s*.93));
}
void main(){
  organ=fold.x;
  pattern=fold.y;
  st=uv;
  float t=uv.x;
  float b=uv.y;
  float t0=uBreath+fold.z;
  float side=sign(fold.y);
  float a=b*TAU;
  float y=sin(a),z=cos(a);
  float radius=positive(sin(t*3.14159),.62)*(.64+.81*cos(t*2.6));
  float stem=5.6*smoothstep(.65,1.,t);
  float r=max(0.,radius)*60.+stem;
  float width=r*(1.09+.23*sin(t*7.03));
  float height=r*(.829+.11*sin(t*9.));
  vec3 p=spine(t,t0);
  if(organ<.5){
    float fluting=1.+.056*cos(a*23.+t*7.)+.079*sin(a*7.-t*4.63);
    // A continuous corneal dome replaces the ribs at each optical pole.
    float eye=length(vec2((t-.104)*1.31,(abs(b-.25)-.207)*.96))/.029;
    float optic=1.-smoothstep(.19,1.51,eye);
    fluting=mix(fluting,1.051,1.-smoothstep(.77,1.87,eye))+.083*optic;
    p+=vec3(0.,height*y,width*z)*fluting;
  }else if(organ<1.5){
    float span=positive(sin(t*3.14159),.47);
    float lag=sin(5.*t-1.06*t0+2.6*b);
    float wing=b*span;
    p+=vec3(-wing*(99.+21.*sin(4.*t)),
       height*.13+wing*(64.*lag+21.*sin(3.*b+.5))-19.*span,
       side*(width*.73+wing*(146.-41.*t)+6.*sin(b*3.15)));
    p.y+=sin(t*98.+b*3.)*wing*4.;
    p.z+=side*wing*sin(t*64.-b)*3.;
  }else if(organ<2.5){
    float sail=positive(sin(t*3.14159),.61)*b;
    p+=vec3(-sail*61.,height*.61+sail*(77.-32.*t+19.*sin(4.*t-.87*t0)),sail*32.*sin(6.*t-t0));
    p.y+=sail*4.7*cos(t*118.);
  }else if(organ<3.5){
    float index=abs(fold.y);
    float u=.23+index*.031;
    float delay=.81*t+u;
    p=spine(u,t0);
    float x=-t*(211.+36.*sin(index*27.));
    float len=sin(3.14159*t);
    float root=positive(sin(u*3.14159),.62)*(.64+.81*cos(u*2.6))*60.;
    float lift=root*(.72+.08*sin(u*9.))+13.*t+len*28.;
    float wiggle=sin(delay*9.-t0*1.68+index*.4);
    p+=vec3(x,-lift-t*37.+t*27.*wiggle+b*(2.7-1.99*t),
            side*(root*.49+t*(67.+19.*wiggle)-b*1.28));
    p.y+=t*14.*sin(index*51.+t*3.6);
  }else{
    float index=abs(fold.y);
    float arc=t*3.14159;
    float s=.143+.022*index+.159*pow(t,1.23)+b*.011;
    p=spine(s,t0);
    float radius=positive(sin(s*3.14159),.62)*(.64+.81*cos(s*2.6))*62.;
    p+=vec3(2.3*b,radius*(.829+.11*sin(s*9.))*cos(arc)*1.075,
            side*radius*(1.09+.23*sin(s*7.))*sin(arc)*1.096);
  }
  vec4 world=modelMatrix*vec4(p,1.);
  w=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}
