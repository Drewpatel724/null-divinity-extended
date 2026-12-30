precision highp float;
varying vec3 vWorld,vNormal,vObject,vPaint;
varying vec2 vTex;
uniform vec3 uEye,uSun,uHole,uPulseCenter,uPulseColor,uTint,uStorm;
uniform float uTime,uNow,uAge,uInterval,uPulse,uHands,uGrip,uShot,uPower,uFlash,uWake,uThunder,uCoarse;
uniform mat3 uLook;
uniform sampler2D uAtlas,uAlloy,uStars,uNoise;
uniform float uRegion,uHeat,uMorning;
uniform vec3 uEast,uLocalSun,uLocalKey,uLocalRim;
uniform float uWater;

const float TAU=6.2831853;
float sat(float a){return clamp(a,0.,1.);}
float square(float a){return a*a;}
vec3 accent(){
  return uAge<.5?vec3(1.,.62,.19):(uAge<1.5?vec3(.059,.65,1.):vec3(.51,.15,1.));
}
vec3 lightCode(float id){
  if(id==5.)return vec3(.012,1.25,2.1);
  if(id==6.)return vec3(2.4,.79,.09);
  if(id==7.)return vec3(2.3,2.1,1.73);
  if(id==8.)return vec3(2.1,.21,.025);
  if(id==9.)return vec3(.75,.12,2.65);
  if(id==10.)return vec3(2.5,.028,.09);
  if(id==16.)return accent()*2.3;
  if(id==17.)return vec3(1.35,.84,.54);
  return vec3(.32,1.1,1.68);
}
// Measured part-local UV differentials recover a tangent frame even after
// non-uniform scaling, bevels and mirrored assembly of the left glove.
vec3 relief(vec3 normal,vec2 slope,vec3 dx,vec3 dy,vec2 s,vec2 t){
  vec3 v=cross(dy,normal),u=cross(normal,dx);
  vec3 axisX=v*s.x+u*t.x,axisY=v*s.y+u*t.y;
  float d=max(dot(axisX,axisX),dot(axisY,axisY));
  return normalize(normal+(slope.x*axisX+slope.y*axisY)*inversesqrt(max(1.e-14,d)));
}
float distribution(float d,float roughness){
  float a=roughness*roughness;
  float z=1.+(a-1.)*d*d;
  return a/max(.00008,z*z);
}
void main(){
  bool hand=uHands>.5;
  vec3 norm=normalize(vNormal),w=vWorld;
  vec3 eye=hand?-w:uEye-w;
  float dist=length(eye);
  vec3 view=eye/max(.0001,dist);
  vec3 ray=hand?uLook*(-view):-view;
  vec3 N=hand?uLook*norm:norm;
  vec3 S=normalize(uSun-uEye),B=normalize(uHole-uEye);
  if(uInterval>.5){S=normalize(vec3(.14,.084,-1.));B=normalize(vec3(-.5,.15,-.8));}
  if(uRegion>.5&&uRegion<1.5){S=normalize(vec3(-.64,.19,-.88));B=normalize(vec3(.41,-.74,.05));}
  if(uRegion>1.5&&uRegion<2.5){S=normalize(vec3(.45,.24,-1.));B=normalize(vec3(-.56,.29,-.45));}
  if(uRegion>2.5){S=normalize(vec3(-.2,.42,-1.));B=normalize(vec3(.15,.174,-1.));}
  if(uRegion>3.5&&uRegion<4.5){S=normalize(vec3(-.74,.39,-1.));B=normalize(vec3(.18,.8,.57));}
  if(uRegion>4.5&&uRegion<5.5){S=normalize(vec3(-.73,.31,-.64));B=normalize(vec3(.69,-.12,.74));}
  if(uRegion>5.5){S=normalize(vec3(-.42,-.28,-.85));B=normalize(vec3(.81,.27,.17));}
  if(uRegion>10.5&&uRegion<11.5){ S=uEast; B=normalize(vec3(.45,.26,.87)); }
  float sunDot=max(0.,dot(ray,S));
  float toward=pow(sunDot,9.);
  float voidDot=max(0.,dot(ray,B));
  float scatter=pow(voidDot,12.);
  float id=floor(vPaint.r+.5);
  float variance=vPaint.g;
  vec3 tint=accent(),hot=uAge>1.5?vec3(.25,.48,1.):vec3(1.,.46,.153);
  vec3 rim=uAge<.5?vec3(.55,.8,1.):(uAge<1.5?vec3(.12,.51,1.):vec3(.53,.22,1.));
  if(uRegion>.5&&uRegion<1.5){hot=vec3(1.1,.69,.36);rim=vec3(.064,.54,.92);}
  if(uRegion>1.5&&uRegion<2.5){hot=vec3(.48,.76,1.);rim=vec3(.29,.52,1.);}
  if(uRegion>2.5){hot=vec3(.97,.59,.31);rim=vec3(.47,.78,.93);}
  if(uRegion>3.5&&uRegion<4.5){hot=vec3(1.,.57,.32);rim=vec3(.18,.69,1.12);}
  if(uRegion>4.5&&uRegion<5.5){hot=vec3(1.,.81,.58);rim=vec3(.33,.92,.89);}
  if(uRegion>5.5){hot=vec3(1.15,.46,.115);rim=vec3(.28,.63,1.16);}
  if(uRegion>10.5&&uRegion<11.5){
    hot=mix(vec3(.119,.153,.29),vec3(1.75,.881,.367),uMorning);
    rim=mix(vec3(.132,.263,.394),vec3(.611,.678,.674),uMorning);
  }
  if(uInterval>.5){hot=vec3(1.,.72,.4);rim=vec3(.41,.81,1.);}
  if(uRegion>7.5&&uRegion<10.5||uRegion>11.5){
    S=uLocalSun;
    sunDot=max(0.,dot(ray,S));
    toward=pow(sunDot,9.);
    B=normalize(vec3(-S.x,.14,-S.z));
    hot=uLocalKey;rim=uLocalRim;
    scatter=pow(max(0.,dot(ray,B)),12.);
  }
  vec3 sky=vec3(.011,.027,.056)+hot*pow(sunDot,19.)*.094+mix(vec3(.039,.071,.132),hot,.22)*scatter*.11;
  float fog=hand?0.:1.-exp(-dist*.00105);
  vec3 col;
  vec3 dwX=dFdx(w),dwY=dFdy(w);vec2 dtX=dFdx(vTex),dtY=dFdy(vTex);
  if((id>=5.&&id<=10.)||id==16.||id==17.||id==21.){
    float energy=vPaint.b;
    if(hand)energy*=(.84+uPower*.6+uShot*.57+uFlash*.7)*(.046+.954*smoothstep(-.04,.07,uWake-(w.y+391.)*.00246));
    if(id==17.)energy*=.54+.45*sin(uTime*2.6+variance*73.);
    col=lightCode(id)*energy*(hand?1.:.66)*(.85+.2*variance);
    if(hand&&w.x>0.){
      float front=smoothstep(-290.,-110.,w.y)*uHeat;
      col=mix(col,vec3(2.6,1.09,.21)*energy,front*.81);
    }
    fog*=.42;
  }else if(uCoarse>.5&&!hand){
    bool brass=id==2.||id==12.;
    vec3 surface=texture2D(uAtlas,vTex*(id==4.?.0085:.049)).rgb;
    vec3 refl=reflect(ray,N);
    float edge=1.-abs(dot(N,ray));
    float sun=max(0.,dot(refl,S));
    float bounce=max(0.,dot(refl,B));
    vec3 paint=brass?vec3(.94,.53,.162):(id==13.?vec3(.89,.9,.88):vec3(.32,.41,.54));
    if(id==0.||id==3.||id==14.||id==19.)paint*=.41;
    vec3 shine=rim*(.064+.28*square(sat(1.-abs(refl.y+.12)*3.7)));
    shine+=hot*(pow(sun,26.)+pow(bounce,18.)*.69);
    vec3 lit=.032+shine+hot*max(0.,dot(N,S))*.42+vec3(.11,.16,.23)*max(.0,dot(N,B));
    col=lit*paint*(.29+.68*surface.r)+rim*(.064*edge*edge);
    if(id==4.||id==18.)col+=mix(vec3(1.,.63,.24),tint,step(.42,variance))*surface.g*(uAge<.5?2.9:.91);
    col+=tint*surface.b*.42;
  }else{
    bool city=id==4.;
    bool gold=id==2.||id==12.;
    bool black=id==0.||id==19.;
    bool stone=id==15.;
    bool dark=id==14.||id==3.;
    bool white=id==13.;
    float detail=hand?.00465:(city?.0085:.049);
    vec2 uv=vTex*detail;
    vec3 tex=texture2D(uAtlas,uv).rgb;
    float micro=texture2D(uAtlas,uv*4.3).r;
    float panel=tex.r*.83+micro*.32;
    float light=tex.g;
    float line=tex.b;
    // Structural panels have a much larger feature size than small craft.
    // Fade the second normal at its projected footprint before it aliases.
    float surface=hand?1.:1.-smoothstep(22.,city?181.:106.,dist);
    float rough=.45,occlusion=1.;
    if(!stone&&uCoarse<.5&&surface>.001){
      // Sharp milled rebates, matte antislip, countersunk bolt heads and a
      // finer brushed pass. Object-space detail never swims with the eye.
      float scale=hand?.0069:(city?.082:.39);
      vec2 p=vTex*scale;
      vec4 plate=textureGrad(uAlloy,p,dtX*scale,dtY*scale);
      vec4 fine=textureGrad(uAlloy,p.yx*5.63+.27,dtX.yx*scale*5.63,dtY.yx*scale*5.63);
      float footprint=scale*max(length(dtX),length(dtY));
      float resolve=1.-smoothstep(.004,.065,footprint);
      vec2 slope=plate.rg*2.-1.+(fine.gr*2.-1.)*(.19+.24*resolve);
      vec3 raised=relief(norm,slope,dwX,dwY,dtX,dtY);
      norm=normalize(mix(norm,raised,surface*(hand?.31:.51)));
      N=hand?uLook*norm:norm;
      occlusion=mix(1.,clamp(.079+.84*plate.b+.27*fine.b,.12,1.13),surface);
      // Broaden the unresolved specular lobe to conserve its energy
      // when individual ridges are smaller than a raster sample.
      float slopeVar=max(0.,1.-dot(raised,norm))*(1.-resolve);
      float finish=clamp(.049+plate.a*.62+fine.a*.19+.049*(variance-.5),.11,.84);
      rough=mix(rough,sqrt(min(.84,finish*finish+.31*slopeVar)),surface);
    }
    float ndv=abs(dot(N,ray));
    float wrap=sat(.18+.82*dot(N,S));
    vec3 reflection=reflect(ray,N);
    float zen=reflection.y;
    float polished=gold?.76:(id==11.||id==20.?1.:.55);
    if(stone||id==19.)polished=.1;
    float g=1.;
    if(!hand){
      g=.54+panel*.78;
      if(id==3.)g*=.64+.27*sin((vObject.y+.5)*238.);
    }else{
      g=.71+panel*.36;
      if(id==19.)g*=.69+.19*cos(vObject.y*137.)*cos(vObject.x*161.);
    }
    vec3 metal=vec3(.43,.52,.65);
    if(black)metal=vec3(.097,.125,.17);
    if(dark)metal=vec3(.20,.235,.31);
    if(city)metal=vec3(.21,.263,.34);
    if(gold)metal=id==2.?vec3(1.,.565,.178):vec3(.62,.29,.086);
    if(white)metal=vec3(.89,.90,.85);
    if(stone)metal=vec3(.25,.205,.193);
    if(id==11.)metal=vec3(.26,.42,.6);
    if(id==20.)metal=vec3(.035,.108,.137);
    if(!hand&&uAge<.5&&!gold)metal=mix(metal,vec3(.87,.79,.68),.43);
    if(!hand&&uAge>1.5&&!gold)metal*=vec3(.71,.49,.84);
    float occ=(.62+.53*variance)*g*occlusion;
    if(hand&&!gold){metal*=vec3(.59,.58,.56);if(black)metal*=.53;}
    vec2 visibility=hand?vec2(1.):localShadow(w,normalize(vNormal),dist);
    occ*=visibility.y;
    float key=dot(reflection,S);
    float ring=dot(reflection,B);
    vec3 ref=(.035+.10*max(0.,zen))*vec3(.52,.72,1.);
    ref+=visibility.x*hot*(pow(max(0.,key),19.)*.81+pow(max(0.,key),123.)*4.35);
    ref+=mix(hot,vec3(.68,.74,1.),.38)*(.5*pow(max(0.,ring),12.)+2.15*pow(max(0.,ring),68.));
    ref+=rim*(.67*exp(-abs(zen+.14)*12.)+.17*exp(-abs(zen-.6)*5.));
    float edge=pow(sat(1.-ndv),4.);
    if(surface>.001&&!stone&&uCoarse<.5){
      vec3 halfVector=(S-ray)*inversesqrt(max(1.e-9,dot(S-ray,S-ray)));
      float dotNH=max(0.,dot(N,halfVector));
      float gloss=distribution(dotNH,max(.06,.056+.76*rough*rough));
      float fresnel=.085+.915*pow(1.-sat(dot(halfVector,-ray)),5.);
      float gain=mix(.22,1.15,sat(1.22-rough*1.5));
      vec2 st=vec2(.5+atan(reflection.x,-reflection.z)/TAU,.5+asin(clamp(reflection.y,-1.,1.))/(TAU*.5));
      vec3 dust=textureLod(uStars,st,2.+rough*5.).rgb;
      vec3 env=dust*dust*1.77;
      if(uInterval<.5&&uRegion<.5){
        // The lensed accretion stream reflected in the plating. Directional
        // spread increases with roughness and with the star's angular extent.
        float angular=min(.94,213./max(213.,length(uHole-uEye)));
        float sep=length(B-reflection);
        float delta=abs(sep-angular);
        float plane=abs(dot(reflection-B,normalize(vec3(-.20,1.,.135))));
        float width=.008+.12*rough*rough;
        float image=exp(-delta/width)*.83+exp(-plane/width)*exp(-1.96*sep);
        // A rough panel reflects the integrated disk. Polished metal
        // separates the hot, approaching arc from the dimmer far arc.
        float approach=dot(reflection-B,vec3(-.98,-.19,0.))/angular;
        float boost=clamp(1.+.47*approach,.55,1.56);
        env+=mix(hot,vec3(1.,.8,.57),sat(.69*approach))*image*2.3*boost;
      }
      float shade=sat(dot(N,S));
      ref+=surface*(env*gain+visibility.x*hot*shade*min(4.5,gloss*fresnel*.87));
      ref*=mix(1.,.78+.46*gain,surface);
    }
    vec3 fill=vec3(.053,.092,.149)*(.57+.47*N.y)+visibility.x*hot*wrap*1.18;
    fill+=rim*.22*max(0.,dot(N,normalize(vec3(.64,.41,-.17))));
    float hard=sat(dot(N,B));
    fill+=vec3(.52,.44,.368)*hard*.61;
    if(hand){
      // Overhead city and the two luminous apertures in each gauntlet.
      ref+=vec3(.87,.87,1.17)*smoothstep(.46,.5,abs(reflection.y))*(1.-smoothstep(.52,.71,abs(reflection.y)))*1.14;
      ref+=vec3(.72,.85,1.)*pow(sat(dot(reflection,vec3(.64,.64,.42))),22.)*1.25;
      ref+=vec3(.43,.49,.77)*pow(sat(dot(reflection,vec3(-.76,.4,.51))),15.)*.52;
      fill+=vec3(.14,.22,.34)*max(0.,norm.y+.43);
      fill+=uTint*(.08+uPower+uGrip*.7+uShot*.95+uFlash)*(.54+.46*norm.y);
      float farWake=pow(max(0.,.5+.5*norm.y),2.);
      if(w.x>0.)fill+=vec3(.91,.31,.074)*uHeat*(.16+farWake*.56);
      occ*=.76;
      ref+=hot*pow(sat(dot(reflection,normalize(vec3(-.86,.45,-.18)))),14.)*1.46;
      ref+=vec3(.78,.88,1.)*smoothstep(.94,.99,abs(reflection.x))*2.8;
    }
    col=(metal*fill*.64+ref*(metal*.86+vec3(.038))*polished)*occ;
    col+=edge*(.042+.086*polished)*(rim*.75+hot*toward+vec3(.18,.25,.34));
    if(!hand)col*=.51;
    if(stone){
      vec2 uvRock=vec2(atan(vObject.x,vObject.z)*.15915494,asin(clamp(normalize(vObject).y,-1.,1.))*.3183)*3.;
      vec2 crust=texture2D(uNoise,uvRock).rg;
      float fracture=texture2D(uNoise,uvRock*2.76).g;
      float ridges=pow(1.-min(1.,abs(crust.x+.21*fracture-.55)),16.);
      float cracks=smoothstep(.87,.98,ridges);
      col*=.26+.88*fracture+.41*crust.y;
      col+=vec3(.31,.061,.006)*cracks*smoothstep(.11,.89,variance)*.88;
    }
    if(!stone&&!hand){
      col+=line*tint*(city?.98:.24);
      if(city||id==18.){
        float lit=pow(light,1.37);
        col+=mix(vec3(1.,.62,.25),tint,step(.43,variance))*lit*(uAge<.5?4.:1.06);
      }
    }
  }
  if(!hand&&uPulse>0.){
    vec3 delta=uPulseCenter-w;
    float strength=uPulse/(1.+.024*dot(delta,delta));
    float bounce=max(.0,dot(delta*inversesqrt(max(dot(delta,delta),.00001)),N));
    float flash=.3+.61*bounce;
    if(uGrip>.01){
      // A trapped field skims ridges and travels around the object.
      // Keep the dark material visible beneath the field.
      float edge=pow(1.-sat(dot(N,view)),3.);
      float run=pow(.5+.5*cos(dot(delta,vec3(2.3,4.6,-1.91))-uNow*7.4),12.);
      float nearField=1.-smoothstep(2.4,7.,length(delta));
      flash=mix(flash,.011+.042*bounce+nearField*(.29*edge+.077*run),uGrip);
    }
    col+=uPulseColor*strength*flash;
  }
  if(uThunder>.001){
    vec3 d=uStorm-(hand?uEye:w);
    float shade=max(.0,dot(N,normalize(d)));
    col+=vec3(.13,.47,.85)*uThunder*(.09+.67*shade)/(1.+.00037*dot(d,d));
  }
  col=mix(col,sky,fog*.7);
  if(!hand)col+=hot*pow(sunDot,71.)*min(1.,dist*.002)*.121;
  if(uWater>.001){
    vec3 extinction=exp(-vec3(.012,.003,.0017)*dist*uWater);
    col=col*extinction+vec3(.003,.141,.16)*(1.-extinction);
  }
  if(uRegion>10.5&&uRegion<11.5){
    vec3 air=mix(vec3(.055,.048,.111),vec3(.711,.461,.373),uMorning);
    col=mix(col,air,1.-exp(-.00177*length(eye)));
  }
  gl_FragColor=vec4(max(vec3(.0002),col),1.);
}
