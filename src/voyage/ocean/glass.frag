varying vec3 vWorld,vNormal,vObject,vPaint;
varying vec2 vTex;
uniform sampler2D uAtlas,uAlloy;
uniform float uBell,uWound,uAlarm;
uniform vec2 uSluices;
uniform vec3 uBeacon;
uniform mat4 uSunVP;
uniform sampler2D uSunMap;
uniform float uSurveyed;

// Receiver-plane testing keeps shadows attached to tilted deck fittings.
// The normalized 3x3 tent removes stair-stepping when the camera glides.
float shelter(vec3 p,vec3 n){
  if(uSurveyed<.5)return 1.;
  vec3 q=(uSunVP*vec4(p,1.)).xyz;
  float edge=max(abs(q.x),abs(q.y));
  if(edge>.996||abs(q.z)>.998)return 1.;
  vec3 axis=(mat3(uSunVP)*n)*vec3(1080.,1080.,-1700.);
  if(abs(axis.z)<.055)return 1.;
  vec2 slope=axis.xy/axis.z;
  vec2 pixel=q.xy*1024.+1023.5;
  vec2 k=floor(pixel+.5),delta=pixel-k;
  float weights=0.,shadow=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    ivec2 offset=ivec2(i,j);
    vec2 d=vec2(offset)-delta;
    float z=texelFetch(uSunMap,ivec2(k)+offset,0).r;
    float gap=(q.z+1.)*1700.-z*3400.+dot(slope,d)*1.0546875;
    float a=sq(sat(1.-dot(d,d)*.441));
    shadow+=a*smoothstep(.12,.64,gap);
    weights+=a;
  }
  return 1.-(shadow/weights)*smoothstep(.06,.26,abs(axis.z))*(1.-smoothstep(.86,.995,edge));
}
// In the convex domes the reflected city grows out of the same dark
// horizon as the hulls. The cutoff follows each dome's local horizon.
vec3 vaultReflection(vec3 r,vec3 p,float rough){
  vec2 uv=vec2(atan(r.x,r.z)/TAU+.5,r.y);
  vec2 map=uv*vec2(87.,12.)+p.xz*.0013;
  float tower=textureLod(uNoise,vec2(floor(map.x)+.5,51.5)/512.,0.).b;
  float top=.17*tower-.063;
  float fade=.023+rough*.09;
  float mask=smoothstep(top-fade,top+fade,r.y);
  float windows=textureLod(uAtlas,uv*vec2(7.,1.76),2.8+rough*3.).g;
  vec2 sea=cloud(r.xz*1.41+p.xz*.002+vec2(.004,-.001)*uTime);
  vec3 sky=vec3(.042,.29,.36)*(.56+.65*sea.x)*sat(r.y+.43);
  sky+=vec3(.33,.71,.63)*positive(dot(SUN,r),8.);
  vec3 occluder=vec3(.006,.016,.021)+GOLD*windows*(.32+1.48*tower)*smoothstep(-.71,-.15,r.y);
  return mix(occluder,sky,mask);
}
vec3 tint(float i){
  if(i==5.)return vec3(.14,1.56,1.77);
  if(i==6.)return GOLD;
  if(i==7.)return vec3(1.42,1.69,1.47);
  if(i==8.)return vec3(1.83,.22,.034);
  if(i==9.)return vec3(.86,.12,1.39);
  if(i==17.)return vec3(1.44,.728,.32);
  return vec3(.31,.67,1.31);
}
vec3 weather(float i){
  if(i==2.)return vec3(.94,.592,.27);
  if(i==12.)return vec3(.59,.239,.061);
  if(i==13.)return vec3(.61,.621,.56);
  if(i==0.)return vec3(.046,.058,.066);
  if(i==14.)return vec3(.049,.117,.123);
  if(i==4.)return vec3(.106,.139,.136);
  if(i==3.)return vec3(.112,.139,.167);
  if(i==15.)return vec3(.037,.051,.073);
  if(i==11.)return vec3(.42,.69,.724);
  if(i==20.)return vec3(.014,.067,.084);
  return vec3(.179,.278,.317);
}
// A facade is a hierarchy of dwellings, equipment floors and dark
// transfer trusses. Cell decisions are constant in building coordinates.
// Mipmapped blocks retain the energy of unresolved windows in flight.
vec3 rooms(vec3 p,vec2 st,float seed,vec3 v,vec3 n){
  float variant=fract(seed*51.6);
  vec2 floorUV=st*vec2(mix(.224,.389,variant),mix(.31,.49,fract(seed*7.)));
  vec2 span=.5*fwidth(floorUV)+.007;
  vec2 f=fract(floorUV),cell=floor(floorUV);
  float resolved=1.-smoothstep(.13,.55,max(span.x,span.y));
  vec2 stack=vec2(3.+floor(variant*6.),3.+floor(seed*4.));
  vec2 bay=floor(cell/stack);
  vec2 block=(bay+floor(seed*79.)+.5)/512.;
  float blockLight=textureLod(uNoise,block,0.).b;
  float plan=textureLod(uNoise,block.yx+.25,0.).b;
  float unit=textureLod(uNoise,(cell+floor(seed*114.)+.5)/512.,0.).b;
  float substation=step(.5,mod(cell.y+floor(seed*13.),6.+floor(variant*5.)));
  float spine=1.-step(.5,mod(cell.x+floor(11.*seed),13.));
  float density=mix(.38,.86,variant);
  float litUnit=step(.87-.71*blockLight*density,unit)*smoothstep(.11,.33,blockLight);
  vec2 margin=vec2(mix(.054,.215,plan),.151+.17*variant);
  vec2 frame=smoothstep(-span,span,min(f,1.-f)-margin);
  vec2 recede=vec2(dot(v,vec3(n.z,0.,-n.x)),v.y)/max(.21,dot(v,n));
  vec2 interior=f-recede*.122;
  vec2 reveal=smoothstep(-span,span,min(interior,1.-interior)-margin);
  float depth=.16+.84*reveal.x*reveal.y;
  float blind=1.-smoothstep(.16,.25,abs(interior.y-.61));
  float transom=smoothstep(.27,.36,interior.y);
  float ceiling=.43+.84*transom+.4*blind;
  float light=frame.x*frame.y*max(litUnit,spine*.43)*depth*ceiling*substation;
  float response=p.x<0.?uSluices.x:uSluices.y;
  float power=.66-.48*uAlarm+.19*response+.32*uRestored;
  float district=.55+.48*variant;
  float distant=texture2D(uAtlas,st*.0146).g;
  vec3 colour=mix(vec3(1.83,.565,.12),vec3(1.21,.91,.67),plan);
  colour=mix(colour,vec3(.25,.72,1.23),max(.62*spine,step(.941,plan)));
  vec3 nearCol=colour*light*(.26+.82*unit)*(.44+.76*blockLight);
  vec3 farCol=vec3(1.39,.75,.429)*distant*(.88+.36*variant);
  return mix(farCol,nearCol,resolved)*power*district;
}
void main(){
  vec3 p=vWorld;
  vec3 v=normalize(uEye-p);
  float dist=distance(uEye,p);
  float i=floor(vPaint.x+.5),seed=vPaint.y;
  vec3 N=normalize(vNormal);
  vec3 baseNormal=N;
  vec2 coord=vTex*.039;
  vec4 plate=texture2D(uAlloy,coord);
  vec4 detail=texture2D(uAtlas,coord*1.36);
  vec3 diffuse=weather(i);
  if(i==21.){
    vec3 hull=mix(vec3(.05,.079,.1),vec3(.45,.41,.37),smoothstep(.13,.61,vObject.y+.32));
    vec3 light=seed>.83?SEA*2.14:GOLD;
    float tail=1.-smoothstep(-.894,-.69,vObject.z);
    float lamps=smoothstep(.88,1.54,abs(vObject.x));
    float port=1.-smoothstep(.057,.15,abs(vObject.y-.21));
    vec3 cabin=hull*(.14+.42*sat(dot(N,SUN))+.29*plate.b);
    float nacelle=1.-smoothstep(.033,.088,abs(abs(vObject.x)-.41));
    float cowl=smoothstep(.11,.34,vObject.y);
    cabin=mix(cabin,vec3(.017,.047,.065)+.28*SEA*positive(dot(reflect(-v,N),SUN),16.),cowl);
    cabin+=GOLD*nacelle*.17;
    cabin+=light*vPaint.z*(.19*port+.42*lamps+1.16*tail);
    gl_FragColor=vec4(atmosphere(cabin,p),1.);
    return;
  }
  if((i>=5.&&i<=10.)||i==17.||i==16.){
    vec3 lamp=tint(i);
    if((i==5.||i==6.)&&(abs(vPaint.z-.42)<.001||abs(vPaint.z-.24)<.001)){
      float lock=p.x<0.?uSluices.x:uSluices.y;
      float flash=.5+.5*cos(uTime*5.4+p.x*.036+p.z*.017);
      lamp=mix(lamp,vec3(.13,1.46,1.18),lock*.94);
      lamp=mix(lamp,vec3(2.2,.29,.031)*(.27+.97*flash),uAlarm*(1.-lock));
    }
    if(i==17.)lamp*=.68+.28*sin(seed*41.+uTime*.88);
    if(i==5.&&distance(p,vec3(-131.,25.,-1485.))<36.)
      lamp=mix(vec3(.12,.31,.39),GOLD,smoothstep(.31,.6,uBell));
    if(i==6.&&distance(p,vec3(.0,-103.,-2270.))<36.)
      lamp=mix(lamp,vec3(.082,1.63,1.29),uWound);
    if(i==16.){
      bool divingBell=distance(p,vec3(-131.,25.,-1485.))<37.;
      bool pump=distance(p,vec3(.0,-103.,-2270.))<36.;
      float filled=p.x<0.?uSluices.x:uSluices.y;
      vec3 c=divingBell?mix(vec3(.08,.193,.21),GOLD,smoothstep(.31,.6,uBell)):
        mix(GOLD,vec3(.082,1.63,1.29),pump?uWound:filled);
      float a=atan(vObject.y,vObject.x);
      float r=length(vObject.xy);
      float pupil=1.-smoothstep(.019,.234+plate.w*.051,r);
      float rim=exp(-68.*abs(r-.386));
      float slit=positive(.5+.5*cos(37.*a+9.*r),3.1);
      float iris=smoothstep(.147,.289,r)*(1.-smoothstep(.319,.372,r));
      float index=positive(.5+.5*cos(12.*a),11.);
      lamp=c*(.051+.16*plate.r+rim*(.91+index)+iris*(.43+.55*slit)+pupil*1.47);
      lamp+=vec3(.47,.67,.73)*positive(dot(reflect(-v,N),SUN),38.);
    }
    if(i==17.&&abs(vPaint.z-.44)<.001){
      // The tilted crown carries a dark conduit with a broken diffuser.
      float angle=atan(vObject.y,vObject.x)/TAU+.5;
      float lug=abs(fract(40.*angle)-.5);
      float clear=smoothstep(.31,.49,lug);
      float width=1.-smoothstep(.003,.01,abs(vObject.z));
      lamp*=.095+.74*width*(1.-clear);
    }
    if(i==17.&&abs(vPaint.z-.61)<.001){
      float frame=abs(fract(vObject.y*8.)-.5);
      lamp*=.084+.81*(1.-smoothstep(.36,.47,frame));
    }
    if(i==6.&&abs(vPaint.z-.53)<.001){
      float frame=abs(fract(atan(vObject.z,vObject.x)*60./TAU)-.5);
      lamp*=.13+.71*(1.-smoothstep(.34,.46,frame));
    }
    float power=vPaint.z*(.61+.47*plate.b+.21*detail.r);
    gl_FragColor=vec4(atmosphere(lamp*power,p),1.);
    return;
  }
  bool gilt=i==2.||i==12.;
  bool pearl=i==13.;
  bool glass=i==20.||i==11.;
  bool city=i==4.;
  vec2 etched=cloud(coord*.39);
  float stain=clamp(.39*etched.x+.42*etched.y+.33*plate.w,0.,1.);
  float roughness=.19+.33*stain+.083*detail.r;
  vec2 slope=(plate.rg-.5)*.6;
  if(uCoarse<.5&&dist<310.){
    vec4 micro=texture2D(uAlloy,coord*6.44);
    slope+=(micro.rg-.5)*.14;
    roughness+=.13*micro.w;
  }
  // Infer a tangent frame from each physical facet, including the
  // mirrored underside of a dish and the tops of wet access covers.
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec2 ds=dFdx(vTex),dt=dFdy(vTex);
  vec3 a=cross(dy,N),b=cross(N,dx);
  vec3 east=a*ds.x+b*dt.x,north=a*ds.y+b*dt.y;
  float norm=inversesqrt(max(1.e-12,max(dot(east,east),dot(north,north))));
  N=normalize(N+(east*slope.x+north*slope.y)*norm*(glass?.09:.79));
  if(glass)roughness*=.54;
  if(gilt){
    diffuse=mix(diffuse,vec3(.073,.193,.174),smoothstep(.623,.96,stain)*.58);
    roughness*=.68;
    diffuse*=vec3(.59,.33,.23);
  }
  float sunlit=shelter(p,baseNormal);
  float incidence=sat(dot(N,SUN))*(.095+.905*sunlit);
  float fresnel=positive(1.-sat(dot(N,v)),4.);
  float specWeight=pearl?.29:glass?.88:gilt?.71:.54;
  float occlusion=(.46+.63*plate.z)*(.61+.41*detail.r);
  float ceiling=sat(.45+N.y*.51);
  vec3 R=reflect(-v,N);
  float skyline=exp(-abs(R.y+.242)*19.);
  float edge=exp(-abs(R.y-.54)*15.);
  float towers=.26+.67*sq(cos(atan(R.x,R.z)*8.+seed*.23));
  vec3 spec=vec3(.014,.026,.048)+GOLD*towers*skyline*.414;
  spec+=SEA*(.168*sat(R.y)+.39*edge);
  if(uCoarse<.5&&(glass||gilt||vPaint.z<0.)){
    spec=mix(spec,vaultReflection(R,p,roughness),glass?.95:.8);
  }
  vec3 H=normalize(SUN+v);
  float nh=sat(dot(N,H));
  float alpha=sq(roughness);
  float gloss=sq(alpha)/max(.0001,sq(1.+sq(nh)*(sq(alpha)-1.)));
  float highlight=positive(dot(R,SUN),57.)+2.21*positive(dot(R,SUN),293.);
  spec+=vec3(.76,1.01,.874)*(.83*highlight*sunlit+.089*min(10.,gloss)*incidence);
  float caustic=lightMap(plane(p));
  vec3 light=vec3(.028,.056,.063)+vec3(.039,.12,.118)*ceiling;
  light+=vec3(.578,.89,.86)*incidence*(.37+.67*caustic);
  light+=GOLD*(.095*sat(-N.y)+.087*sat(dot(N,-SUN)));
  vec3 material=diffuse*(.46+.75*detail.r);
  if(gilt)material*=vec3(.98,.92,.77)*(.58+.5*detail.r);
  if(i==3.)material*=.71+.29*cos(vObject.y*91.);
  vec3 col=material*(light+spec*specWeight)*occlusion;
  col+=spec*fresnel*(.16+.73*specWeight);
  col+=SEA*(.048*fresnel+.021*detail.b);
  if(gilt)col+=spec*vec3(.57,.225,.108)*(.45+.6*plate.b);
  if(glass){
    float strut=abs(fract(atan(vObject.z,vObject.x)*12./TAU)-.5);
    float rib=smoothstep(.474,.495,strut);
    col=col*.41+spec*(.26+.63*fresnel)+GOLD*.068*rib*sunlit;
  }
  col*=.57+.43*sunlit;
  // Submerged cistern lids. Each service hatch has two concentric
  // seals and a fastener at its corner. Polar seams stay fixed on the
  // rotating instance. Fade the pattern before it starts to alias.
  if(vPaint.z<0.&&vNormal.y>.91&&uCoarse<.5){
    float angle=atan(vObject.z,vObject.x+.00001)/TAU;
    float radius=length(vObject.xz);
    vec2 polar=vec2(angle*32.,radius*28.);
    vec2 aa=min(fwidth(polar),vec2(1.));
    float close=1.-smoothstep(.15,.61,max(aa.x,aa.y));
    float thin=.02+.5*max(aa.x,aa.y);
    vec2 tile=abs(fract(polar)-.5);
    float gap=1.-smoothstep(.004,.013+thin,.5-max(tile.x,tile.y));
    float joint=1.-smoothstep(.005,.016+thin,abs(.437-max(tile.x,tile.y)));
    float lug=1.-smoothstep(.021,.039+thin,length(tile-vec2(.35)));
    float line=1.-smoothstep(.017,.051,abs(radius-.344));
    float hazard=smoothstep(.38,.59,fract(polar.x*2.+polar.y*.244));
    float grit=textureLod(uNoise,(floor(polar)+.5+floor(seed*40.))/512.,0.).g;
    // Deck water pools at seams, including a contact shadow just
    // outside the retaining collar. Slabs reflect the glassy ceiling.
    float wet=smoothstep(.42,.69,.53*etched.x+.31*plate.a+.16*grit);
    vec3 aged=col*(.54+.57*grit)+spec*wet*(.14+.59*fresnel)*plate.z;
    aged*=.43+.57*smoothstep(.342,.38,radius);
    aged*=1.-.56*gap-.19*joint;
    aged+=GOLD*(.031*joint+.097*lug+.085*line*hazard);
    col=mix(col,aged,close*smoothstep(.21,.32,radius));
  }
  if(city){
    float lid=smoothstep(.32,.51,abs(vObject.y));
    col=col*(.49-.15*lid)+rooms(p,vTex,seed,v,baseNormal)*(1.-.32*lid);
  }
  if(glass)col+=SEA*(.035+.09*fresnel)*caustic*(.16+.84*sunlit);
  vec3 glow=uBeacon-p;
  float distanceToBeacon=max(.02,length(glow));
  if(distanceToBeacon<128.){
    col+=GOLD*sq(sat(1.-distanceToBeacon/128.))*sat(dot(N,glow/distanceToBeacon))*.43;
  }
  col+=uAlarm*vec3(.29,.021,.0)*sat(-N.y)*(.55+.43*cos(2.22*uTime+seed*9.));
  gl_FragColor=vec4(atmosphere(col,p),1.);
}
