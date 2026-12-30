precision highp float;
attribute vec2 tissue;
uniform float uTime,uAge,opening,eruption,releaseAt,nursery,heartTime,heartLift,clutchTime;
uniform vec3 throat,uEye,wellA,wellB;
uniform vec2 wells;
uniform float valveLoad;
varying vec3 vP,vN;
varying vec2 vUv,vCell;
varying float vBeat;
#ifdef FOLLICLES
attribute vec4 seed;
attribute vec3 direction;
attribute vec3 anchor;
#endif

#ifdef TUNNEL
// Thin-lens approximation for a background sheet. Objects in front of
// the well retain their ordinary projection, including nearby colliders.
vec3 refractWall(vec3 p,vec3 pole,float strength){
  vec3 axis=pole-uEye;
  vec3 ray=p-uEye;
  float d=max(length(ray),.1);
  ray/=d;
  float z=dot(axis,ray);
  vec3 impact=axis-z*ray;
  float h2=dot(impact,impact);
  float reach=smoothstep(0.,149.,d-z)*smoothstep(0.,78.,z);
  float mass=strength*(.86+.14*cos(uTime*2.7+pole.z*.011));
  float bend=7.8*mass*reach*(1.-smoothstep(8600.,59000.,h2))/(h2+1480.);
  return p-impact*min(1.16,bend*(d-z));
}
#endif
void main(){
  vec3 p=position;
  vec3 n=normal;
  float t=uTime;
  float material=tissue.x;
  float flex=tissue.y;
  #ifdef ORGAN
    if(flex>1.5&&flex<2.5)t=clutchTime;
    if(flex>2.5&&flex<3.5)t=heartTime;
  #endif
  #ifdef FOLLICLES
    float f=uv.y;
    float phase=seed.z+t*seed.w+anchor.z*.009;
    vec3 x=normalize(cross(direction,vec3(.41,.01,.84)));
    vec3 y=cross(direction,x);
    float wave=sin(phase-f*2.3);
    vec3 motion=x*(.21*wave+.26*sin(phase*.71)) +y*(.34*cos(phase*.67+.63*f));
    float flare=1.+.69*smoothstep(.77,1.,f);
    p=anchor+direction*(f*seed.x)+seed.x*f*f*motion+(x*position.x+y*position.z)*seed.y*flare;
    n=normalize(x*normal.x+y*normal.z+direction*normal.y);
    material=3.01+step(.81,f)*.99;
    flex=.0;
  #endif
  float beat=sin(t*2.72+p.z*.014);
  #ifdef ORBIT
    n=normalize(normal);
  #endif
  #ifdef MANTLE
    float a=atan(p.y+62.,p.x);
    float joint=smoothstep(194.,641.,length(p.xy+vec2(0.,62.)));
    float wave=(.16*sin(a*3.+.86*t+p.z*.003)+.11*cos(t*.67-a*5.));
    float bend=joint*(.21*wave+.19*opening);
    p.xy+=vec2(-p.y-62.,p.x)*bend;
    p.z+=joint*(31.*sin(t*.73+2.*a)+74.*cos(a*4.+t*.49)-149.*opening);
  #endif
  #ifdef GILL
    float a=atan(p.y,p.x);
    float b=(1.-.47*opening);
    // Animate in the undeformed radial basis, including the collapsed tips.
    float r=length(p.xy)*(1.-opening)+opening*150.;
    p=vec3(cos(a+.62*opening*flex)*r,sin(a+.62*opening*flex)*r,p.z*b-opening*flex*55.);
    p+=throat;
  #endif
  #ifdef TUNNEL
    float g=sin(t*2.73+p.z*.012);
    float strain=smoothstep(1.,72.,-760.-p.z);
    p.xy*=1.+strain*(.014*g+.009*cos(t*.69+p.z*.011));
    p.xy+=strain*flex*vec2(sin(1.41*t+p.z*.021),cos(t*.86+p.x*.016))*13.;
  #endif
  #ifdef VALVE
    float split=smoothstep(0.,2.95,releaseAt);
    float k=smoothstep(15.,280.,length(p.xy-vec2(-42.,8.)));
    p.xy+=split*vec2(cos(uv.y),sin(uv.y))*mix(207.,52.,k);
    p.z-=97.*split;
  #endif
  #ifdef ORGAN
    float surge=.5+.5*sin(t*2.72+(p.y+p.z)*2.7);
    float twist=.023*sin(p.z*4.+p.y*2.+t*.77);
    p*=1.+.054*pow(surge,5.)+.019*sin(p.x*4.+t*1.37);
    p.xy+=vec2(-p.y,p.x)*twist;
    if(flex<1.5){
      p.y*=.91+.08*surge;
      p.xz+=vec2(-p.z,p.x)*.18*sin(t*.71);
    }else if(flex<2.5){
      p*=1.-nursery*.33;
      p.xy+=.066*vec2(cos(t*1.21+p.y*4.),sin(t*1.31+p.z*3.));
    }else if(flex<3.5){
      float past=1.-step(.5,uAge);
      p*=.81+past*.15+heartLift*.11;
      p.x*=.91+.09*sin(p.y*4.+t*.43);
      p.y*=1.05+.061*surge;
      p.x+=.097*p.y;
    }else if(flex<4.5){
      float old=step(1.5,uAge);
      float turn=.067*t+valveLoad*1.46+step(1.5,uAge)*.67;
      p.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xy;
      p.xy*=.71+old*.37-.12*valveLoad;
      p.z+=valveLoad*.47*length(p.xy);
    }else{
      float show=1.-smoothstep(.03,1.59,releaseAt);
      p*=show;
      p.xy*=1.+smoothstep(.01,.82,releaseAt)*.56;
    }
  #endif
  #ifdef RING
    p.xy+=vec2(cos(p.z*.042+t),sin(p.z*.042+t))*flex*5.;
  #endif
  vP=(modelMatrix*vec4(p,1.)).xyz;
  vN=mat3(modelMatrix)*n;
  vUv=uv;vCell=vec2(material,flex);vBeat=beat;
  vec3 image=vP;
  #ifdef TUNNEL
    if(uEye.z> -1880.){
      image=refractWall(image,wellA,wells.x);
      image=refractWall(image,wellB,wells.y);
    }
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(image,1.);
}
