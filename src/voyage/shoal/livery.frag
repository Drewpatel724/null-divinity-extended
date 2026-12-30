precision highp float;
varying vec3 wall,normalW,local,vPaint;
varying vec2 address;
varying float engines,salt,group;
uniform vec3 uPulsar,uEye,uPulseCenter,uPulseColor;
uniform float uTime,uAge,uPulse,uCoarse,uFan,uDamage;
#ifdef MIGRANTS
  varying vec3 cabin;
#endif
uniform sampler2D uNoise,uAtlas,uAlloy,uStars;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
// Differential surface frame for the stamped alloy grain on mirrored skins.
vec3 embossed(vec3 N,vec3 dx,vec3 dy,vec2 u,vec2 v,vec2 slope){
  vec3 a=cross(dy,N),b=cross(N,dx);
  vec3 x=u.x*a+v.x*b,y=u.y*a+v.y*b;
  float d=max(dot(x,x),dot(y,y));
  return normalize(N+(x*slope.x+y*slope.y)*inversesqrt(max(1.e-14,d)));
}
float grid(vec2 s,float width){
  vec2 v=abs(fract(s+.5)-.5);
  vec2 w=max(fwidth(s),vec2(.0001));
  return 1.-min(smoothstep(width,width+w.x,v.x),smoothstep(width,width+w.y,v.y));
}
// A 3 by 5 stencil is shared by the pressure monitors and the unique
// sail registrations. The spacing column is always dark.
float digit(float n){
  if(n<.5)return 31599.;
  if(n<1.5)return 9879.;
  if(n<2.5)return 31183.;
  if(n<3.5)return 31207.;
  if(n<4.5)return 23524.;
  if(n<5.5)return 29671.;
  if(n<6.5)return 29679.;
  if(n<7.5)return 30866.;
  if(n<8.5)return 31727.;
  return 31719.;
}
float stamp(vec2 p,float code){
  vec2 cell=vec2(mod(floor(p.x),4.),floor(p.y));
  if(cell.x>=3.||cell.y<0.||cell.y>=5.)return 0.;
  return mod(floor(code*exp2(-dot(cell,vec2(1.,3.)))),2.);
}
void main(){
  vec3 ray=wall-uEye;
  float dist=length(ray);
  ray/=max(.0001,dist);
  vec3 N=normalize(normalW);
  if(dot(ray,N)>0.)N=-N;
  vec3 S=normalize(uPulsar-uEye);
  vec3 planet=normalize(vec3(-.56,.44,-.81));
  float id=floor(vPaint.x+.5),varnish=vPaint.y;
  float emissive=vPaint.z,signal=sat(engines);
  float speed=sat(engines-1.);
  float cool=step(.5,group)*uFan;
  vec3 flash=mix(vec3(2.4,.86,.17),vec3(.044,1.21,2.74),cool);
  vec3 col;
  vec3 dx=dFdx(wall),dy=dFdy(wall);
  vec2 du=dFdx(address),dv=dFdy(address);
  float haze=1.-exp(-dist*.00166);
  if(id==14.){
    // The pressure monitors recombine into one continuous pulse trace
    // when both wards share the same proper time.
    vec2 screen=vec2(abs(local.x)-3.64,local.y-1.94);
    float ruled=grid(screen*2.27,.015);
    float fine=grid(screen*11.34,.027);
    float pulse=.5+.5*sin(4.3*uTime-1.91*local.x);
    float streak=exp(-abs(sin(.49*local.x-1.39*uTime))*25.);
    float glass=pow(sat(1.+dot(N,ray)),3.8);
    float weather=texture2D(uNoise,address*vec2(1.64,.12)).r;
    vec3 led=mix(vec3(.78,.083,.026),vec3(.037,.64,1.04),smoothstep(.17,.68,signal));
    col=vec3(.003,.013,.022)+led*(.014+weather*.013+.031*fine+.061*ruled);
    col+=led*(.027+.061*pulse)*streak+vec3(.22,.33,.39)*glass;
    vec2 line=vec2((screen.x+2.)*9.,(screen.y+1.61)*12.);
    float bars=step(-1.46,screen.y)*step(screen.y,-1.26)*step(abs(screen.x),1.79);
    float v=texture2D(uNoise,floor(line)*.19+floor(uTime*4.)*.023).g;
    col+=led*bars*step(.24,fract(line.x))*step(.28,v)*v*.63;
    // ASTER and ward number, oriented the same way on either hull.
    vec2 label=(vec2(screen.x*sign(local.x),screen.y)+vec2(1.82,-1.36))*7.48;
    float close=1.-smoothstep(.6,1.6,length(fwidth(label)));
    float glyph=floor(label.x*.25);
    if(close>.001&&glyph>=0.&&glyph<7.){
      float letter=glyph==0.?11245.:glyph==1.?25251.:glyph==2.?29842.:
        glyph==3.?29647.:glyph==4.?15085.:glyph==6.?digit(local.x>0.?2.:1.):0.;
      col+=(led+.32)*stamp(label,letter)*close;
    }
  }else if(id>=9.&&id<14.){
    if(id==9.)col=vec3(1.86,1.64,1.27);
    else if(id==10.)col=vec3(.041,1.18,2.22);
    else if(id==11.)col=vec3(2.71,.065,.013);
    else if(id==12.)col=vec3(2.76,1.12,.23);
    else col=flash;
    float flicker=.74+.26*(.5+.5*sin(varnish*48.+uTime*1.64));
    if(id==11.)flicker=.25+.75*pow(.5+.5*cos(uTime*5.41),3.);
    col*=emissive*flicker*(signal+speed*.81);
    haze*=.38;
    #ifndef MIGRANTS
      // The port return lock sits beside Aster's disabled main nozzle.
      // In the dark its iris vanes and induction rings are visible.
      bool auxiliary=local.z>24.519&&local.z<24.793;
      if(id<=10.&&uDamage>.03&&dist<68.&&(auxiliary||(local.z>21.52&&local.z<22.01))){
        vec3 hubSize=auxiliary?vec3(6.66,-2.45,1.58):vec3(16.51,-.71,3.17);
        vec2 dial=(vec2(abs(local.x),local.y)-hubSize.xy)/hubSize.z;
        float r=length(dial);
        if(r<.628){
          float turn=atan(dial.y,dial.x)*2.546479;
          float cut=abs(fract(turn+1.04*r)-.5)*2.;
          float vane=smoothstep(.02,.19,cut)*(1.-smoothstep(.923,.966,cut));
          float light=pow(max(0.,cos(6.283185*turn+.56*r)),1.86);
          float hub=1.-smoothstep(.191,.214,r);
          float etched=exp(-abs(r-.419)*186.)+exp(-abs(r-.194)*165.);
          float winding=smoothstep(.423,.451,r)*(1.-smoothstep(.567,.591,r));
          float lead=smoothstep(.077,.13,abs(fract(turn*3.)-.5));
          vec3 steel=vec3(.045,.077,.114)*(.31+.381*light+vane*(1.-cut));
          steel+=vec3(.14,.63,1.14)*winding*lead*(.31+.24*light);
          steel+=vec3(.753,.272,.055)*etched;
          steel=mix(steel,vec3(.013,.036,.077)+vec3(.047,.354,.672)*exp(-r*14.),hub);
          col=mix(col,steel,smoothstep(.07,.771,uDamage)*(1.-smoothstep(28.,68.,dist)));
        }
      }
    #endif
  }else{
    float black=1.-step(.5,id);
    float brass=id==2.?1.:0.,glass=id==3.?1.:0.;
    bool porcelain=id==4.,habitat=id==5.,stripe=id==6.,rib=id==7.,radiator=id==15.;
    vec3 albedo=vec3(.27,.32,.4);
    if(black>.5)albedo=vec3(.047,.071,.112);
    if(brass>.5)albedo=vec3(.87,.384,.103);
    if(glass>.5)albedo=vec3(.021,.109,.143);
    if(porcelain)albedo=vec3(.78,.814,.776);
    if(habitat)albedo=vec3(.12,.16,.234);
    if(stripe)albedo=vec3(.94,.148,.026);
    if(rib)albedo=vec3(.15,.18,.235);
    if(id==8.)albedo=vec3(.39,.12,.041);
    if(radiator){
      float seam=grid(vec2(local.z*.93,local.y*1.3),.042);
      vec2 uv=vec2(abs(local.x)+local.y*.5,local.z);
      float pad=texture2D(uAtlas,uv*.14).r;
      albedo=mix(vec3(.044,.13,.197)*(.37+1.07*pad),vec3(.027,.053,.066),seam);
      glass=.81;
    }
    vec2 uv=address+vec2(varnish*52.,varnish*31.);
    vec3 panels=texture2D(uAtlas,uv*.168).rgb;
    vec3 micro=texture2D(uAtlas,uv*.574).rgb;
    vec2 scratches=texture2D(uNoise,uv*vec2(1.37,.021)).xy;
    float relief=.22+.79*panels.r+.44*micro.r;
    float gloss=.67+.65*scratches.x;
    if(rib)relief*=.82+.17*sin(address.y*79.);
    float roughness=.46+glass*.36+brass*.31;
    vec3 T=normalize(cross(N,abs(N.y)>.96?vec3(1.,0.,0.):vec3(0.,1.,0.)));
    N=normalize(N+T*(panels.r-.44)*.037+cross(T,N)*.021*(micro.r-.44));
    float brush=1.,cavity=1.;
    if(uCoarse<.5&&dist<158.){
      float strength=1.-smoothstep(44.,158.,dist);
      vec2 p=uv*.237;
      vec4 cut=textureGrad(uAlloy,p,du*.237,dv*.237);
      vec4 fine=textureGrad(uAlloy,p.yx*4.17+.13,du.yx*.988,dv.yx*.988);
      vec2 slope=cut.xy*2.-1.+(fine.yx*2.-1.)*.37;
      N=embossed(N,dx,dy,du,dv,slope*(.38-.21*glass)*strength);
      brush=mix(1.,.36+.89*cut.a+.35*fine.a,strength);
      cavity=mix(1.,clamp(.07+.86*cut.z+.27*fine.z,.13,1.04),strength);
    }
    vec3 reflected=reflect(ray,N);
    float sun=sat(dot(S,reflected)),edge=1.-sat(-dot(N,ray));
    float rim=pow(edge,3.5);
    float y=reflected.y;
    float moon=sat(dot(planet,reflected));
    vec3 coolRim=vec3(.26,.68,1.);
    vec3 key=vec3(.88,.947,1.14);
    vec3 warm=vec3(1.,.548,.27);
    float facing=sat(dot(N,S));
    vec3 lit=vec3(.087,.13,.184)*(.41+.41*N.y);
    lit+=vec3(.046,.064,.085)+key*(facing*.893+.097);
    lit+=warm*sat(dot(N,planet))*.36;
    lit+=vec3(.164,.201,.22)*sat(-N.y)*.72;
    lit+=warm*sat(dot(N,normalize(vec3(.83,.14,.65))))*.29;
    float fres=pow(edge,5.);
    vec3 shine=key*(.47*pow(sun,24.)+4.6*pow(sun,216.));
    shine+=warm*(.51*pow(moon,16.)+1.31*pow(moon,84.));
    shine+=coolRim*(.48*exp(-abs(y+.31)*9.)+.13*exp(-abs(y-.38)*17.));
    shine+=vec3(.79,.56,.289)*.71*exp(-abs(y-.087)*27.);
    shine+=vec3(.31,.43,.58)*pow(sat(reflected.y),13.)*.47;
    if(glass>.5&&dist<131.&&uCoarse<.5){
      vec2 sky=vec2(atan(reflected.x,-reflected.z)*.1591549,asin(clamp(reflected.y,-1.,1.))*.3183099);
      vec3 stars=textureLod(uStars,sky+.5,1.18).rgb;
      shine+=stars*stars*vec3(.74,.54,.66)*.71*(1.-smoothstep(48.,131.,dist));
    }
    shine*=1.18/max(.63,brush);
    float plate=relief*gloss*(.7+.42*varnish)*cavity;
    col=albedo*lit*plate+shine*(albedo+vec3(.082+.44*fres))*roughness*plate;
    col+=rim*(.063+.11*glass)*coolRim;
    col+=panels.b*vec3(.013,.29,.53)*signal;
    if(radiator){
      float channel=abs(fract((local.z+4.21)*.48)-.5);
      col*=.53;
      col+=.13*flash*signal*(1.-smoothstep(.02,.057,channel))*pow(abs(N.y),2.);
    }
    if(habitat){
      float window=texture2D(uAtlas,address*vec2(.043,.032)).g;
      col+=mix(vec3(1.37,.68,.19),vec3(.39,.92,1.54),step(.77,varnish))*pow(window,1.12)*(signal+.47);
      col+=vec3(.74,.055,.013)*(1.-signal)*panels.g;
    }
    #ifdef MIGRANTS
      float foil=step(.14,abs(local.x));
      col*=.78+salt*.44;
      col+=flash*foil*panels.g*signal*.29;
      col+=flash*sat(local.z-.16)*.16*signal;
      col+=flash*.087*pow(edge,7.)*signal;
      // Painted rescue pennant and the true seat number on the outer foil.
      vec2 pos=vec2(abs(local.x)-.17,local.z+.72);
      float along=dot(pos,vec2(.588,.809));
      float across=dot(pos,vec2(.809,-.588));
      if(porcelain&&abs(local.x)>.37){
        float stripe=smoothstep(.01,.034,across)*(1.-smoothstep(.068,.081,abs(along-.7)));
        vec3 ink=mix(vec3(.93,.19,.042),vec3(.061,.47,.71),group);
        col=mix(col,col*ink*1.38,stripe*.91);
        vec2 mark=vec2(sign(local.x)*(along-1.077)+.137,across-.018)*55.;
        float close=1.-smoothstep(.85,1.87,length(fwidth(mark)));
        if(close>.001&&mark.x>0.&&mark.x<15.){
          float place=floor(mark.x*.25);
          float power=place<1.?1000.:place<2.?100.:place<3.?10.:1.;
          float code=digit(mod(floor(cabin.z/power),10.));
          col*=1.-.93*stamp(mark,code)*close;
        }
      }
      if(glass>.5&&abs(local.x)<.283&&dist<32.){
        // Refracted cabin, two headrests and the cyan instrument strip.
        vec2 seat=vec2(local.x,local.z)-.094*cabin.xy;
        seat.x=abs(seat.x);
        float chair=1.-smoothstep(.79,1.16,length((seat-vec2(.091,-.31))*vec2(15.,5.4)));
        float hood=1.-smoothstep(.038,.051,length(seat-vec2(.091,-.414)));
        float light=smoothstep(-.88,-.58,seat.y)*(1.-smoothstep(.169,.22,seat.x));
        vec3 inside=vec3(.79,.31,.073)*light*(1.-.79*chair)*(1.-hood);
        inside+=vec3(.087,.86,1.19)*exp(-abs(seat.y+.59)*89.)*step(.037,fract(seat.x*31.));
        col+=inside*signal*(1.-smoothstep(13.,32.,dist));
      }
      float damage=1.-smoothstep(.061,.74,engines);
      col=mix(col,col*.31+vec3(2.36,.21,.046)*pow(sat(panels.r*1.51-.21),5.),damage*.81);
    #else
      // Heat clings to the ragged edge of the transfer tube. Reversal
      // withdraws the burn as the plates knit back together.
      if(uDamage>.001&&abs(local.x)<5.2){
        float dirt=texture2D(uNoise,local.yz*.063).g;
        float edge=abs(local.x)+.94*micro.x+1.78*dirt;
        float charred=1.-smoothstep(.37,2.19+3.03*uDamage,edge);
        float live=pow(sat(1.11*panels.g+.5*dirt),4.);
        float crack=exp(-abs(edge-1.92*uDamage)*8.);
        col*=1.-charred*.81;
        col+=vec3(2.21,.23,.021)*(crack*.61+charred*live*.92)*uDamage;
      }
    #endif
    col+=vec3(1.,.059,.013)*sat(-engines)*(.14+.73*micro.g);
    if(uPulse>.01){
      vec3 d=uPulseCenter-wall;
      col+=uPulseColor*uPulse*(.09+.28*sat(dot(N,normalize(d))))/(1.+.005*dot(d,d));
    }
    vec2 r=wall.xz-vec2(-44.,-846.);
    col+=warm*4.*albedo*(.13+sat(dot(-normalize(r),N.xz)))/(1.+.00015*dot(r,r));
    col*=.83;
  }
  col=mix(col,vec3(.007,.026,.047)+.063*pow(sat(dot(S,ray)),17.),haze*.93);
  gl_FragColor=vec4(max(vec3(.0001),col),1.);
}
