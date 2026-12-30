precision highp float;
uniform float uTime,clutchTime,nursery,releaseAt,escort,emerged,committed;
uniform vec3 uEye;
attribute vec4 seed;
attribute vec3 anchor;
varying vec3 vP;
varying vec2 vUv;
varying float vGlow;
void main(){
  bool fledgling=gl_InstanceID<32;
  float t=fledgling?clutchTime:uTime;
  float a=seed.x;
  float k=seed.y;
  float size=seed.z;
  float phase=k*t*.73+a;
  vec3 p=position;
  float flap=sin(phase*4.1-p.z*1.67-abs(p.x)*2.);
  p.y+=.61*abs(p.x)*flap;
  p.x+=.16*max(0.,p.z)*cos(phase*7.2-p.z*3.);
  float s=sin(phase*.8);
  float c=cos(phase*.8);
  vec3 home=anchor+vec3(s*32.,c*24.,sin(phase*.31)*144.);
  float h=1.;
  if(fledgling){
    h=smoothstep(.04,.64,nursery);
    float spread=smoothstep(.0,1.77,emerged);
    float run=smoothstep(.26,4.49,releaseAt);
    float orbit=seed.w*1.1+phase*.33;
    float r=8.+(21.+seed.w*32.)*spread+run*76.;
    home=anchor+vec3(r*cos(orbit+a),r*sin(orbit+a),seed.w*28.-14.);
    float follow=smoothstep(.27,6.4,emerged);
    home.z-=follow*(escort+32.*sin(phase));
    home.z-=run*437.;
    home.xy+=vec2(-49.,27.)*follow;
    if(committed>.5)h*=1.-smoothstep(2.81,4.31,releaseAt);
  }
  float bank=.53*sin(phase*1.03);
  p.xy=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*p.xy;
  float yaw=fledgling?.18*s:1.97*s;
  p.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz;
  p=home+p*size*h;
  vP=p;vUv=uv;vGlow=fledgling?1.:.0;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}
