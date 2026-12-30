precision highp float;
varying vec2 vUV;
varying float vLensOpen;
uniform sampler2D uStars,uNoise,uGeodesic,uFlow;
uniform vec3 uSun,uHole,uEye;
uniform float uDeep,uCoarse,uRadius,uTime,uAge,uInterval,uDawn,uDescent;
uniform mat3 uLook;
uniform vec2 uFocal,uCenter;
const float PI=3.14159265;
const float TAU=6.2831853;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
vec2 skyUV(vec3 v){return vec2(.5+atan(v.x,-v.z)/TAU,.5+asin(clamp(v.y,-1.,1.))/PI);}
vec2 flow(vec2 p){return texture2D(uNoise,p).rg;}
// SOLAR_TRANSPORT

vec3 starfield(vec3 ray,float lod) {
  vec2 uv=abs(ray.y)>.958?vec2(.5):skyUV(ray);
  vec2 cloud=textureLod(uNoise,uv*vec2(5.,2.5)+vec2(uTime*.0025,0.),max(0.,lod-.6)).rg;
  vec2 shift=(cloud-.5)*.003;
  vec3 bg=textureLod(uStars,uv+shift,lod).rgb;
  // Latitude lines meet at a point. Cover each cap with a rotated piece
  // of the same star atlas to keep its finest stars round at the poles.
  if(abs(ray.y)>.78){
    vec3 polar=vec3(ray.x,ray.y*.572-ray.z*.82,ray.z*.572+ray.y*.82);
    polar.xz=mat2(.909,.417,-.417,.909)*polar.xz;
    vec2 capUV=skyUV(normalize(polar));
    float weight=smoothstep(.78,.958,abs(ray.y));
    vec3 cap=textureLod(uStars,capUV,lod).rgb;
    cloud=mix(cloud,textureLod(uNoise,capUV*vec2(5.,2.5)+vec2(uTime*.0025,0.),lod).rg,weight);
    bg=mix(bg,cap*.88,weight);
  }
  vec3 gas=bg*bg*(.66+cloud.x*1.1);
  float wisps=smoothstep(.33,.75,cloud.y+.2*cloud.x);
  gas+=wisps*bg*vec3(.02,.08,.14);
  gas=nebula(gas,ray,lod);
  if(uAge<.5)gas=gas.bgr*vec3(1.3,1.32,1.75)+gas*.45;
  if(uAge>1.5)gas=vec3(gas.b*.56+gas.r*.5,gas.g*.48,gas.b*1.62);
  return gas*.74;
}

vec3 plasma(float invR,float az,float x,float order){
  if(invR<.011||invR>.43)return vec3(0.);
  float r=1./(invR*2.5980762);
  float spin=uTime*.044*pow(max(.87,r),-1.34);
  float dist=log(r);
  float angle=az/TAU-spin+dist*.31;
  vec2 v=vec2(angle,dist*.89);
  vec2 base=textureLod(uNoise,v,0.).rg;
  vec2 gas=textureLod(uNoise,v*vec2(3.,9.)+base.rg*.07,0.).rg;
  vec2 fine=textureLod(uNoise,v*vec2(7.,17.)+gas.rg*.22,0.).rg;
  float bands=.5+.5*sin(dist*134.+base.x*4.+gas.x*2.5);
  float density=max(.06,.15+base.x*.49+gas.r*.50+gas.g*.24+fine.x*.29+bands*.12);
  // Resolve small magnetic flux ropes in the main campaign as well.
  // Follow Keplerian shear for short overlapping windows, so the flow
  // cannot wind up into subpixel stripes during a long pause or rewind.
  float dissipation=0.;
  if(uCoarse<.5){
    float clock=uTime/29.;
    vec2 a=fract(vec2(clock,clock+.5))-.5;
    float drift=.044*pow(max(.87,r),-1.34);
    vec2 x0=vec2(az/TAU+dist*.18-uTime*.014,dist*.836);
    vec2 wind=x0.x-(drift-.014)*a*29.;
    vec2 q=vec2(.048,.119)*(gas-.5);
    float mip=clamp(6.52-log2(max(1.,r)*43.)+order,0.,4.);
    vec3 mat=mix(textureLod(uFlow,vec2(wind.y,x0.y+.317)+q,mip).rgb,
                 textureLod(uFlow,vec2(wind.x,x0.y)+q,mip).rgb,.5+.5*cos(a.x*TAU));
    dissipation=smoothstep(.33,.87,mat.b)*mat.g;
    density*=clamp(.794+.37*mat.r+.24*dissipation,.76,1.29);
  }
  float luminous=pow(density,3.4);
  float fall=smoothstep(.94,1.29,r)*exp(-max(0.,r-1.32)*1.55);
  fall+=smoothstep(1.1,1.8,r)*.048*exp(-.27*r);
  float doppler=clamp(1.-x*.60/sqrt(max(.5,r)),.3,2.);
  float energy=fall*luminous*doppler*doppler*(order==0.?2.1:1.28);
  vec3 hot=mix(vec3(1.,.105,.021),vec3(1.,.65,.31),sat(doppler*.62+.52-r*.34));
  hot+=vec3(.06,.19,.37)*sat(energy*.24+dissipation*.54);
  vec3 col=hot*energy;
  if(uAge>1.5)col=col.bgr*vec3(.72,.59,1.2)+col.rrr*vec3(.21,0.,.15);
  return col;
}
vec2 trajectory(float az,float y){
  return textureLod(uGeodesic,vec2((az/(3.*PI)*1151.+.5)/1152.,y),0.).rg;
}
vec3 gravity(vec3 rd,vec3 axis,float radius,float lod,float pixel,out float transmittance,out vec3 source) {
  source=rd;
  transmittance=1.;
  float cosA=dot(rd,axis);
  vec3 tang=rd-axis*cosA;
  float sinA=length(tang);
  vec3 radial=tang/max(.00001,sinA);
  float b=sinA/max(.0001,radius);
  if(cosA<=0.||b>9.99)return starfield(rd,lod);
  float v=(1.+sign(b-1.)*sqrt(abs(b-1.)))*.25;
  float y=(v*1023.+.5)/1024.;
  vec3 normal=normalize(vec3(-.20,1.,.135));
  float a=dot(-axis,normal), k=dot(radial,normal);
  float phi=atan(max(abs(a),.014),-sign(a)*k);
  vec2 ray=trajectory(phi,y);
  float invR=ray.x;
  float second=trajectory(phi+PI,y).r;
  float deflect=ray.y*smoothstep(0.,.44,cosA)*(1.-smoothstep(6.,9.99,b));
  vec3 bend=rd*cos(deflect)-(radial*cosA-axis*sinA)*sin(deflect);
  // The photosphere lies at finite range. Only a fraction of the
  // deflection observed on the distant stars applies to its surface.
  float f=1.-length(uHole-uEye)/max(1.,length(uSun-uEye));
  float finite=deflect*max(0.,f);
  source=normalize(rd*cos(finite)-(radial*cosA-axis*sinA)*sin(finite));
  float blur=sat(1.-abs(b-1.)*4.)*1.8;
  float edge=smoothstep(.997,1.008,b);
  vec3 col=edge>0.?starfield(normalize(bend),lod+blur)*edge:vec3(0.);
  vec3 node=cross(axis,normal);
  vec3 xAxis=dot(node,node)>.00000001?normalize(node):normalize(cross(axis,vec3(0.,0.,1.)));
  float x=dot(radial,xAxis);
  vec3 location=radial*sin(phi)-axis*cos(phi);
  float az=atan(dot(location,cross(normal,xAxis)),dot(location,xAxis));
  vec3 mainDisk=plasma(invR,az,x*smoothstep(0.,1.42,b),0.);
  vec3 farDisk=plasma(second,az+PI,x,1.);
  // A ray can hit the medium again after winding around the photon
  // sphere. Filter by angular footprint so the tertiary arc stays thin.
  if(uCoarse<.5&&abs(b-1.)<.123){
    float third=trajectory(phi+TAU,y).r;
    float weight=.66*(1.-smoothstep(.003,.027,pixel/max(radius,.001)));
    farDisk+=weight*plasma(third,az,x,2.);
  }
  float fade=mix(1.,smoothstep(0.,.19,cosA),smoothstep(1.07,1.27,b));
  fade*=1.-smoothstep(7.7,9.99,b);
  mainDisk*=fade;farDisk*=fade;
  float opacity=max(mainDisk.r+farDisk.r,mainDisk.b+farDisk.b);
  transmittance=edge/(1.+opacity*.72);
  col=col/(1.+(farDisk.r+mainDisk.r)*2.)+mainDisk+farDisk/(1.+mainDisk.r*1.7);
  // The warm atmosphere follows the orbit; the central shadow stays black.
  vec3 aura=uAge>1.5?vec3(.41,.14,1.):vec3(1.,.38,.1);
  float ph=abs(1.-b);
  float width=.00526+pixel*.33/max(.001,radius);
  float core=exp(-ph/width)*(.00868/width)+exp(-ph*34.)*.19;
  col+=aura*(core*(.77-.46*x)+.056*exp(-ph*4.)*edge);
  col+=aura*fade*.11*exp(-abs(k*b+.105)*10.)*exp(-abs(x*b)*.63);
  col+=vec3(.00045,.00075,.0011);
  return col;
}
// Beyond the shadow the sky has two layers, with a fine toroidal veil
// suspended over an opal horizon. The veil moves even during the coda.
vec3 interval(vec3 rd,float lod,float pixel){
  vec3 sun=normalize(vec3(.305,.109,-1.));
  vec3 stars=starfield(rd,lod);
  float y=abs(rd.y+.027);
  float edge=exp(-y*6.1),limb=exp(-y*22.);
  float s=max(0.,dot(rd,sun));
  vec2 uv=skyUV(rd);
  vec2 vapor=flow(uv*vec2(12.,3.1)+vec2(.013*uTime,.08));
  vec3 silk=textureLod(uStars,vec2(uv.x*2.+.23,.25+uv.y*.61+vapor.x*.022),lod+1.).rgb;
  vec3 field=stars*vec3(.46,.87,.85);
  field+=(.34+vapor.x)*silk.bgr*silk.bgr*(1.+pow(s,6.)*.7);
  field+=mix(vec3(.002,.023,.067),vec3(.065,.18,.167),exp(-y*2.1));
  field+=mix(vec3(.47,.25,.11),vec3(.85,.47,.23),s)*edge*(.85+.48*vapor.y);
  field+=vec3(1.,.78,.52)*(limb*.67+pow(s,19.)*.54);
  // The many recorded seconds are visible as fine, nearly parallel arcs.
  vec3 pole=normalize(vec3(-.258,1.,-.04));
  float phi=atan(rd.x,rd.z);
  float h=dot(rd,pole);
  float a=sin(phi*3.+uTime*.18)*.013;
  float band=abs(h-.413-a);
  float line=exp(-band*331.)+.29*exp(-band*45.);
  float ticks=smoothstep(.55,.95,cos(phi*381.));
  field+=vec3(1.,.59,.27)*(.21+ticks*.48)*line;
  field+=vec3(.47,.97,1.)*.16*exp(-abs(h-.442-a)*301.);
  vec4 disk=star(rd,sun,.047,pixel,1.);
  field+=disk.rgb*.91+vec3(2.3,1.9,1.)*disk.a;
  field+=uDawn*(stars.bgr*1.28+vec3(.25,.15,.035)*exp(-y*1.55));
  return field;
}
void main(){
  vec3 rd=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  vec3 bh=uHole-uEye;
  float dist=length(bh);
  vec3 axis=bh/max(.01,dist);
  float radius=min(1.,uRadius/dist);
  vec3 su=uSun-uEye;
  vec3 sunDir=normalize(su);
  float pixel=length(dFdy(rd));
  float lod=max(0.,log2(815.*pixel)-.4);
  vec3 col;
  if(uInterval>.5){
    col=interval(rd,lod,pixel);
  }else{
    float transmission;
    vec3 source;
    col=gravity(rd,axis,radius,lod,pixel,transmission,source);
    float sunRadius=101./length(su);
    if(transmission>.001){
      vec4 disk=star(source,sunDir,sunRadius,pixel,vLensOpen);
      col=col*(1.-disk.a*transmission)+disk.rgb*transmission;
    }
    if(uDescent>.001){
      vec3 plane=rd-axis*dot(axis,rd);
      float d=length(plane);
      float p=atan(plane.y,plane.x)/TAU;
      float turn=p-.16*log(.06+d)*uDescent+.17*uTime;
      vec2 strands=flow(vec2(turn*21.,.16*d-uTime*.12));
      float v=pow(max(.0,strands.x),5.)+.28*pow(max(.0,strands.y),3.);
      float near=pow(sat(dot(rd,axis)),2.);
      col*=1.-near*uDescent*.97;
      col+=mix(vec3(.11,.24,.59),vec3(1.14,.51,.22),uDescent)*v*near*(.7+2.7*d)*uDescent;
      col+=vec3(.85,.55,.2)*uDescent*(.13*exp(-d*11.)+.94*exp(-abs(d-(1.-uDescent)*.34)*132.));
    }
  }
  gl_FragColor=vec4(col,1.);
}
