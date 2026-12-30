precision highp float;
varying vec3 vWorld,vNormal,vObject,vPaint;
varying vec2 vTex;
uniform sampler2D uNoise,uAtlas,uAlloy,uMarks,uStars;
uniform mat3 toWheel;
uniform float uTime,uAge,uCoarse,uPulse,drive,birth,seated,landed;
uniform vec3 uEye,sun,uPulseCenter,uPulseColor;
uniform vec4 carriage;
const vec3 planet=vec3(.119,-.847,-.518);
const vec3 ice=vec3(.079,.527,1.09);
const vec3 lamp=vec3(1.,.795,.582);
const float tau=6.28318530718;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}

vec3 lights(float id){
  if(id==5.)return vec3(.019,1.06,1.86);
  if(id==6.)return vec3(1.89,.586,.077);
  if(id==7.)return vec3(1.92,2.12,2.49);
  if(id==8.)return vec3(2.74,.18,.025);
  if(id==9.)return vec3(.692,.279,2.3);
  if(id==10.)return vec3(2.13,.025,.023);
  if(id==16.)return mix(vec3(1.94,.545,.082),vec3(.092,2.07,.864),seated);
  return vec3(2.64,1.28,.322);
}

vec3 relief(vec3 n,vec2 slope){
  vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
  vec2 s=dFdx(vTex),t=dFdy(vTex);
  vec3 a=cross(dy,n),b=cross(n,dx);
  vec3 x=a*s.x+b*t.x,y=a*s.y+b*t.y;
  float length2=max(dot(x,x),dot(y,y));
  return normalize(n+(x*slope.x+y*slope.y)*inversesqrt(max(1.e-10,length2)));
}

// Directional approximation to the ocean and its bright atmospheric limb.
// It remains fixed in inertial space as each panel turns beneath it.
vec3 environment(vec3 r,float rough,float polished){
  float mu=dot(planet,r)-.406;
  float band=.009+.12*rough;
  float sea=smoothstep(-band,band,mu);
  vec3 env=mix(vec3(.004,.008,.018),vec3(.016,.084,.186),sea);
  env+=ice*exp(-abs(mu)/band)*(.21+.44*polished);
  vec3 n=normalize(vec3(-.19,.53,.94));
  float ring=dot(r,n);
  env+=lamp*exp(-abs(ring+.51)/(.025+.14*rough))*.14;
  if(polished>.6){
    vec2 st=vec2(.5+atan(r.x,-r.z)/tau,.5+asin(clamp(r.y,-1.,1.))*2./tau);
    vec3 sky=textureLod(uStars,st,rough*4.).rgb;
    vec2 swirls=texture2D(uNoise,r.xz*1.6).rg;
    vec2 winds=texture2D(uNoise,r.xz*6.21+swirls*.13).rg;
    float clouds=smoothstep(.37,.76,swirls.x*.33+swirls.y*.44+winds.x*.52);
    env+=mix(sky*sky,vec3(.28,.359,.466)*clouds,sea);
  }
  return env;
}

void main(){
  vec3 n=normalize(vNormal);
  vec3 eye=uEye-vWorld;
  float distance=length(eye);
  vec3 v=eye/max(.0001,distance);
  float id=floor(vPaint.x+.5),variance=vPaint.y,energy=vPaint.z;
  vec3 p=toWheel*vWorld;
  float radius=length(p.xy);
  vec3 radial=normalize(vec3(-p.xy,.001));
  float inside=smoothstep(328.,387.,radius)*(1.-smoothstep(428.,445.,radius))
    *(1.-smoothstep(68.,93.,abs(p.z)));
  float front=mod(atan(p.y,p.x)+.112+tau,tau)/tau;
  float sunrise=smoothstep(front*.741,front*.741+.136,birth);
  float day=uAge<.5?.77:sunrise;
  vec3 col;
  if((id>=5.&&id<=10.)||id==16.||id==17.){
    col=lights(id)*energy*(.69+.31*variance);
    if(id==17.)col*=.045+.097*drive+2.5*day;
    if(id==16.)col*=.8+.2*sin(uTime*5.+variance);
    if(id==9.)col*=uAge>1.5?1.19:.085;
  }else{
    bool tower=id==4.;
    bool gilded=id==2.;
    bool mirror=id==11.;
    bool glass=id==20.;
    bool stripe=id==19.;
    float detail=tower?.0071:mirror?.017:.034;
    vec3 plate=texture2D(uAtlas,vTex*detail).rgb;
    vec4 brushed=texture2D(uAlloy,vTex*(tower?.065:.181));
    float close=1.-smoothstep(41.,202.,distance);
    if(uCoarse<.5&&!mirror){
      float height=glass?.086:.41;
      n=relief(n,(brushed.rg*2.-1.)*height*close);
    }
    float cavity=.56+.65*plate.r;
    cavity*=mix(1.,.21+brushed.b,close);
    float rough=clamp(.147+.43*brushed.a+.12*plate.r,.14,.71);
    float polished=mirror?1.:glass?.69:gilded?.56:.127;
    if(mirror){cavity=.96;rough=.077;}
    if(glass)rough=.169;
    vec3 paint=vec3(.389,.427,.459);
    if(id==0.)paint=vec3(.031,.041,.059);
    if(gilded)paint=vec3(.943,.549,.159);
    if(id==3.)paint=vec3(.086,.102,.129)*(.69+.27*cos(vTex.x*13.));
    if(tower)paint=vec3(.278,.326,.351);
    if(mirror)paint=vec3(.12,.146,.182);
    if(id==12.)paint=vec3(.889,.188,.033);
    if(id==13.||id==18.)paint=vec3(.83,.803,.744);
    if(id==14.)paint=vec3(.15,.165,.186);
    if(id==15.)paint=vec3(.128,.095,.069);
    if(id==21.)paint=vec3(.435,.792,.929);
    if(stripe){
      float safety=step(.5,fract((vObject.x+.83*vObject.y+.667*vObject.z)*7.));
      paint=mix(vec3(.072,.073,.069),vec3(.949,.439,.042),safety);
    }
    if(glass){
      vec2 cell=abs(fract(vTex*vec2(.79,.79))-.5);
      float edge=max(cell.x,cell.y);
      paint=mix(vec3(.017,.067,.125),vec3(.168,.203,.219),smoothstep(.457,.494,edge));
    }
    if(id==18.&&vObject.z>.497){
      float stencil=floor(energy+.5);
      vec2 cell=vec2(mod(stencil,4.),3.-floor(stencil*.25));
      vec3 mark=texture2D(uMarks,(cell+.5+vObject.xy*.988)*.25).rgb;
      paint=mix(paint,vec3(.011,.026,.04),mark.r);
      paint=mix(paint,vec3(.89,.139,.024),mark.g);
    }
    vec2 metres=vTex-vec2(13.5,37.)*variance;
    float exterior=smoothstep(470.,475.,radius)*(1.-smoothstep(64.,76.,abs(p.z)))
                   *smoothstep(.61,.87,dot(toWheel*n,-radial));
    if(exterior>.01){
      // Back-shell tiles are separated by submerged channels and latches.
      vec2 tile=abs(fract(metres/vec2(5.1,7.6)+.5)-.5);
      float joint=max(tile.x,tile.y);
      float cut=smoothstep(.467,.491,joint);
      float lip=smoothstep(.427,.469,joint)-cut;
      float rivet=(1.-smoothstep(.021,.068,length(tile-vec2(.371,.401))));
      float wash=texture2D(uNoise,metres*vec2(.13,.024)).x;
      float vent=step(.54,variance)*step(abs(metres.x),5.4)
        *(1.-smoothstep(7.97,8.51,abs(metres.y+11.43)));
      float ribs=.607+.347*cos(8.*metres.y);
      float finish=(.86+.24*wash)*(1.-cut*.74+lip*.16-rivet*.39);
      paint*=mix(1.,finish,exterior*close);
      paint=mix(paint,vec3(.043,.058,.077)*ribs,vent*exterior);
      cavity*=1.-exterior*(.31*cut*close+.09);
    }
    float sunSide=sat(dot(n,sun));
    float waterSide=sat(dot(n,planet));
    float facing=sat(dot(n,v));
    float edge=pow(1.-facing,4.);
    vec3 r=reflect(-v,n);
    vec3 h=normalize(v+sun);
    float nh=sat(dot(n,h));
    float alpha=sq(rough);
    float ggx=sq(alpha)/max(.000015,sq(1.+(sq(alpha)-1.)*nh*nh));
    float gloss=min(6.7,ggx*(.029+.34*polished))*sunSide*(1.-.66*inside);
    float fresnel=.038+.862*pow(1.-sat(dot(v,h)),5.);
    vec3 env=environment(r,rough,polished);
    vec3 metal=gilded?paint:vec3(1.);
    vec3 sky=vec3(.029,.046,.071)+waterSide*vec3(.055,.128,.226);
    sky+=vec3(.086,.101,.127)*sat(dot(n,normalize(vec3(.65,-.27,.71))));
    vec3 illum=sky+lamp*sunSide*(1.017-.807*inside);
    float radialLight=max(0.,dot(radial,toWheel*n));
    illum+=inside*(.076+.27*radialLight)*vec3(.557,.674,.717);
    illum+=day*(.107+.61*inside)*lamp*(.44+.56*radialLight);
    if(carriage.w>0.){
      vec3 delta=carriage.xyz-vWorld;
      float falloff=carriage.w/(1.+dot(delta,delta)*.00113);
      illum+=ice*falloff*(.172+.99*sat(dot(n,normalize(delta))));
    }
    if(uAge>1.5)illum+=vec3(.067,.032,.117)*(.29+edge);
    vec3 reflected=(env*(.178+polished*.86+edge*.76)+lamp*gloss*(.91+fresnel))*metal;
    reflected+=lamp*pow(sat(dot(r,sun)),29.)*(.091+.64*polished);
    float occ=(.64+.53*variance)*cavity;
    col=(paint*illum*.713+reflected)*occ;
    if(mirror)col+=.175*ice*edge+.015+landed*.08*lamp;
    if(tower){
      vec3 windows=mix(vec3(.42,.754,1.),vec3(1.329,.763,.315),step(.33,variance));
      float frontage=inside*(1.-smoothstep(.47,.494,abs(vObject.y)));
      if(frontage>.01){
        // Apartments have distinct panes, mullions and deep window reveals.
        vec2 grid=metres/vec2(2.39,3.09);
        vec2 cell=floor(grid+.5);
        vec2 pane=abs(fract(grid+.5)-.5);
        float bay=max(pane.x*1.092,pane.y*1.469);
        float far=1.-smoothstep(151.,323.,distance);
        float pattern=fract(sin(dot(cell,vec2(12.87,42.21))+variance*62.99)*871.68);
        float lit=smoothstep(.731-.18*day,.741-.18*day,pattern);
        float sill=(1.-smoothstep(.373,.426,bay))*far*frontage;
        float rail=smoothstep(.326,.364,pane.y)*(1.-smoothstep(.364,.418,pane.y));
        float frame=smoothstep(.014,.06,pane.x);
        vec3 night=vec3(.006,.028,.064)+vec3(.027,.043,.071)*pattern;
        night+=env*(.29+edge*.49);
        vec3 room=night+windows*lit*(.29+day*1.74+drive*.139);
        col=mix(col,room*(.53+.47*frame),sill);
        col+=vec3(.079,.091,.121)*rail*far*frontage;
      }
      col+=windows*plate.g*(.813+day*4.+drive*.39)*(1.-.72*frontage*close);
    }
    if(id==21.)col+=ice*(.108*edge+.151*plate.r*plate.r);
    if(close>.0&&(id==12.||id==13.||id==14.||id==18.||id==4.)){
      // Where two rolled edges meet, the tiny bevel catches the high sky.
      vec3 bound=abs(vObject);
      float corner=max(min(bound.x,bound.y),min(max(bound.x,bound.y),bound.z));
      float bevel=smoothstep(.479,.499,corner);
      col+=vec3(.209,.271,.332)*bevel*close*(.18+edge+.41*sunSide);
    }
    if(!mirror&&!glass)col+=plate.b*ice*.23;
    if(uPulse>.0){
      vec3 delta=uPulseCenter-vWorld;
      float amount=uPulse/(1.+dot(delta,delta)*.027);
      col+=uPulseColor*(.14+.49*sat(dot(normalize(delta),n)))*amount;
    }
  }
  float glare=pow(sat(dot(-v,sun)),39.);
  float deep=smoothstep(40.,1580.,distance);
  col=mix(col,vec3(.017,.031,.046),.165*deep);
  col+=lamp*glare*(.018+.087*deep);
  gl_FragColor=vec4(max(vec3(0.),col),1.);
}
