varying vec3 vLocal,vWorld,vNormal,vLocalEye;
varying vec2 vUv,vPart;
uniform sampler2D uNoise;
uniform vec3 uEye,uEast;
uniform float uMorning,uRegion;
uniform vec4 uManifest;
uniform float uTime,uCoarse;

float randomCell(vec2 cell){
  vec3 p=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float rectangle(vec2 p,vec2 h,float blur){
  vec2 d=abs(p)-h;
  return 1.-smoothstep(-blur,blur,max(d.x,d.y));
}
// ASTER_MONITOR
float passenger(vec2 p,float blur,float phase,float pose){
  // Work in metres so that hands and feet hold their proportions on
  // both curved faces. A neighbour may sit, carry a child or wave.
  p.x*=.638;
  float seated=step(.81,pose);
  p.y+=.096*seated;
  float lean=.023*sin(phase)+seated*.018;
  vec2 head=vec2(lean,.324);
  float distance=length((p-head)*vec2(1.17,1.))-.042;
  float shoulder=length((p-vec2(lean*.66,.232))*vec2(1.,.741))-.064;
  float coat=length(vec2(p.x-lean*.36,(p.y-.149)*.73))-.063;
  distance=min(distance,min(coat,shoulder));
  if(blur<.04){
    float hair=length((p-head-vec2(.003,.018))*vec2(.85,1.))-.035;
    distance=min(distance,hair);
    for(int k=0;k<2;k++){
      float side=k==0?-1.:1.;
      vec2 a=vec2(lean*.66+side*.053,.258);
      float wave=step(.48,pose)*step(pose,.804)*float(k);
      vec2 b=vec2(.079*side,.176)+vec2(.029,.062)*wave;
      vec2 hand=b+vec2(-side*.035,-.061);
      hand=mix(hand,b+vec2(.024+.038*sin(phase*4.),.083),wave);
      if(pose<.342)hand=b+vec2(.024*side,.054);
      float arm=min(segment(p,a,b)-.019,segment(p,b,hand)-.016);
      distance=min(distance,arm);
      vec2 hip=vec2(.029*side,.103);
      vec2 knee=hip+vec2(.008*side+.042*seated,-.096+.057*seated);
      float leg=min(segment(p,hip,knee)-.026,segment(p,knee,knee+vec2(0.,-.088))-.019);
      distance=min(distance,leg);
    }
  }else{
    distance=min(distance,length(vec2(abs(p.x)-.029,p.y*.217))-.024);
  }
  return 1.-smoothstep(-blur,blur,distance);
}
// First surface reached by the ray in a furnished pressure cabin. Hold
// the back wall still as the viewer passes the hull in either direction.
vec3 room(vec2 uv,vec2 drift,float seed,float blur){
  vec2 plane=mix(vec2(.092,.122),vec2(.908,.886),step(0.,drift));
  vec2 lengthToWall=abs(plane-uv)/max(abs(drift),vec2(.0001));
  float side=min(lengthToWall.x,lengthToWall.y);
  float behind=min(.496,side);
  vec2 p=uv+behind*drift;
  float wall=side<.496?.378:.928;
  float floorShade=.471+.513*p.y;
  float glow=exp(-4.6*length((p-vec2(.292+.456*seed,.856))*vec2(.85,1.)));
  float c=wall*floorShade+.54*glow;
  float roomPlan=fract(seed*17.391);
  vec2 at=uv+drift*.344;
  if(behind>.344){
    if(roomPlan>.72)at.x=1.-at.x;
    float curtain=step(.52,roomPlan)*step(at.x,.309);
    float shelves=step(.682,at.x)*step(at.y,.628)*step(seed,.671);
    c*=1.-curtain*(.39+.132*cos(at.x*83.))-shelves*(.286+.219*step(.731,fract(at.y*7.)));
    float framed=rectangle(at-vec2(.48,.554),vec2(.151,.124),blur);
    float glass=rectangle(at-vec2(.48,.554),vec2(.136,.112),blur);
    c*=1.-(framed*.58-glass*.41)*step(.712,seed);
    float hang=.255+.514*seed;
    float cord=rectangle(at-vec2(hang,.846),vec2(.006,.068),blur);
    float lamp=rectangle(at-vec2(hang,.773),vec2(.103+(.761-at.y)*1.43,.036),blur);
    c*=1.-.736*cord;
    c+=lamp*.936;
  }
  if(behind>.228){
    float t=uTime*(.28+.31*roomPlan)+seed*56.;
    vec2 local=uv+.228*drift;
    if(seed<.337)local.x=1.-local.x;
    float walk=mix(.164,.032,step(.614,roomPlan))*sin(t);
    vec2 pose=local-vec2(.38+walk,.284+.012*sin(t*4.));
    float figure=passenger(pose,blur,t,roomPlan);
    if(seed>.498){
      vec2 relative=(local-vec2(.713+.041*cos(t),.257))*(1.083+.453*roomPlan);
      figure=max(figure,passenger(relative,blur*1.18,-t*1.046,1.-roomPlan));
    }
    float desk=rectangle(local-vec2(.433,.258),vec2(.314,.023),blur);
    float chair=rectangle(local-vec2(.753,.281),vec2(.063,.092),blur);
    float furniture=max(desk,chair)*step(.716,roomPlan);
    c*=1.-max(figure*.908,furniture*.759);
  }
  vec3 color=vec3(c);
  vec2 plant=uv+.131*drift-vec2(.211,.274);
  if(behind>.131&&seed<.483){
    float leaves=1.-smoothstep(.048-blur,.063+blur,length(plant*vec2(1.,.764)));
    leaves=max(leaves,1.-smoothstep(.029-blur,.053+blur,length(plant-vec2(.058,-.038))));
    color=mix(color,vec3(.084,.276,.068),leaves);
    color=mix(color,vec3(.299,.131,.061),rectangle(plant-vec2(.012,-.095),vec2(.076,.053),blur));
  }
  return color;
}

vec3 homes(vec3 reflectance,float rim){
  vec2 cellPos=vUv*vec2(64.,8.);
  vec2 cell=clamp(floor(cellPos),vec2(0.),vec2(63.,7.));
  float span=length(fwidth(cellPos));
  vec2 uv=cellPos-cell;
  float inner=step(1.5,abs(vPart.y)),right=step(.5,vPart.y);
  float family=cell.y*256.+4.*cell.x+2.*inner+right;
  float occupied=1.-step(uManifest.x,family);
  float light=occupied*(.359+.641*smoothstep(0.,24.,uManifest.y-family));
  float seed=randomCell(cell+vec2(inner*17.631,right*31.218));
  vec3 tint=mix(vec3(.301,1.091,1.443),vec3(1.811,.832,.249),right);
  tint=mix(tint,vec3(1.421,1.051,.711),pow(seed,3.)*.774);
  vec3 illumination=tint*light*(.418+.821*seed);
  vec2 edge=abs(uv-.5);
  float blur=clamp(span*.266,.002,.279);
  float bevel=1.-smoothstep(.118-blur,.139+blur,length(max(edge-vec2(.298,.251),0.)));
  float pane=1.-smoothstep(.079-blur,.098+blur,length(max(edge-vec2(.298,.251),0.)));
  vec3 frame=vec3(.014,.041,.061)+reflectance*vec3(.093,.116,.144);
  float lip=smoothstep(.41-blur,.453+blur,edge.y);
  float floor=1.-step(.5,mod(cell.y,3.));
  frame=mix(frame,reflectance*vec3(.413,.231,.083),lip*floor);
  frame=mix(frame,reflectance*vec3(.691,.586,.482),bevel*(1.-pane)*.84);
  float canopy=1.-.453*smoothstep(.71,.898,uv.y);
  float dapple=texture2D(uNoise,vLocal.xz*.081+vLocal.y*.061+uTime*.0063).r;
  vec3 glass=reflectance*vec3(.031,.079,.112)*(.523+rim*2.39+.375*dapple);
  vec3 cabin=vec3(.627);
  if(light>0.&&pane>0.&&span<mix(.69,.313,uCoarse)){
    vec3 toward=normalize(vLocalEye);
    vec2 r=normalize(vLocal.xz);
    vec3 tangent=sign(vPart.y)*vec3(r.y,0.,-r.x);
    float facing=max(.021,abs(dot(toward.xz,r)));
    vec2 drift=-vec2((1.497+.372*inner)*dot(toward,tangent),toward.y)/facing;
    cabin=room(uv,drift,seed,blur);
  }
  float sill=rectangle(uv-vec2(.503,.105),vec2(.384,.028),blur);
  frame=mix(frame,reflectance*vec3(.423,.319,.179),sill);
  vec3 detail=mix(frame,cabin*illumination*canopy+glass,pane);
  vec3 distant=frame*.349+glass*.59+illumination*.393;
  return mix(detail,distant,smoothstep(.367,1.41,span));
}

void main(){
  if(vWorld.y < -19.589)discard;
  vec3 view=normalize(uEye-vWorld),normal=normalize(vNormal);
  if(dot(normal,view)<0.)normal=-normal;
  vec3 ray=reflect(-view,normal);
  vec3 sun=uRegion>10.5?uEast:normalize(vec3(.305,.109,-1.));
  float rim=pow(1.-max(0.,dot(normal,view)),3.);
  float spec=max(0.,dot(ray,sun));
  vec3 sky=mix(vec3(.184,.258,.302),vec3(.887,.761,.559),.5+.47*ray.y);
  sky+=vec3(1.388,.836,.462)*(pow(spec,8.)+.922*pow(spec,117.));
  float light=.447+max(0.,dot(sun,normal));
  vec3 c;
  float kind=vPart.x;
  if(kind>6.5&&kind<7.5){
    c=homes(sky,rim);
  }else if(kind>7.5&&kind<8.5){
    c=monitor();
  }else if(kind>3.5&&kind<5.5){
    c=(kind<4.5?vec3(1.773,.814,.212):vec3(.123,.851,1.342))*(.443+.557*uManifest.z);
  }else{
    vec2 uv=vLocal.xz+vLocal.y*vec2(.793,.469);
    vec3 grain=texture2D(uNoise,uv*.209).rgb;
    vec2 tile=abs(fract(uv*vec2(1.614,2.45))-.5);
    float edge=smoothstep(.46,.493,max(tile.x,tile.y))*(1.-smoothstep(.19,.791,length(fwidth(uv))));
    vec3 albedo=kind<.5?vec3(.026,.059,.093):kind<1.5?vec3(.859,.841,.707):
                kind<2.5?vec3(.941,.514,.158):kind<3.5?vec3(.177,.289,.373):vec3(.127,.197,.241);
    c=albedo*(sky*(.45+rim*.679)+vec3(.941,.835,.764)*light*.513);
    c*=.821+.295*grain.g+.046*grain.b-.31*edge;
    if(kind>8.5){
      float moss=texture2D(uNoise,uv*.931).g;
      c=mix(vec3(.021,.089,.078),vec3(.372,.511,.118),grain.r*moss)*(.44+light);
      c+=vec3(1.,.721,.228)*smoothstep(.78,.911,grain.g*moss);
    }
  }
  c*=.54+.46*smoothstep(-19.6,-18.559,vWorld.y);
  if(uRegion>10.5){
    if(kind<3.5||kind>8.5)
      c*=mix(vec3(.23,.287,.467),vec3(1.04,.857,.764),uMorning);
    float m=1.-exp(-length(uEye-vWorld)*.00179);
    c=mix(c,mix(vec3(.057,.047,.112),vec3(.676,.392,.24),uMorning),m);
  }
  gl_FragColor=vec4(c,1.);
}

