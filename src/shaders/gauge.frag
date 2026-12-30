precision highp float;
varying vec3 w,n,local,alloy;
varying float id;
uniform vec4 uManifest;
uniform vec3 uSun,uEye,uTint,uLocalSun,uLocalKey;
uniform vec3 uPractical,uPracticalRGB;
uniform float uRegion;
uniform mat3 uLook;
uniform mat4 modelMatrix;
uniform vec3 rotationClock;
uniform float uScaleTime;
uniform sampler2D uAlloy,uStars;
uniform float uFlash,uWake,uPower,uChime;
const float tau=6.28318531;
float line(float d,float thickness){
  float feather=max(.067,fwidth(d)*.54);
  return 1.-smoothstep(thickness-feather,thickness+feather,abs(d));
}
float rail(vec2 p,vec2 a,vec2 b) {
  vec2 s=p-a,l=b-a;
  return length(s-l*clamp(dot(s,l)/dot(l,l),0.,1.));
}
float shadow(vec2 p,float clock,float height,float width,vec2 slope){
  float a=clock*uScaleTime;
  vec2 dir=vec2(sin(a),cos(a));
  float distanceToHand=rail(p+slope*height,-5.8*dir,27.*dir);
  return 1.-smoothstep(width-.42,width+.44+.29*height,distanceToHand);
}
float digit(vec2 p,float value){
  int k=int(value+.5);
  int bits=k==0?63:k==1?6:k==2?91:k==3?79:k==4?102:k==5?109:k==6?125:k==7?7:k==8?127:111;
  float d=1.e4;
  vec2 x=vec2(1.11,0.),y=vec2(0.,.77);
  if((bits&1)!=0)d=min(d,rail(p,-x+vec2(0,2.54),x+vec2(0,2.54)));
  if((bits&2)!=0)d=min(d,rail(p,vec2(1.62,1.29)-y,vec2(1.62,1.29)+y));
  if((bits&4)!=0)d=min(d,rail(p,vec2(1.62,-1.29)-y,vec2(1.62,-1.29)+y));
  if((bits&8)!=0)d=min(d,rail(p,-x-vec2(0,2.54),x-vec2(0,2.54)));
  if((bits&16)!=0)d=min(d,rail(p,vec2(-1.62,-1.29)-y,vec2(-1.62,-1.29)+y));
  if((bits&32)!=0)d=min(d,rail(p,vec2(-1.62,1.29)-y,vec2(-1.62,1.29)+y));
  if((bits&64)!=0)d=min(d,rail(p,-x,x));
  return 1.-smoothstep(.146,.47,d);
}
uniform float uGift;
uniform vec2 uClockRatio;
uniform vec2 uProbe,uSweep;
void main(){
  vec2 xy=local.xy;
  float r=length(xy),a=atan(xy.y,xy.x)/tau;
  float turn=fract(.25-a);
  vec2 uv=xy*.0035+alloy.z*.15;
  vec4 etch=texture2D(uAlloy,uv);
  vec3 z=normalize(n+.081*vec3(etch.rg*2.-1.,0.));
  vec3 V=normalize(-w),L=normalize(transpose(uLook)*(uSun-uEye)*.00045+vec3(-.25,.57,1.));
  bool lit=(uRegion>7.5&&uRegion<10.5)||uRegion>11.5;
  if(lit)L=normalize(transpose(uLook)*uLocalSun+vec3(-.098,.18,.23));
  vec3 key=lit?uLocalKey:vec3(1.62,.81,.42);
  // Inverse of the uniform-scale mount, including the reflected wrist.
  vec3 eye=normalize(V*mat3(modelMatrix));
  vec3 source=normalize(L*mat3(modelMatrix));
  vec2 slope=eye.xy/max(.22,eye.z);
  // The counter is a reserved aperture on the crystal. Trace through
  // each sweep to the display so the mask survives oblique inspection.
  if(id>.5&&id<3.5&&eye.z>.22){
    vec2 window=xy-slope*(local.z-8.75)+vec2(0.,11.);
    if(abs(window.x)<11.86&&abs(window.y)<4.52)discard;
  }
  vec3 R=reflect(-V,z),d=uLook*R;
  vec3 sky=textureLod(uStars,vec2(.5+atan(d.x,-d.z)/tau,.5+asin(clamp(d.y,-1.,1.))/3.14159265),2.).rgb;
  int k=int(alloy.x+.5);
  bool brass=k==2||k==5||k==11;
  vec3 base=k==0?vec3(.098,.142,.208):k==1?vec3(.387,.435,.458):
    k==2?vec3(.77,.436,.126):k==3?vec3(.78,.724,.576):
    k==4?vec3(.012,.02,.035):k==5?vec3(1.,.58,.14):k==10?vec3(.049,.066,.091):
    k==11?vec3(.53,.21,.056):vec3(1.);
  vec3 emit=vec3(0.);
  if(k==7||k==8||k==9||k==12){
    base*=.18;
    emit=k==7?vec3(1.4,.296,.009):k==8?vec3(.071,1.13,1.79):k==9?vec3(1.78,.04,.014):vec3(1.09,1.18,1.28);
  }
  if(k==5&&id>1.5&&id<2.5)emit+=vec3(1.27,.417,.086);
  if(id>2.5&&id<3.5){
    float ripple=uChime*exp(-.088*abs(r-29.*uChime));
    emit+=vec3(2.1,1.04,.32)*(1.67*ripple+.51*uChime);
    if(uGift>.5)emit=mix(vec3(.018,.39,.22),vec3(.12,1.93,.74),step(5.,r))*(1.+ripple);
  }
  if(k==3){
    float stripe=170.*a;
    float marks=line(fract(turn*60.+.5)-.5,.096)*line(r-25.64,1.049);
    marks+=.88*line(fract(turn*12.+.5)-.5,.025)*line(r-24.65,1.74);
    marks+=.74*line(r-22.62,.136)+.81*line(r-23.01,.062);
    base*=1.-clamp(marks,0.,1.)*.945;
    base*=.937+.063*sin(stripe*32.+r);
  }
  if(id<.5&&k==0&&abs(xy.x)<11.26&&abs(xy.y+11.)<3.9&&local.z>8.72){
    float seat=clamp(floor(xy.x/5.63+2.),0.,3.);
    bool chronometer=uClockRatio.x>=0.;
    float number=uSweep.x>=0.?floor(100.*uSweep.x+.5):uProbe.x>0.?floor(100.*uProbe.x+.5):chronometer?floor(uClockRatio.x*1000.+.5):uManifest.x;
    float serial=mod(floor(number/pow(10.,3.-seat)),10.);
    bool fraction=uSweep.x>=0.||uProbe.x>0.||chronometer;
    vec2 tile=xy+vec2((1.5-seat)*5.63,11.);
    // Decimal instruments reserve a dark gutter for the jewel. The
    // family count retains all four full-width digits.
    float dash=digit(tile*vec2(fraction?1.153:1.,1.),serial);
    float lens=length(xy+vec2(chronometer&&uSweep.x<0.&&uProbe.x<=0.?5.63:0.,13.61));
    if(fraction)dash+=1.-smoothstep(.452,.774,lens);
    base*=.167;
    if(uSweep.x>=0.){
      bool received=uSweep.y>0.&&uSweep.x>=uSweep.y;
      emit+=(received?vec3(2.1,1.24,.17):vec3(.14,1.58,1.97))*dash;
    }else if(uProbe.x>0.){
      emit+=vec3(.098,1.41,2.71)*dash;
    }else if(chronometer){
      emit+=mix(vec3(1.85,.729,.103),vec3(.23,1.77,1.59),uClockRatio.x)*dash;
    }else emit+=mix(vec3(1.49,.54,.132),vec3(.246,1.432,1.67),uManifest.y)*dash;
  }
  // The time gate marks one lap at the sampled lookback. After arrival
  // the outer markers hold gold while the green clock keeps sweeping.
  if(uSweep.x>=0.&&uSweep.y>0.&&k==4&&id<.5&&abs(r-29.4)<1.82){
    float phase=fract(turn)*24.;
    float mark=line(fract(phase)-.5,.321)*line(r-29.4,.85);
    float reach=uSweep.x/uSweep.y;
    emit+=mark*(.085+smoothstep(phase-.55,phase+.55,reach*24.))*
      mix(vec3(.036,1.34,1.83),vec3(1.94,.81,.094),step(1.,reach));
  }
  // Under a blue readout, start one lamp per completed winding.
  if(uProbe.x>0.&&k==4&&id<.5&&abs(r-29.4)<1.82){
    float phase=fract(turn+.25)*24.;
    float mark=line(fract(phase)-.5,.332)*line(r-29.4,.84);
    float lit=step(floor(phase)+1.,abs(uProbe.y));
    float next=1.-step(.5,abs(floor(phase)-floor(abs(uProbe.y))));
    emit+=vec3(.052,1.04,2.41)*mark*(.062+lit+next*(.33+.56*fract(abs(uProbe.y))));
  }
  // The outer register reads extracted energy in units of one
  // percentage point. Two short gold bars mark the second channel.
  if(uClockRatio.x>=0.&&k==4&&id<.5&&abs(r-29.4)<1.98){
    float sector=fract(turn+.0833333)*42.;
    float arc=step(sector,7.);
    float strip=line(fract(sector)-.5,.347)*line(r-29.4,.79)*arc;
    float on=smoothstep(sector-.09,sector+.09,uClockRatio.y*100.);
    emit+=mix(vec3(.052,.163,.29),vec3(2.71,1.13,.171),on)*strip;
    emit+=vec3(1.34,.521,.085)*line(r-30.58,.31)*line(sector-6.,.32);
  }
  float load=step(.0001,uManifest.w)*step(turn,uManifest.w);
  if(k==2&&r>37.03&&local.z>5.8)emit+=uTint*(.094+load*.56);
  float tooth=sin(72.*tau*a+1.7*r);
  float ni=max(.012,dot(L,z)),nv=max(0.,dot(V,z));
  float rim=pow(1.-nv,3.);
  float spec=pow(max(0.,dot(R,L)),57.);
  float light=exp(-132.*abs(R.x-.21+.22*R.z))*.18+exp(-29.*abs(R.y+.43))*.23;
  vec3 color=base*(.195+(.31+.29*key)*ni+.22*sky)*(.79+etch.b*.37)*alloy.y;
  if(brass)color*=1.+.081*tooth;
  float metal=k==4||k==3||k==10?.113:.628;
  vec3 incident=sky*sky*.43;
  if(uRegion>11.5)incident=orbitalLight(d,brass?.24:.38,incident)*.56;
  color+=metal*(spec*key+incident+rim*vec3(.126,.44,.72)+light)*(.3+base);
  // The angled edge of the retaining ring catches a warm, brushed
  // reflection. Recessed flanks sit in its shadow.
  if(r>32.5){
    float edge=1.-smoothstep(.21,1.39,abs(r-34.93));
    vec2 radial=xy/r;
    float litEdge=max(0.,dot(radial,source.xy));
    float rough=texture2D(uAlloy,xy*.024).b;
    float wear=(.12+.88*rough)*(.56+.44*tooth);
    color*=.59+.41*smoothstep(2.,7.9,local.z);
    color+=key*base*(.046+.35*edge+.27*wear)*(.12+litEdge*litEdge);
    float glint=pow(max(0.,dot(d,uPractical)),21.);
    color+=uPracticalRGB*base*(.18*max(0.,dot(uLook*z,uPractical))+.62*glint);
    // A driver leaves a polished circle around each of the 12 screws.
    // Its narrow edge masks a little of the reflected light in the well.
    float twist=(fract(12.*(a-.244/tau)+.5)-.5)*(tau/12.);
    vec2 screw=vec2(r-36.12,twist*36.12);
    float radius=length(screw);
    float bed=1.-smoothstep(7.98,8.52,local.z);
    float rub=line(radius-1.51,.34)*bed;
    float slot=line(radius-1.04,.29)*bed;
    color*=1.-.64*slot;
    color+=rub*vec3(.247,.181,.103)*(.3+.7*litEdge)*rough;
  }
  if(r<34.4&&local.z>5.6){
    if(id<.5&&local.z<9.){
      // Project the three independently moving blades onto the enamel.
      float h=9.26-local.z;
      vec2 shift=source.xy/max(.43,source.z);
      float shade=shadow(xy,rotationClock.x,h,1.,shift);
      shade=max(shade,shadow(xy,rotationClock.y,h+1.046,1.36,shift));
      if(uManifest.z>.5)shade=max(shade,shadow(xy,rotationClock.z,h+2.092,1.,shift));
      color*=1.-.43*shade*smoothstep(.06,.47,source.z);
      color*=1.-.38*smoothstep(30.1,34.6,r);
    }
    // A single shallow domed cover, shared by gearing and face. Its
    // reflection follows the world probe as the wearer rolls the wrist.
    vec2 glass=xy+slope*(15.-local.z);
    float radius=length(glass);
    float bevel=smoothstep(29.9,34.7,radius);
    vec3 normal=normalize(mat3(modelMatrix)*vec3(glass*(.0058+.011*bevel*bevel),1.));
    vec3 reflected=reflect(-V,normal);
    float fresnel=.033+.967*pow(1.-clamp(dot(normal,V),0.,1.),5.);
    float clear=smoothstep(10.2,27.,length(glass));
    float aperture=1.-smoothstep(0.,1.9,length(max(vec2(0.),abs(xy+vec2(0.,11.))-vec2(11.8,4.1))));
    float mask=clear*(1.-smoothstep(32.8,34.4,radius))*(1.-aperture);
    vec3 crystal=key*pow(max(0.,dot(reflected,L)),67.)*2.45;
    vec3 outgoing=uLook*reflected;
    crystal+=uPracticalRGB*pow(max(0.,dot(outgoing,uPractical)),67.);
    if(uRegion>11.5)crystal+=orbitalLight(outgoing,.164,vec3(0.));
    // Internal reflection on the beveled land. The diffuse coating has
    // a faint blue edge, strongest on the side facing the scene light.
    float land=line(radius-33.03,.59)*mask;
    float shine=max(0.,dot(normalize(glass+vec2(.001)),source.xy));
    color*=1.-mask*(.08+.42*bevel);
    color+=land*(.22+.64*shine)*vec3(.15,.29,.42);
    color+=mask*min(fresnel,.19)*crystal;
  }
  color+=uWake*emit*(.94+uPower*.38)+uFlash*.28;
  gl_FragColor=vec4(color,1.);
}
