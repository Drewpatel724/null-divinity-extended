precision highp float;
varying vec2 vPlate,vSpan;
varying vec3 vWorld,vTangent,vBitangent,vCode;
uniform vec3 uEye,uSun,uHole,uPulseCenter,uPulseColor,uStorm;
uniform sampler2D uAlloy,uNoise,uStars,uInks,uAtlas;
uniform float uAge,uTime,uCoarse,uPulse,uThunder;
const float TAU=6.2831853;
float sat(float f){return clamp(f,0.,1.);}
float sq(float x){return x*x;}
float line(float d,float w,float aa){
  return 1.-smoothstep(max(.0,w-aa),w+aa,abs(d));
}
float octagon(vec2 p){
  p=abs(p);
  return max(max(p.x,p.y),.707107*(p.x+p.y));
}
float pitch(float x){return abs(fract(x+.5)-.5);}
vec3 paint(float tile,vec2 q,vec2 footprint){
  float extent=max(abs(q.x),abs(q.y));
  if(extent>=.5)return vec3(0.);
  vec2 cell=vec2(mod(tile,4.),floor(tile/4.));
  vec2 uv=(cell+vec2(.5)+vec2(q.x,-q.y))*.25;
  // Explicit footprint stays valid in the small decal branches. Fade
  // before the coarsest mips start to sample neighbouring stencil cells.
  float texels=max(footprint.x*256.,footprint.y*128.);
  vec3 mark=textureLod(uInks,vec2(uv.x,1.-uv.y),clamp(log2(texels),0.,4.25)).rgb;
  return mark*(1.-smoothstep(.46,.5,extent))*(1.-smoothstep(12.,36.,texels));
}
float lobe(vec3 view,vec3 halfVector,vec3 normal,float ax,float ay){
  float nh=max(0.,dot(halfVector,normal));
  float d=sq(dot(halfVector,vTangent)/ax)+sq(dot(halfVector,vBitangent)/ay)+nh*nh;
  float fresnel=.085+.915*pow(1.-sat(dot(halfVector,view)),5.);
  return min(5.2,fresnel/(ax*ay*max(.45,d*d)));
}

void main(){
  vec2 uv=vPlate,p=uv*vSpan;
  vec3 n=normalize(cross(vTangent,vBitangent));
  vec3 v=uEye-vWorld;
  float dist=length(v);
  v/=max(.001,dist);
  vec3 S=normalize(uSun-vWorld),B=normalize(uHole-vWorld);
  vec2 dx=dFdx(p),dy=dFdy(p);
  float pixel=max(.0002,max(length(dx),length(dy)));
  vec2 aa=max(vec2(.00001),vec2(length(vec2(dx.x,dy.x)),length(vec2(dx.y,dy.y))))/vSpan;
  float code=floor(vCode.x+.5),serial=floor(vCode.y+.5),j=vCode.z;
  bool coarse=uCoarse>.5;
  vec2 local=vec2(dot(v,vTangent),dot(v,vBitangent))/max(.12,dot(v,n));
  if(code==4.?length(uv)>.5:dot(abs(uv),vec2(1.))>.9255)discard;

  float live=1.-step(.5,uAge),lost=step(1.5,uAge);
  vec3 warm=mix(vec3(1.,.49,.166),vec3(.31,.51,1.),lost);
  vec3 signal=mix(vec3(.063,.58,1.),vec3(1.,.58,.18),live);
  signal=mix(signal,vec3(.58,.21,1.),lost);
  vec3 enamel=mix(vec3(.68,.672,.623),vec3(.263,.316,.38),step(.506,j));
  vec3 pale=vec3(.91,.863,.71),iron=vec3(.185,.215,.251),coal=vec3(.037,.049,.065);
  vec3 bronze=vec3(.57,.246,.071),ochre=vec3(.97,.36,.034);
  vec3 dye=mix(vec3(.102,.256,.314),vec3(.58,.145,.046),step(.51,fract(serial*.37)));
  vec3 ink=vec3(0.),emit=vec3(0.);
  vec2 slope=vec2(0.);
  float ao=1.,rough=.34,anisotropy=1.,gloss=.64,aperture=1.;
  vec3 base=iron;
  float scale=min(vSpan.x,vSpan.y);
  float fine=coarse?0.:1.-smoothstep(42.,124.,dist);
  vec2 st=p*.136+vec2(j*2.84,serial*.139);
  vec3 cloud=textureGrad(uNoise,st,dx*.136,dy*.136).rgb;
  vec3 dust=cloud;
  vec2 mill=vec2(.5);
  if(fine>.001){
    vec4 steelMap=textureGrad(uAlloy,p*.316+j,dx*.316,dy*.316);
    dust=textureGrad(uNoise,p*vec2(.41,1.74)+j,dx*vec2(.41,1.74),dy*vec2(.41,1.74)).rgb;
    mill=vec2(textureGrad(uAtlas,p*.063+j,dx*.063,dy*.063).r,
      textureGrad(uAtlas,p.yx*.318-j,dx.yx*.318,dy.yx*.318).r);
    slope+=fine*((steelMap.rg*2.-1.)*.287+.055*(dust.rg-.5));
    rough+=fine*(steelMap.a-.46)*.23;
    ao*=mix(1.,sat(.23+.98*steelMap.b),fine);
  }
  float runoff=smoothstep(.31,.93,cloud.x*.61+dust.x*.52);
  vec2 span=abs(uv);
  vec2 edge=(.5-span)*vSpan;
  float seam=min(min(edge.x,edge.y),(.926-span.x-span.y)*scale*.71);

  if(code==0.){
    // Folded graphite leaves. The fine transverse fins turn into a
    // continuous brushed highlight when the camera can no longer resolve
    // their pitch. Insulated return pipes cross the fins at right angles.
    float cycles=clamp(floor(vSpan.y/.145),23.,78.);
    float resolve=1.-smoothstep(.19,.58,aa.y*cycles);
    float a=(uv.y+.46)*cycles;
    float crest=cos(TAU*a);
    float b=(uv.x+.5)*6.;
    float joint=pitch(b);
    float pipe=line(joint,.087,aa.x*5.);
    float channel=line(joint,.138,aa.x*5.);
    float patina=sat(.14+.49*cloud.x+.41*cloud.g-.34*j);
    vec3 tint=mix(vec3(.051,.078,.124),vec3(.286,.119,.057),patina);
    base=mix(tint*.59,tint*1.35,.5+.5*crest*resolve);
    base*=1.-.67*channel;
    base=mix(base,mix(vec3(.346,.38,.406),bronze,.09+.41*cloud.g),pipe);
    float throat=line(pitch(uv.y*4.+.5),.02,aa.y*3.);
    base*=1.-.48*throat*(1.-pipe);
    slope.y+=.59*sin(TAU*a)*resolve*(1.-pipe);
    slope.x+=-.46*sin(23.*(fract(b+.5)-.5))*pipe;
    ao*=.71+.16*crest*resolve;
    rough*=.88;anisotropy=.27;
    float bar=line(edge.y-.118,.067,pixel);
    base=mix(base,iron,bar);
    float glow=line(joint-.154,.013,aa.x*5.)*(1.-smoothstep(.004,.039,aa.x));
    emit+=warm*(.026+.15*live)*glow*(.47+cloud.x);
    ink=paint(9.,(uv-vec2(.304,-.336))/vec2(.236,.133),aa/vec2(.236,.133))*step(.64,j);
  }else if(code==1.){
    // Registry and pressure seal. The hatch sits behind two distinct
    // gaskets, with the dial carried on a separate machined shoulder.
    float ring=p.x/vSpan.y;
    vec2 h=vec2(ring-.242*vSpan.x/vSpan.y,uv.y);
    float r=octagon(h),b=aa.y;
    float seal=line(r-.348,.042,b);
    base=mix(dye,coal,.6);
    base=mix(base,iron,step(-.065,uv.x));
    base=mix(base,dye,line(uv.x+.075,.078,aa.x));
    float groove=line(uv.y+.31,.031,b);
    base=mix(base,coal,groove);
    base=mix(base,bronze,line(uv.y+.31,.006,b));
    base=mix(base,coal,seal);
    base=mix(base,bronze,line(r-.366,.008,b));
    base=mix(base,iron,1.-smoothstep(.276,.29,r));
    base=mix(base,enamel,line(r-.308,.016,b));
    base=mix(base,coal,line(h.x,.012,b)*(1.-step(.292,r)));
    float cut=line(r-.31,.036,b);
    slope-=.32*cut*h/max(.001,length(h));
    ao*=1.-.61*seal;
    vec2 knob=h-vec2(.106,-.071);
    float dial=length(knob);
    base=mix(base,coal,1.-smoothstep(.072,.079,dial));
    base=mix(base,bronze,line(dial-.061,.009,b));
    base=mix(base,iron,line(dial-.026,.015,b));
    slope+=.39*knob/max(.001,dial)*line(dial-.052,.012,b);
    emit+=signal*line(dial-.033,.008,b)*.53;
    ink=paint(serial-1.,(uv-vec2(-.295,.047))/vec2(.353,.749),aa/vec2(.353,.749));
    ink+=paint(10.,(uv-vec2(.039,-.182))/vec2(.139,.329),aa/vec2(.139,.329));
    float bars=line(uv.y-.41,.031,aa.y)*line(uv.x-.07,.273,aa.x);
    base=mix(base,mix(coal,ochre,step(.48,fract((p.x-p.y)*2.1))),bars*(1.-smoothstep(.08,.27,pixel)));
  }else if(code==2.){
    // Trace into a shallow row of cabins behind the armoured glass.
    // The ceiling, back and return walls move independently of the sill.
    vec2 num=vec2(clamp(floor(vSpan.x/1.65),3.,10.),2.);
    vec2 chart=(uv+.5)*num;
    vec2 cell=fract(chart)-.5;
    vec2 ray=-local*num/vSpan*1.67;
    vec2 reach=(vec2(.49)-sign(ray)*cell)/max(abs(ray),vec2(.0001));
    float depth=min(1.,min(reach.x,reach.y));
    vec2 back=cell+ray*depth;
    vec2 grid=abs(cell);
    float grate=1.-smoothstep(.39,.46,max(grid.x,grid.y));
    float room=fract(dot(floor(chart),vec2(.317,.765))+j*3.21);
    float on=smoothstep(.32+lost*.29-live*.24,.53+lost*.29-live*.24,room);
    vec3 warmCabin=mix(vec3(.89,.44,.132),vec3(.079,.526,.72),step(.763,room));
    float tube=line(back.y-.362,.046,aa.y*2.);
    float guide=line(back.y+.334,.017,aa.y*2.);
    float wall=(.063+.065*cloud.x)*sat(.37+back.y)*(.67+.33*depth);
    float frame=line(abs(back.x)-.393,.021,aa.x*num.x);
    emit=grate*warmCabin*(tube*1.23+guide*.7+wall)*(1.-frame*.86)*(.081+.919*on);
    if(fine>0.){
      // A console lies between the glass and the distant cabin wall.
      // Only a ray that first crossed the console plane sees its lights.
      vec2 deck=cell+ray*.43;
      float isDeck=grate*step(.43,depth)*fine;
      float rack=line(deck.x-((room-.5)*.26),.29,.021)*line(deck.y+.193,.077,.019);
      float support=line(abs(deck.x)-.231,.025,.021)*step(deck.y,-.17);
      float leds=line(pitch(deck.x*7.),.15,aa.x*num.x*5.)*line(deck.y+.173,.01,aa.y*num.y);
      emit*=1.-isDeck*.89*max(rack,support);
      emit+=isDeck*signal*.53*rack*leds*on;
      emit+=warmCabin*grate*(.046+.16*on)*line(back.y+.012,.034,aa.y*num.y)*line(back.x,.242,.04);
    }
    base=mix(iron,vec3(.021,.066,.094),grate);
    rough=mix(.33,.128,grate);
    gloss=1.17;
    slope*=1.-.87*grate;
    ao*=1.-.32*line(max(grid.x,grid.y)-.42,.05,.02);
  }else if(code==3.){
    vec2 xy=p/vSpan.x;
    float r=length(xy),a=atan(xy.y,xy.x+1e-7);
    float b=aa.x;
    float plate=line(r-.218,.028,b);
    float planks=pitch(uv.y*18.);
    base=mix(iron,coal,line(uv.x,.351,b)*.77);
    base=mix(base,bronze,line(r-.324,.006,b));
    base=mix(base,iron*1.12,plate);
    base=mix(base,iron*.83,step(r,.187));
    base*=1.-.77*line(planks,.057,aa.y*14.)*step(.29,r);
    float circles=line(r-.164,.008,b)+line(r-.23,.004,b);
    float channel=line(uv.x,.006,b);
    base*=1.-.66*max(circles,channel);
    base=mix(base,bronze,line(abs(uv.x)-.339,.021,b));
    base=mix(base,ochre,line(abs(uv.x)-.377,.016,b)*step(.43,fract(uv.y*23.-sign(uv.x)*uv.x*18.)));
    float align=step(.38,cos(a*16.));
    emit+=signal*circles*align*.43;
    emit+=warm*line(r-.207,.004,b)*(.32+.29*sin(a*6.+uTime*.93));
    base*=1.-.71*line(pitch(uv.x*9.),.051,aa.x*9.)*step(.299,r);
    // The inner transfer lock has overlapping radial shutters, a cam
    // track and an off-centre patch of light from the inspection head.
    if(r<.156){
      float sector=a*10./TAU-r*4.21;
      float face=fract(sector);
      float cut=line(pitch(sector),.049,b*17.);
      float resolve=smoothstep(.018,.064,r)*(1.-smoothstep(.003,.014,b));
      float cam=line(r-.116,.008,b),rim=line(r-.146,.006,b);
      float dog=line(pitch(a*5./TAU),.11,b*8.)*line(r-.119,.017,b);
      base=mix(coal,iron,.42+(.18+.46*face)*resolve);
      base=mix(base,bronze,dog*.89);
      base=mix(base,iron*1.32,cam+rim);
      base*=1.-.83*cut*resolve;
      base=mix(base,coal,1.-smoothstep(.029,.033,r));
      slope+=vec2(-xy.y,xy.x)*(1.41-6.4*cut)*resolve;
      slope+=xy*cam*1.83;
      ao*=.67+.13*face*resolve+.15*dog;
      float phase=uTime*(.39+.43*live)+(serial-1.)*2.357;
      vec2 head=vec2(3.9*sin(phase*.87),-1.+12.*sin(phase))/111.32;
      float scan=exp(-sq(length(head-xy)/.042));
      emit+=signal*(.17*scan+.47*line(r-.039,.003,b)*step(.2,cos(a*10.)));
      emit+=warm*.21*dog*line(r-.122,.003,b);
    }
    ink=paint(13.,(uv-vec2(.153,.271))/vec2(.282,.073),aa/vec2(.282,.073));
    ink+=paint(12.,(uv-vec2(-.182,-.282))/vec2(.117,.037),aa/vec2(.117,.037));
    slope-=plate*.154*xy/max(.01,r);
  }else if(code==4.){
    // A cold engine is a dark cavity with a residual hot annulus. In
    // the living age the iris glows and its inboard rotor still turns.
    // Intersect the inner conical shell behind the lip. At an oblique
    // view the nearer wall occludes the inner nozzle and its cooling fins.
    vec2 q=uv*2.;
    const float depth=.68,taper=1.05294;
    float a=dot(local,local)-taper*taper;
    float h=taper-dot(local,q);
    float c=dot(q,q)-1.,disc=h*h-a*c;
    float z=min(depth,-c/max(.0001,h+sqrt(max(0.,disc))));
    q-=local*z;
    float r=length(q),angle=atan(q.y,q.x+1e-7),t=z/depth;
    vec2 radial=q/max(.001,r);
    float b=2.*max(aa.x,aa.y);
    // Test the actual exit pupil from the shaded point, so a drive
    // facing away from the star is lit only by its residual heat.
    float axial=dot(n,S);
    vec2 light=q+z*vec2(dot(S,vTangent),dot(S,vBitangent))/max(.002,axial);
    aperture=step(.0,axial)*(1.-smoothstep(.91,1.07,length(light)));
    float ribs=angle/TAU*36.+.19*t;
    float ridge=line(pitch(ribs),.102,b*5.);
    float shoulder=1.-smoothstep(.261,.304,r);
    float rings=pitch(t*6.17+.31);
    float vents=line(rings,.066,b*6.);
    float holes=step(.65,cos(angle*36.));
    vec2 grain=vec2(.61,.43);
    float channel=.26;
    if(!coarse){
      vec2 st=vec2(angle*(3./TAU),t*.68+j);
      grain=textureLod(uNoise,st,max(0.,log2(b*251.))).rg;
      float resolve=1.-smoothstep(.008,.038,b);
      channel=resolve*line(pitch(ribs*3.),.154,b*16.);
    }
    float oxide=smoothstep(.217,.85,.64*grain.x+.31*cloud.x+.28*t);
    base=mix(vec3(.056,.082,.134),vec3(.237,.102,.052),oxide);
    base*=.74+.55*grain.y+.22*channel;
    base=mix(base,coal,shoulder);
    base*=1.-sat(ridge*.64+vents*.65);
    float rotor=angle/TAU*22.-2.3*r+live*uTime*.94;
    float blades=line(pitch(rotor),.18,b*12.)*line(r-.183,.079,b);
    base=mix(base,iron,blades*.61);
    base*=.21+.79*smoothstep(.073,.139,r);
    float arc=line(r-.278,.009,b)*.4+line(r-.326,.019,b)*.9;
    float slot=line(t-.642,.008,b);
    float fillet=line(t-.105,.023,b);
    float heat=(.098+.48*sq(cloud.r)+.72*sq(grain.r)+.39*sq(dust.g))*(1.-lost*.84+live*1.63);
    vec3 fire=mix(vec3(1.63,.291,.048),vec3(.59,.176,1.1),lost);
    float leak=line(r-.184,.007,b)*(1.-blades);
    float hotRibs=(1.-shoulder)*smoothstep(.31,.95,t)*ridge;
    float ducts=1.-.59*line(pitch(ribs/3.),.092,b*2.);
    float bell=exp(-abs(r-.334)*5.4);
    float reflection=bell*(.39+.49*grain.x+.19*channel+.22*oxide)*(1.-vents*.47);
    emit=fire*heat*(arc*1.58*ducts+slot*.27+hotRibs*.41+holes*fillet*.27+leak*.63);
    emit+=fire*(1.-lost*.92)*(.139+.69*live)*reflection*(.02+.98*smoothstep(.102,.279,r));
    emit+=vec3(1.87,1.14,.74)*live*exp(-r*10.)*(1.-.63*blades);
    emit+=warm*.039*blades*(1.-lost*.82);
    slope-=radial*(1.-shoulder)*(.91-.23*vents);
    slope+=vec2(-radial.y,radial.x)*(.44*(ridge+blades)-.064*channel);
    ao*=.22+.63*(1.-t);
    gloss*=.34+.46*aperture;
    seam=(.5-length(uv))*scale;
    rough*=.83;
  }else if(code==5.){
    // Sacrificial tiles with a rebate, inspection slots and repair patch.
    float b=max(aa.x,aa.y);
    vec2 inner=abs(uv-vec2(.018,.018));
    float lip=max(inner.x-.32,inner.y-.282);
    float joint=line(lip,.009,b);
    float groove=line(lip-.026,.006,b);
    base=mix(enamel,dye,.24);
    base*=.77+.23*step(.6,j);
    base=mix(base,coal,joint);
    base=mix(base,iron,groove);
    ao*=1.-.71*joint;
    slope+=.205*groove*sign(uv);
    base=mix(base,dye,line(uv.y+.36,.045,aa.y));
    float bank=line(uv.x-.203,.092,aa.x)*line(uv.y-.027,.162,aa.y);
    float slit=line(pitch(uv.y*39.),.231,aa.y*27.)*bank;
    base=mix(base,coal,slit);
    ao*=1.-slit*.42;
    float trim=line(uv.x-.072,.009,aa.x)*line(uv.y-.023,.262,aa.y);
    base=mix(base,iron,trim);
    ink=paint(15.,(uv-vec2(-.094,.139))/vec2(.313,.184),aa/vec2(.313,.184));
    ink+=paint(11.,(uv-vec2(-.112,-.153))/vec2(.23,.117),aa/vec2(.23,.117));
    float stripe=line(uv.y-.409,.026,aa.y)*line(uv.x+.12,.21,aa.x);
    base=mix(base,bronze,stripe);
  }else{
    vec2 xy=p/vSpan.x;
    float r=length(xy);
    base=mix(iron,coal,line(r-.246,.08,aa.x));
    base=mix(base,bronze,line(r-.239,.008,aa.x));
    base=mix(base,coal,line(uv.x,.011,aa.x)*step(r,.24));
    float ring=line(r-.271,.012,aa.x);
    emit=signal*ring*step(.25,cos(atan(xy.y,xy.x)*16.))*.86;
    ink=paint(14.,(uv-vec2(0.,.343))/vec2(.624,.061),aa/vec2(.624,.061));
    ink+=paint(10.,(uv-vec2(0.,-.351))/vec2(.526,.139),aa/vec2(.526,.139));
  }

  float score=line(seam-.046,.016,pixel);
  float abrasion=smoothstep(.56,.91,cloud.x*.64+dust.b*.6);
  float inkHold=sat(.971-.81*abrasion-.18*lost);
  base=mix(base,pale,sat(ink.r)*inkHold);
  base=mix(base,ochre,sat(ink.g)*inkHold);
  base=mix(base,coal,sat(ink.b)*inkHold);
  base=mix(base,iron,score*.6);
  ao*=1.-.58*line(seam,.069,pixel);
  ao*=.765+.2*cloud.g+.13*dust.r;
  base*=1.-runoff*.28;
  base*=mix(1.,clamp(.51+.64*mill.x+.51*mill.y,.38,1.39),fine);
  base=mix(base,vec3(.483,.51,.57),abrasion*.22);
  base*=mix(vec3(1.),vec3(.71,.48,.89),lost*.68);
  vec3 normal=normalize(n+slope.x*vTangent+slope.y*vBitangent);
  vec2 visible=coarse?vec2(1.):localShadow(vWorld,n,dist);
  visible.x*=aperture;
  vec3 reflection=reflect(-v,normal);
  float ndv=sat(dot(normal,v));
  float grazing=sq(sq(1.-ndv));
  float key=sat(dot(normal,S));
  float rim=sat(dot(normal,B));
  vec3 light=(.064+.049*max(0.,normal.y))*vec3(.61,.83,1.19);
  light+=visible.x*warm*(.025+.801*key);
  light+=vec3(.46,.48,.56)*rim*.45;
  vec3 image=vec3(.052,.092,.164)*(.74+.36*reflection.y);
  image+=signal*.24*exp(-abs(reflection.y+.139)*14.);
  if(!coarse){
    vec2 sky=vec2(.5+atan(reflection.x,-reflection.z)/TAU,.5+asin(clamp(reflection.y,-1.,1.))*2./TAU);
    vec3 field=textureLod(uStars,sky,3.+rough*4.).rgb;
    image+=field*field*.84;
    float hole=213./max(213.,length(uHole-vWorld));
    float gap=abs(length(B-reflection)-hole);
    image+=warm*.88*exp(-gap/(.019+.11*rough));
    float a=max(.093,.053+rough*rough*1.52);
    float spec=lobe(v,normalize(S+v),normal,max(.055,a*anisotropy),a*(2.-anisotropy));
    image+=warm*visible.x*spec*key*1.77;
  }else image+=warm*aperture*pow(sat(dot(S,reflection)),34.);
  image+=vec3(.92,.68,.52)*pow(sat(dot(B,reflection)),47.);
  vec3 col=base*light+image*(base*.68+vec3(.054))*gloss;
  col+=grazing*(image*.22+signal*.065);
  col=col*visible.y*ao+emit;
  if(uPulse>.001){
    vec3 delta=uPulseCenter-vWorld;
    col+=uPulseColor*(uPulse/(1.+.024*dot(delta,delta)))*(.3+.61*sat(dot(normal,normalize(delta))));
  }
  if(uThunder>.001){
    vec3 delta=uStorm-vWorld;
    col+=vec3(.13,.47,.85)*uThunder*(.09+.67*sat(dot(normal,normalize(delta))))/(1.+.00037*dot(delta,delta));
  }
  col=mix(col,vec3(.011,.027,.056),.7*(1.-exp(-dist*.00105)));
  gl_FragColor=vec4(max(vec3(.0002),col),1.);
}
