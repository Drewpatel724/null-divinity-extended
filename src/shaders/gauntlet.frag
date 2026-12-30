precision highp float;
varying vec3 vPoint,vNormal,vPiece,vAxis;
varying vec2 vTex;
varying vec4 vBody,vPaint,vChart;
uniform vec3 uEye,uSun,uHole,uStorm;
uniform vec3 uSocket,uSight,uPractical,uPracticalRGB;
uniform vec4 uDigits[5];
uniform float uBank,uGun;
uniform float uNow,uAge,uInterval,uGrip,uShot,uPower,uFlash,uWake,uThunder,uCoarse;
uniform float uRegion,uHeat,handed,uRadius,uLife,uMorning;
uniform vec3 uEast,uLocalSun,uLocalKey,uLocalRim;
uniform float uWater;
uniform mat3 uLook;
uniform sampler2D uAtlas,uAlloy,uStars,uNoise,uScreen,uCaustic;
uniform highp sampler2D uRange;
uniform vec2 uClip,uTexel,uFocal;
uniform vec2 uCuffSweep;
uniform float uTrace,uTime;
const float tau=6.2831853;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float shine(float t,float w){return exp2(-w*abs(t));}
float stroke(float t,float w){
  float dx=max(fwidth(t)*.6,.0001);
  return 1.-smoothstep(w-dx,w+dx,abs(t));
}
float rulings(float t,float w){
  float d=abs(fract(t+.5)-.5);
  float dx=max(fwidth(t)*.64,.0001);
  return (1.-smoothstep(w-dx,w+dx,d))*(1.-smoothstep(.17,.68,dx));
}
// Millimetre-scale tool marks must disappear rather than becoming grey
// bands at arm's length. Integrate the slot over its screen footprint.
float cut(float d,float width){
  float px=max(.025,.5*fwidth(d));
  return sat((min(d+px,width)-max(d-px,-width))*.5/px);
}
vec3 safe(vec3 x){return x*inversesqrt(max(dot(x,x),.000001));}
vec3 accent(){
  return uAge<.5?vec3(1.,.61,.16):uAge<1.5?vec3(.034,.652,1.):vec3(.51,.15,1.);
}
// Derive the surface slope in millimetres from part-space differentials.
// The tangent basis also reflects correctly in the left-hand assembly.
vec3 brushed(vec3 normal,vec2 slope,vec3 dx,vec3 dy,vec2 s,vec2 t){
  vec3 v=cross(dy,normal),u=cross(normal,dx);
  vec3 axisX=v*s.x+u*t.x,axisY=v*s.y+u*t.y;
  float d=max(dot(axisX,axisX),dot(axisY,axisY));
  return safe(normal+(slope.x*axisX+slope.y*axisY)*inversesqrt(max(1.e-14,d)));
}
// Trace from the actual plated surface, in metres, into this frame's
// resolved depth. Outside the tracked view the existing probe takes over.
// The aperture expands with the longitudinal roughness of the finger.
vec4 screenLight(vec3 dir,float rough){
  if(uTrace<.5||dir.z>-.012)return vec4(0.);
  vec3 start=.001*vPoint;
  vec2 uv=vec2(0.);
  float hit=0.,reach=.38;
  for(int i=0;i<10;i++){
    vec3 a=start+dir*reach;
    uv=.5-.5*a.xy/(min(a.z,-.0001)*uFocal);
    if(any(greaterThan(abs(uv-.5),vec2(.5))))return vec4(0.);
    float z=textureLod(uRange,uv,0.).r;
    float distance=uClip.x*uClip.y/max(.0001,uClip.y+(uClip.x-uClip.y)*z);
    if(distance<=-a.z){
      float fraction=clamp((-distance-start.z)/min(-.0001,dir.z),.1,reach);
      a=start+dir*fraction;
      uv=.5-.5*a.xy/(min(a.z,-.0001)*uFocal);
      hit=1.;break;
    }
    reach*=2.81;
  }
  float boundary=.5-max(abs(uv.x-.5),abs(uv.y-.5));
  float confidence=smoothstep(.001,.105,boundary)*(.69+.31*hit);
  vec2 width=vec2(1.34,1.42)*uTexel*(.46+3.74*rough);
  vec3 sum=textureLod(uScreen,uv,0.).rgb*2.;
  sum+=textureLod(uScreen,uv+width,0.).rgb+textureLod(uScreen,uv-width,0.).rgb;
  sum+=textureLod(uScreen,uv+vec2(width.x,-width.y),0.).rgb+textureLod(uScreen,uv+vec2(-width.x,width.y),0.).rgb;
  return vec4(min(vec3(5.4),sum*.166667),confidence);
}
void sources(out vec3 S,out vec3 B,out vec3 hot,out vec3 rim){
  S=safe(uSun-uEye);B=safe(uHole-uEye);
  hot=uAge>1.5?vec3(.25,.48,1.):vec3(1.,.46,.153);
  rim=uAge<.5?vec3(.55,.8,1.):uAge<1.5?vec3(.12,.51,1.):vec3(.53,.22,1.);
  if(uRegion>.5&&uRegion<1.5){
    S=safe(vec3(-.64,.19,-.88));B=safe(vec3(.41,-.74,.05));hot=vec3(1.1,.69,.36);rim=vec3(.064,.54,.92);
  }else if(uRegion>1.5&&uRegion<2.5){
    S=safe(vec3(.45,.24,-1.));B=safe(vec3(-.56,.29,-.45));hot=vec3(.48,.76,1.);rim=vec3(.29,.52,1.);
  }else if(uRegion>2.5&&uRegion<3.5){
    S=safe(vec3(-.2,.42,-1.));B=safe(vec3(.15,.174,-1.));hot=vec3(.97,.59,.31);rim=vec3(.47,.78,.93);
  }else if(uRegion>3.5&&uRegion<4.5){
    S=safe(vec3(-.74,.39,-1.));B=safe(vec3(.18,.8,.57));hot=vec3(1.,.57,.32);rim=vec3(.18,.69,1.12);
  }else if(uRegion>4.5&&uRegion<5.5){
    S=safe(vec3(-.73,.31,-.64));B=safe(vec3(.69,-.12,.74));hot=vec3(1.,.81,.58);rim=vec3(.33,.92,.89);
  }else if(uRegion>5.5){
    S=safe(vec3(-.42,-.28,-.85));B=safe(vec3(.81,.27,.17));hot=vec3(1.15,.46,.115);rim=vec3(.28,.63,1.16);
  }
  if(uInterval>.5){S=safe(vec3(.14,.084,-1.));B=safe(vec3(-.5,.15,-.8));hot=vec3(1.,.72,.4);rim=vec3(.41,.81,1.);}
}
void main(){
  vec3 n=safe(vNormal);
  vec3 view=safe(-vPoint);
  vec3 ray=uLook*(-view);
  vec3 S,B,hot,rim;
  sources(S,B,hot,rim);
  if(uRegion>7.5&&uRegion<10.5||uRegion>11.5){
    S=uLocalSun;
    B=normalize(vec3(-S.x,.14,-S.z));
    hot=uLocalKey;rim=uLocalRim;
  }
  if(uRegion>6.5&&uRegion<7.5){
    S=uPractical;
    hot=vec3(1.47,.786,.333);
    rim=vec3(.36,.59,.746);
  }
  if(uRegion>10.5&&uRegion<11.5){
    S=uEast; B=normalize(vec3(.45,.26,.87));
    hot=mix(vec3(.1,.14,.35),vec3(2.43,.99,.29),uMorning);
    rim=mix(vec3(.13,.26,.51),vec3(.68,.59,.57),uMorning);
  }
  float id=floor(vPaint.x+.5);
  float j=floor(vBody.w+.5);
  float seed=vPaint.y;
  vec3 tint=accent();
  float right=step(.01,handed);
  float action=mix(max(uGrip,uBank*.045),uShot,right);
  float heating=uHeat*right;
  float focus=sat(.48*action+.64*uPower+.51*uFlash);
  float start=mix(-168.,249.,smoothstep(.04,.966,uWake));
  float palm=1.-step(.5,j);
  float halo=step(15.5,j);
  float finger=1.-palm-halo;
  float route=vChart.w;
  float reading=smoothstep(0.,.63,uCuffSweep.x);
  float accepted=step(.001,uCuffSweep.y)*smoothstep(-.24,.19,uCuffSweep.x-uCuffSweep.y);
  vec3 registerLight=mix(vec3(.025,.62,1.67),vec3(1.78,.72,.071),accepted);
  float conductor=reading*(1.-right)*palm*smoothstep(26.,39.,vBody.z)*
    (1.-smoothstep(-36.,-9.,route))*(1.-smoothstep(136.,189.,abs(route)));
  float wake=smoothstep(-13.,20.,start-route);
  float moving=route*.0067-uNow*(.52+.43*focus);
  float shock=shine(fract(moving+.5)-.5,18.);
  float surge=shine(start-route,.098)*smoothstep(.02,.18,uWake)*(1.-smoothstep(.9,1.,uWake));
  float roll=.16+.84*shock;
  vec2 uv=vTex*.0161;
  vec2 da=dFdx(uv),db=dFdy(uv);
  vec3 dx=dFdx(vPoint),dy=dFdy(vPoint);
  if((id>=5.&&id<=10.)||id==16.){
    vec3 bulb=id==5.?vec3(.021,1.26,2.02):id==6.?vec3(2.38,.66,.067):id==7.?vec3(2.44,2.17,1.84):tint*2.31;
    float crest=1.-smoothstep(.09,.46,abs(vPiece.x));
    float energy=(.59+.78*focus+.39*uShot+.41*uFlash)*(.049+.951*wake);
    energy*=vPaint.z*(.79+.18*seed)*(1.+surge);
    float sheath=(.65+.35*crest)*(.86+.63*roll);
    bulb=mix(bulb,registerLight*1.45,conductor);
    // The optical guide sits behind an anodized retaining collar. Leave
    // a hotter filament inside the glass and shade the two abutments.
    if(finger>.5){
      sheath*=.63+.49*crest;
      sheath*=1.-.52*smoothstep(.32,.5,abs(vPiece.y));
    }
    bulb=mix(bulb,vec3(2.81,.892,.132),heating*.76);
    bulb=mix(bulb,vec3(1.6,1.73,2.13),shock*.37*crest);
    if(uRegion>10.5&&uRegion<11.5)bulb=mix(bulb*.65,vec3(.37,.14,.041),uLife);
    gl_FragColor=vec4(bulb*energy*sheath,1.);
    return;
  }
  bool dark=id==0.||id==14.;
  bool gold=id==2.||id==12.||id==22.;
  bool rubber=id==19.||id==3.;
  bool glass=id==20.;
  vec3 color=vec3(.27,.341,.409);
  if(id==0.)color=vec3(.025,.033,.043);
  if(id==14.)color=vec3(.078,.102,.141);
  if(gold)color=id==2.?vec3(.967,.548,.179):vec3(.714,.312,.107);
  if(glass)color=vec3(.019,.106,.154);
  if(rubber)color=id==3.?vec3(.102,.125,.147):vec3(.061,.074,.093);
  float polish=gold?.82:glass?.97:rubber?.16:dark?.49:.72;
  float rough=glass?.18:rubber?.82:gold?.29:dark?.46:.37;
  float ao=vPaint.w;
  vec3 local=abs(vPiece);
  float strip=smoothstep(.24,.464,local.x)*smoothstep(.27,.472,local.z);
  float end=smoothstep(.389,.49,local.y)*smoothstep(.24,.48,local.z);
  float edge=sat(strip+end);
  float back=smoothstep(.14,.38,vPiece.z);
  float tendon=id==22.?1.:0.;
  float grain=.5;
  float abrasion=.0,patina=.0;
  if(uCoarse<.5){
    vec4 etched=textureGrad(uAlloy,uv,da,db);
    vec4 brushedMetal=textureGrad(uAlloy,uv.yx*vec2(1.32,6.17)+.51,da.yx*vec2(1.32,6.17),db.yx*vec2(1.32,6.17));
    vec2 wear=textureGrad(uNoise,uv*.84,da*.84,db*.84).rg;
    // Directional marks along the travel of the runners. Vary the phase
    // per bone and hand so matched components do not wear identically.
    vec2 mill=vec2(6.41,.79);
    vec2 tool=textureGrad(uNoise,uv*mill+vec2(j*.151,handed*.17),da*mill,db*mill).rg;
    abrasion=smoothstep(.16,.79,tool.x*.63+wear.y*.48);
    patina=smoothstep(.34,.73,wear.x*.71+tool.y*.41);
    grain=brushedMetal.b;
    float scars=textureGrad(uAtlas,uv*vec2(.96,.42),da*vec2(.96,.42),db*vec2(.96,.42)).r;
    vec2 slope=etched.rg*2.-1.+(brushedMetal.gr*2.-1.)*.48;
    float textureScale=glass?.023:rubber?.22:.184;
    n=brushed(n,slope*textureScale,dx,dy,da,db);
    ao*=clamp(.43+.44*etched.b+.24*grain,.37,1.09);
    rough=clamp(rough+.16*(etched.a-.46)+.18*(wear.y-.47),.135,.89);
    float chip=smoothstep(.38,.8,wear.x+.13*grain)*edge;
    if(!rubber&&!glass&&!gold){
      color=mix(color,vec3(.59,.552,.461),.44*chip);
      polish+=chip*.14;
    }
    if(!glass)color*=.47+.34*wear.x+.28*grain+.38*scars;
    if(!rubber&&!glass)color=mix(color,vec3(.73,.559,.331),chip*sq(scars)*.53);
  }
  // Graduations around both induction coils and a fine gauge line cut
  // into the crown of each phalanx. All marks are fixed to the component.
  float counter=0.;
  float r=0.,localLight=0.,clip=0.,channel=0.,groove=0.,knuckle=0.,tag=0.,rimTick=0.;
  if(palm>.5){
    vec2 dial=vBody.xy-vec2(-1.,50.);
    if(vBody.z<0.)dial=(vBody.xy-vec2(-2.,48.))*1.71;
    r=length(dial);
    float spin=atan(dial.y,dial.x)/tau;
    float ring=stroke(r-21.,.27)+.53*stroke(r-17.,.25);
    float ticks=rulings(spin*56.,.116)*stroke(r-20.26,.79);
    if(uBank>0.&&handed<0.&&vBody.z>12.){
      // Nine illuminated brass segments count the stored rounds in this age.
      float segment=fract(spin+.75)*9.;
      counter=(1.-step(uBank,segment))*stroke(r-21.,1.63)*stroke(fract(segment)-.5,.346);
    }
    rimTick=stroke(r-23.,.36)*rulings(spin*16.,.191);
    color*=1.-sat(.51*ring+.81*ticks+.39*rimTick)*.73;
    color=mix(color,vec3(.88,.7,.391),sat(ticks+ring)*.39);
    // Induction tracks descend around the bezel onto the wrist and
    // continue under each metacarpal strike plate.
    float dorsal=smoothstep(13.,19.,vBody.z);
    vec2 rail=vec2(abs(vBody.x),vBody.y);
    float arc=rail.x-25.-5.*sin(.037*(rail.y-22.));
    channel=stroke(arc,.92)*stroke(rail.y-47.,28.)*dorsal;
    knuckle=stroke(abs(vPiece.x)-.27,.031)*stroke(vPiece.y-.08,.22)*back*dorsal*smoothstep(71.,81.,vBody.y);
    color*=1.-.49*channel;
    color+=vec3(.38,.228,.116)*(channel+.61*knuckle);
    float bracer=stroke(rail.y+77.,54.)*smoothstep(23.,37.,vBody.z);
    groove=stroke(rail.x+.097*rail.y-11.,1.9)*bracer;
    color*=1.-.69*groove;
    if(uCoarse<.5){
      float vents=rulings(rail.y*.21+.084*rail.x,.173)*stroke(arc-3.1,2.1)*stroke(rail.y-57.,17.)*dorsal;
      color*=1.-.58*vents;
      float embossed=stroke(rail.x+.097*rail.y-7.,.56)*bracer;
      color+=vec3(.224,.192,.151)*embossed;
      // A split pressure jacket rides under the rails, with a gasket
      // at either end. Localized scratches collect where the bezel,
      // clamp screws and linear slide bear against the oxidized skin.
      float sidewall=smoothstep(16.,32.,vBody.z)*(1.-smoothstep(-21.,-13.,rail.y));
      float jacket=sidewall*(1.-smoothstep(242.,258.,-rail.y))*
        (1.-smoothstep(35.,43.,rail.x))*(dark?1.:.0);
      float bezel=length(vec2(rail.x,rail.y+84.));
      float seat=length(rail-vec2(31.,-161.));
      float liner=abs(rail.x+.05*rail.y-17.5);
      float gasket=min(abs(rail.y+142.+.34*rail.x),abs(rail.y+31.-.15*rail.x));
      float chamfer=min(gasket,liner);
      float cutout=cut(chamfer,.61)*jacket;
      float burnish=cut(chamfer-1.16,.33)*jacket;
      float land=shine(chamfer,.39)*jacket;
      float collar=(1.-right)*shine(bezel-38.,.295)*jacket;
      float pin=shine(seat-4.96,.67)*jacket;
      float contact=shine(r-27.3,.32)*dorsal*(1.-smoothstep(21.,29.,vBody.z));
      float scuff=sat((land+.63*collar+pin+.51*contact)*(.18+.95*abrasion)+burnish*.85);
      if(!glass&&!rubber&&!gold){
        float run=shine(rail.x+.052*rail.y-17.35,.166);
        float crossing=shine(rail.y+145.,.083);
        float scraper=cut(rail.x+.079*rail.y-10.23,.37)*cut(rail.y+147.,21.);
        scraper+=cut(rail.x-.23*rail.y-12.55,.25)*cut(rail.y+37.,7.3);
        float grind=jacket*sat(scraper*.87+.48*max(run,crossing)*sq(abrasion));
        scuff=sat(scuff+grind);
        color=mix(color,vec3(.425,.427,.392),.76*scuff);
        color*=1.-.57*patina*jacket*(1.-scuff);
        rough=mix(rough,.196,scuff);
        polish=mix(polish,.88,scuff);
      }
      ao*=1.-.68*cutout;
      ao*=1.-.57*sat(collar+pin+contact);
      // Relieve the broad back plate round the two sprung couplers.
      vec2 port=rail-(rail.y< -88.?vec2(9.4,-141.):vec2(6.7,-37.));
      float radius=length(port);
      ao*=1.-.57*jacket*cut(radius-3.07,.98);
      color=mix(color,vec3(.461,.357,.171),jacket*cut(radius-4.11,.41)*abrasion);
      float vent=rulings((rail.y-.23*rail.x)*.258,.184)*cut(rail.x-6.45,3.86)*cut(rail.y+26.,5.71);
      color*=1.-.76*vent*sidewall;
    }
    localLight=shine(r-13.,.166)+.53*shine(r,.12);
    ao*=1.-stroke(r-25.3,2.1)*.43;
    ao*=1.-.42*stroke(vBody.y-4.,11.)*stroke(vBody.z-13.,6.);
  }else if(finger>.5){
    vec2 cabs=abs(vChart.xy);
    float crown=smoothstep(.37,.51,vChart.z)*(1.-tendon);
    float socketD=length((vec2(cabs.x,abs(vChart.y-.5))-vec2(.243,.262))*vec2(1.,1.59));
    clip=stroke(socketD,.082)*crown;
    float rimBolt=stroke(socketD-.051,.016)*crown;
    color=mix(color,vec3(.033,.047,.074),clip*.79);
    if(uCoarse>.5){
      float pin=smoothstep(.368,.489,cabs.x);
      float bolt=stroke(length(vBody.yz)*.057-.217,.061);
      float band=stroke(vChart.y-.217,.021)*(1.-crown);
      float hinge=sat(pin*bolt+band);
      color=mix(color,vec3(.792,.381,.093),hinge);
      polish+=.44*hinge;
    }else{
      float scale=stroke(cabs.x-.337,.014)*stroke(vChart.y-.513,.181);
      float indexLine=stroke(vChart.y-.747,.015)*stroke(vChart.x,.107);
      float field=stroke(vChart.y-.393,.107)*stroke(cabs.x-.234,.046);
      tag=rulings((vChart.y+vChart.x*.135)*17.,.17)*field*crown;
      float caution=stroke(vChart.y-.323-abs(vChart.x)*.32,.015)*stroke(vChart.x,.174);
      float corner=stroke(cabs.x-.351,.028)*stroke(vChart.y-.761,.093);
      color*=1.-sat(crown*(.51*scale+.44*indexLine+.53*caution)+.56*tag)*.73;
      rimBolt+=.77*corner*crown;
      float washer=shine(socketD-.078,32.)*crown;
      float travel=shine(cabs.x-.311,22.)*crown;
      float exposed=(washer+.62*travel)*(.17+.83*abrasion);
      if(!rubber&&!gold){
        color=mix(color,vec3(.482,.484,.432),sat(.84*exposed));
        rough=mix(rough,.196,sat(exposed));
        polish=mix(polish,.88,sat(exposed));
      }
      ao*=1.-.48*washer*(1.-exposed);
      ao*=1.-.34*shine(cabs.x-.15,22.)*crown;
    }
    color=mix(color,vec3(.891,.557,.212),sat(rimBolt*.93));
    if(id==22.)color*=.74+.26*cos((vTex.x+vTex.y)*2.73);
    localLight=shine(vBody.x,.289)*smoothstep(.0,7.,vBody.z);
    ao*=1.-smoothstep(.14,.43,abs(vPiece.y))*.136*action;
    ao*=1.-.36*clip;
  }
  if(rubber){
    float ribs=rulings(vTex.y*.74+sin(vTex.x*.83)*.22,.137);
    color*=1.13-.24*ribs;
    if(uCoarse<.5){
      float knit=rulings(vTex.x*.53,.15);
      float print=length((vPiece.xy-vec2(.02,.103))*vec2(1.18,.77));
      float pad=rulings(print*9.16,.18)*stroke(vPiece.x,.33)*stroke(vPiece.y,.36);
      float lift=stroke(abs(vPiece.x)-.334,.021)*stroke(vPiece.y,.279);
      color*=1.-.19*knit-.48*pad;
      color+=vec3(.043,.051,.058)*pad+vec3(.28,.218,.151)*lift;
      if(id==3.){
        float stamp=stroke(vPiece.y+.249,.021)*stroke(vPiece.x,.162);
        color*=1.-.61*stroke(print-.327,.024);
        color+=vec3(.629,.393,.117)*stamp;
      }
    }
  }
  vec3 N=safe(uLook*n);
  float ndv=sat(dot(view,n));
  vec3 reflection=reflect(ray,N);
  float grazing=sq(1.-ndv);
  float facing=sat(dot(N,S));
  float key=sat(dot(reflection,S));
  float bounce=sat(dot(reflection,B));
  vec3 broad=vec3(.047,.091,.153)*(.86+.37*N.y);
  broad+=hot*(.17+.91*facing);
  broad+=vec3(.357,.347,.381)*sat(dot(N,B));
  broad+=vec3(.15,.236,.329)*sat(.39+n.y);
  vec3 env=vec3(.033,.051,.092);
  env+=hot*(pow(key,15.)*.56+pow(key,93.)*2.81);
  env+=mix(hot,rim,.41)*(pow(bounce,18.)*.87+pow(bounce,73.)*1.82);
  env+=rim*(.77*shine(reflection.y+.143,13.)+.21*shine(reflection.y-.62,8.));
  env+=vec3(.692,.784,1.)*shine(abs(reflection.y)-.489,18.)*1.21;
  env+=vec3(.66,.84,.99)*pow(sat(dot(reflection,vec3(.64,.64,.42))),21.)*1.29;
  env+=vec3(.53,.619,.77)*pow(sat(dot(reflection,vec3(-.76,.4,.51))),17.)*.73;
  env+=vec3(.69,.831,.97)*shine(abs(reflection.x)-.935,47.)*1.71;
  if(uCoarse<.5){
    vec3 halfV=safe(S-ray);
    // The machined grain follows the finger. Its roughness broadens the
    // glint across the cut, with a clear dielectric coat on exposed steel.
    vec3 tangent=vAxis-n*dot(n,vAxis);
    if(dot(tangent,tangent)<.002)tangent=cross(n,abs(n.y)>.81?vec3(1.,0.,0.):vec3(0.,1.,0.));
    vec3 axis=safe(tangent);
    vec3 T=uLook*axis;
    vec3 U=cross(N,T);
    float cosine=sat(dot(halfV,N));
    float spread=max(.009,rough*rough);
    float along=.049+.78*spread,across=.096+spread*1.19;
    float lobe=sq(dot(T,halfV)/along)+sq(dot(U,halfV)/across)+sq(cosine);
    float d=1./max(.0001,along*across*lobe*lobe);
    float eta=1.47;
    float ct=sqrt(max(.0,1.-(1.-ndv*ndv)/(eta*eta)));
    float rs=sq((ndv-eta*ct)/(ndv+eta*ct));
    float rp=sq((eta*ndv-ct)/(eta*ndv+ct));
    float plane=sq(dot(safe(cross(view,n)),axis));
    float polar=mix(rp,rs,.25+.5*plane);
    vec2 st=vec2(.5+atan(reflection.x,-reflection.z)/tau,.5+asin(clamp(reflection.y,-1.,1.))*2./tau);
    vec3 stars=textureLod(uStars,st,2.+rough*4.).rgb;
    env+=stars*stars*1.37+hot*facing*min(4.7,d*(.049+polar));
    if(uRegion<.5&&uInterval<.5){
      float span=min(.94,uRadius/max(uRadius,length(uHole-uEye)));
      float offset=length(B-reflection);
      float disk=dot(reflection-B,safe(vec3(-.2,1.,.135)));
      float width=.015+.091*rough;
      float orbit=.81*shine(offset-span,1.3/width)+shine(disk,1.38/width)*exp2(-2.9*offset);
      env+=hot*orbit*(.73+1.31*polar);
    }
    if(uRegion>11.5)env=orbitalLight(reflection,rough,env);
    if(uTrace>.5&&polish>.14&&!rubber){
      vec4 scene=screenLight(reflect(-view,n),rough);
      float amount=scene.a*(.67-.41*rough)*(.51+.56*polish);
      env=mix(env,env*.29+scene.rgb*(1.42+.46*grazing),amount);
    }
    env*=1.21-.63*rough+.21*polar;
  }
  // Solid-angle visibility of the other knuckles. The palm, finger
  // plates, dial mount and tendon bed respond to the animated hand,
  // without using stale screen depth from the preceding frame.
  float shade=0.,occlusion=0.,blocked=0.;
  vec3 lamp=transpose(uLook)*S;
  vec3 outgoing=reflect(-view,n);
  if(uCoarse<.5){
    for(int k=0;k<5;k++){
      if(abs(j-(2.+3.*float(k)))<1.1)continue;
      vec3 delta=uDigits[k].xyz-vPoint;
      float inv=inversesqrt(max(.01,dot(delta,delta)));
      vec3 aim=delta*inv;
      float arc=min(.985,inv*uDigits[k].w);
      float cosine=sat(dot(aim,n)+.32*arc);
      occlusion+=arc*arc*cosine;
      float cone=length(aim-lamp);
      shade=max(shade,(1.-smoothstep(max(0.,arc-.21),arc+.22,cone))*smoothstep(.03,.21,arc));
      // A bright strip in the sky should disappear behind a knuckle
      // when its reflection is occluded by the closing hand.
      float lobe=.061+.53*rough*rough;
      blocked=max(blocked,(1.-smoothstep(arc-lobe,arc+lobe,length(aim-outgoing)))*smoothstep(.035,lobe+.15,arc));
    }
  }
  ao*=max(.31,1.-.86*occlusion);
  // Replace part of the cool studio fill with a broad, rough reflection
  // of the luminous half of the actual sky. No CPU readback.
  if(uRegion>7.5&&uRegion<8.5){
    // The inner vault sees the underside of the sea, even from dry air.
    hot=mix(hot,vec3(.22,.81,1.05),.69+.17*uWater);
    broad=mix(broad,broad*vec3(.43,.94,1.09),.82);
  }
  float wrap=sat((dot(N,S)+.31)*.77);
  float split=1.-.72*shade;
  vec3 keyColour=hot/max(.15,max(hot.r,max(hot.g,hot.b)));
  vec3 irradiance=hot*(wrap*wrap+.056);
  vec3 steelLight=mix(vec3(1.),keyColour,.84);
  if(uRegion>11.5&&uOrbitalLevels>1.&&uCoarse<.5){
    vec3 direct=orbitalLight(safe(.56*N+.44*S),.968,vec3(0.));
    vec3 indirect=orbitalLight(N,.994,vec3(0.));
    irradiance+=min(vec3(2.5),direct*(.27+.95*wrap)+indirect*.69);
  }
  float onArm=1.-.54*right*step(11.5,uRegion);
  vec3 nearSource=uPracticalRGB*onArm;
  vec3 practical=nearSource*(.049+.68*sat(dot(N,uPractical)));
  float glint=pow(sat(dot(reflection,uPractical)),mix(63.,4.,rough));
  vec3 source=irradiance*.74+practical;
  source*=1./(1.+.186*max(source.r,max(source.g,source.b)));
  float style=uRegion>6.5?1.:.76;
  vec3 silver=vec3(.069,.09,.13)+.19*rim*sat(N.y+.19);
  vec3 sky=env*(.39+.26*steelLight)*(.59+.41*split)*(1.-.82*blocked);
  sky+=split*(.46*source+nearSource*glint*1.18);
  sky+=split*hot*(.11+.87*pow(key,5.))*(.41+.56*wrap);
  sky+=grazing*(.16+1.27*wrap)*hot*split*mix(.42,.95,polish);
  broad=mix(broad,.26*broad+silver+source*1.26*split,style);
  env=mix(env,sky,style);
  if(uRegion>11.5&&uOrbitalLevels>1.&&uCoarse<.5){
    // The illuminated annulus subtends a large solid angle. Sample its
    // coarsest available lobe at the horizon of the surface. This carries
    // its current colour onto back-facing and grazing instrument edges.
    vec3 edgeRay=safe(S-N*min(.0,dot(N,S))+.17*N);
    vec3 ring=orbitalLight(edgeRay,.949,vec3(.0));
    vec3 bounceLight=min(ring,vec3(1.93))*(.05+.48*grazing+.39*wrap)*split;
    broad+=bounceLight*.83;
    env+=bounceLight*(.73+.37*edge)*(1.-blocked);
  }
  // Sample the part of the light field directly behind the silhouette.
  // The bright horizon can graze bevels on the back of the hand even
  // when its reflection misses the field of view. Suppress hot outliers
  // such as the momentary flash during separation.
  if(uTrace>.5&&uCoarse<.5){
    vec2 behind=clamp(.5-.5*vPoint.xy/(min(vPoint.z,-1.)*uFocal),vec2(.004),vec2(.996));
    vec3 haloLight=textureLod(uScreen,behind,0.).rgb;
    haloLight*=1./(1.+.56*max(haloLight.r,max(haloLight.g,haloLight.b)));
    float rolloff=grazing*(.31+.69*edge)*split*(1.-blocked);
    env+=haloLight*rolloff*(1.7-.91*rough);
    broad+=haloLight*(.12+.63*rolloff);
  }
  float lit=.12+focus*.88+.19*action+.18*heating;
  vec3 fieldColor=mix(tint,vec3(1.,.49,.17),heating*.84);
  broad+=fieldColor*(.054+lit*.69)*(.46+.54*n.y);
  broad+=fieldColor*(.29+.48*action)*localLight*wake;
  broad+=vec3(.93,.32,.094)*heating*(.11+.51*sq(.5+.5*n.y));
  float metal=polish*(1.-.26*rough);
  float cavity=clamp(ao*(.78+.34*seed),.14,1.);
  vec3 c=(color*broad*(.61-.16*metal)+env*(color*.94+vec3(.023))*metal)*cavity;
  float wire=sat(shine(abs(vBody.x)+vBody.y*.048-17.63,.32)+.42*shine(length(vec2(vBody.x,vBody.y+84.))-39.,.4));
  c+=registerLight*conductor*wire*(.119+.29*grazing)*cavity;
  // Dielectric edge clearcoat reflects the source colour even on a
  // dark substrate. The raised lip receives more of the grazing light.
  c+=split*cavity*(hot*wrap+practical)*(.014+.248*grazing+.067*edge)*(.36+.74*polish);
  if(uRegion>7.5&&uRegion<8.5)c*=vec3(.69-.31*uWater,.98,1.04);
  c+=grazing*(.038+.074*polish)*(rim*.81+hot*pow(sat(dot(ray,S)),9.)+vec3(.23,.32,.419))*cavity;
  c+=fieldColor*wake*shock*tendon*(.19+.69*focus);
  c+=fieldColor*wake*(.041+roll*.31+action*.13)*(channel+.31*groove);
  c+=mix(fieldColor,vec3(.931,.678,.256),.64)*knuckle*.34;
  c+=fieldColor*sq(roll)*tag*.49;
  c+=fieldColor*.18*rimTick*wake;
  if(id==3.)c+=fieldColor*(.09+.27*shock)*stroke(vPiece.y+.249,.019)*stroke(vPiece.x,.13);
  c+=fieldColor*localLight*lit*.064*wake;
  c+=fieldColor*surge*(.21+.59*localLight+.81*tendon);
  c+=mix(rim,hot,.4)*edge*(.018+.09*grain)*metal;
  c+=counter*vec3(3.46,1.28,.33);
  if(action>.025){
    vec3 line=uSight-uSocket;
    float distanceAlong=sat(dot(vPoint-uSocket,line)/max(.01,dot(line,line)));
    vec3 nearest=uSocket+line*distanceAlong;
    vec3 toward=nearest-vPoint;
    vec3 beam=mix(vec3(.093,.57,1.39),vec3(1.61,.53,.118),uGun*right);
    float specular=pow(sat(dot(safe(view+safe(toward)),n)),mix(38.,9.,rough));
    float beamLight=(.13+.66*sat(dot(n,safe(toward)))+1.76*specular*polish)/(1.+.00105*dot(toward,toward));
    c+=beam*sq(action)*beamLight*cavity;
  }
  if(uThunder>.001){
    vec3 d=uStorm-uEye;
    c+=vec3(.13,.47,.85)*uThunder*(.09+.67*sat(dot(N,safe(d))))/(1.+.00037*dot(d,d));
  }
  if(uWater>.001){
    // Project the wave map along the same sun vector as the city.
    vec3 p=uEye+uLook*(vPoint*.001);
    vec2 q=(p.xz-S.xz*(p.y/S.y))*.00481;
    float gain=texture2D(uCaustic,q+vec2(.0081,.003)*uTime).r;
    float ripples=texture2D(uCaustic,q*107.+vec2(-.033,.041)*uTime).r;
    vec3 wet=vec3(.44,.86,.954)+vec3(.079,.667,.801)*sat(dot(N,S))*sq((gain+ripples)*1.56);
    c*=mix(vec3(1.),wet,uWater);
  }
  if(uRegion>10.5&&uRegion<11.5)c=mix(c*.58,c*vec3(1.37,1.07,.84)+vec3(1.,.53,.19)*pow(sat(dot(S,reflect(ray,N))),23.)*.71,uMorning);
  gl_FragColor=vec4(max(vec3(0.),c),1.);
}
