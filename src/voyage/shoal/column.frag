precision highp float;
varying vec3 wall;
varying vec2 local;
uniform sampler2D uNoise;
uniform float uTime,uAge,uCoarse,uRadius,uGlow;
uniform vec3 uSource,uEye;
const float TAU=6.28318530718;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
vec2 grain(vec2 v){return texture2D(uNoise,v).xy;}

// A vertical shell of ejecta. Intersect the incoming ray with the shell
// rather than a flat texture. The near and far limbs advect separately.
// Normalise the vertical coordinate by the local velocity of the material.
void main(){
  vec3 v=wall-uEye;
  vec2 radial=uSource.xz-uEye.xz;
  float plane=max(.001,length(v.xz));
  vec2 rd=v.xz/plane;
  float along=dot(radial,rd);
  float d=dot(radial,vec2(-rd.y,rd.x));
  float rise=along*v.y/plane;
  float y=uEye.y-uSource.y+rise;
  float t=uTime;
  #ifdef THERMAL
    float drift=smoothstep(-120.,245.,y);
    float taper=.66+.062*sin(.017*y-1.21*t)+.36*drift;
    float h=y*.0036;
    float bound=smoothstep(-228.,-24.,y)*(1.-smoothstep(130.,553.,y));
    float flow=h-.29*t;
    float sweep=.16*sin(flow*4.8)+.096*cos(t*.66+.021*y);
    float offset=-y*.29*drift;
  #else
    float drift=smoothstep(60.,512.,y);
    float taper=.98+.061*sin(.015*y-1.68*t)+.31*drift;
    float h=y*.00431;
    float bound=smoothstep(-363.,-149.,y)*(1.-smoothstep(168.,710.,y));
    float flow=h-.61*t;
    float sweep=.021*sin(flow*4.8)+.023*cos(t*.81+.009*y);
    float offset=0.;
  #endif
  bound*=1.-smoothstep(.80,.998,abs(local.x));
  if(bound<.002)discard;
  float r=uRadius*taper;
  float x=(d-offset*rd.y)/r-sweep;
  float phi=atan(-rd.y,-rd.x)/TAU;
  vec2 a=grain(vec2(phi*3.+.217*x+.063*t,flow*.51));
  vec2 b=grain(vec2(phi*7.+.31*x-.051*t,flow*1.13)+.046*a);
  float wobble=.21*(a.x-.46)+.106*(b.y-.5);
  x+=wobble;
  float chord=sqrt(max(.001,1.-x*x));
  float angle=asin(clamp(x,-1.,1.))/TAU;
  float wrap=v.y/plane*chord*r*.0031;
  vec2 uv=vec2(phi+angle,flow-wrap);
  vec2 uv2=vec2(phi+.5-angle,flow+wrap);
  vec2 c=grain(uv*vec2(3.,.72)+vec2(.094*t+.06*flow,0.)+a*.061);
  vec2 f=grain(uv2*vec2(6.,1.42)+vec2(-.087*t,0.)+.057*b);
  float x1=abs(x),stress=x1-.98-.15*(c.y-.5);
  float fibre=0.,curl=0.;
  if(uCoarse<.5){
    vec2 e=grain(vec2(phi*3.+x*1.8-flow*.32,flow*1.85)+.14*c+.051*b);
    vec2 z=grain(vec2(phi*9.+x*2.4,flow*.43)+.057*e+.131*b);
    fibre=sq(.21*e.y+.67*z.x+.29*e.x);
    curl=pow(sat(2.9*abs(e.x-.6)+.4*z.y),3.)*.84;
  }
  float layer=.38*c.x+.47*f.x+.32*b.y+.31*a.x;
  float smoke=sat(.23+.54*a.x+.6*b.y+.34*f.y);
  float centre=exp(-x1*1.2);
  float within=1.-smoothstep(.76,1.25,x1);
  float shell=exp(-abs(stress)*16.);
  float filament=exp(-abs(x1-.74+.27*b.x-.11*a.y)*29.);
  float thickness=.042+.059*fibre+.061*(1.-c.x);
  float driftLine=sin(h*2.76-t*2.13+.73*cos(flow*.84-1.24*t)+.13*curl);
  float s=driftLine+.31*cos(flow*6.43-wobble*3.5)+.15*sin(11.*flow+t*2.1);
  float winding=x-.49*s-wobble*2.74;
  float current=exp(-abs(winding)/thickness);
  float returnArc=exp(-abs(x+.62*s+wobble*1.32)/thickness);
  float arc=current*(.34+.91*c.y)+returnArc*(.18+.76*f.y);
  float fog=exp(-x1*1.57)*sq(layer+.23*a.y);
  vec3 rgb;
  float extinction;
  #ifdef THERMAL
    float knot=exp(-abs(y)*.008);
    float helix=exp(-abs(x-.82*sin(.024*y-t*2.+wobble*2.))*29.);
    float feather=(.23+.83*c.x+.76*f.y)*(shell*.37+filament*.52);
    float shine=feather+arc*.39+helix*.19;
    float mist=within*(.26+.51*fibre+.43*c.y)*centre;
    rgb=vec3(.022,.93,1.54)*(.28*fog+.17*mist+shine+.22*curl*mist);
    rgb+=vec3(.29,1.21,1.73)*pow(shine,2.)*1.13;
    rgb+=vec3(.06,.31,.48)*.053*exp(-x1*.71)*smoke;
    rgb+=vec3(1.,.68,.24)*.31*arc*knot;
    rgb+=vec3(.22,.81,1.14)*.27*centre*knot;
    extinction=mist*.44+shine*.29;
  #else
    // The boundary winds in the field. Its incandescent threads are
    // hotter and less opaque than the coal-dark entrained dust behind them.
    float wisp=exp(-abs(.24*a.x+.34*f.y+.68*c.y+.41*b.x+.37*curl-1.13)*32.);
    float knots=pow(sat(.42*c.y+.66*f.x+.74*b.x-.12),3.);
    float skin=within*pow(layer,1.71)*(.21+.54*fibre+.66*curl+.39*wisp);
    float ember=(shell*.63+filament*.71+arc*.59)*(.42+1.21*c.x+.76*f.y);
    float core=centre*sq(layer)*(.24+.37*fibre+.56*c.y);
    float thread=arc*arc*(.84+2.*curl)+.61*sq(filament)+.36*sq(shell);
    vec3 deep=uAge>1.5?vec3(.69,.042,.29):vec3(.83,.034,.004);
    vec3 heat=uAge<.5?vec3(1.36,.44,.018):vec3(1.21,.221,.027);
    rgb=deep*(fog*.24+skin*.63+ember*.36);
    rgb+=heat*(core*.53+skin*.27+.36*ember+thread*.38);
    rgb+=vec3(1.5,.78,.32)*(thread*.48+.36*pow(core,2.9));
    rgb+=vec3(.85,.77,.58)*(.54*pow(max(0.,thread-.35),2.));
    rgb+=vec3(.58,.055,.009)*.12*smoke*exp(-abs(x1-1.)*1.28);
    rgb*=.43+.46*knots+.41*curl+.21*wisp;
    rgb+=vec3(.92,.36,.092)*within*(.11*curl+.38*wisp*sq(c.y));
    rgb+=vec3(1.36,.96,.58)*exp(-abs(winding+.34*curl-.18*fibre)*66.)*(.18+1.27*knots);
    rgb+=vec3(1.36,.69,.38)*exp(-abs(x+.51*s+.21*a.y-.086*curl)*27.)*sq(f.y);
    extinction=.73*within*smoke+.19*fog+.19*skin+.14*ember;
  #endif
  gl_FragColor=vec4(rgb*bound*uGlow,sat(extinction)*bound);
}
