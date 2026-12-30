varying vec3 vLocal,vWorld,vNormal;
varying vec2 vUv;
varying float vPart,vCavity;
uniform vec3 uEye,uEast;
uniform float uMorning,uRegion,uCoarse;
uniform vec4 uGreeting;
uniform sampler2D uNoise,uStars,uAlloy;
uniform float uTime,uAsterClock;

#define ASTER
// ASTER_MATERIALS
// ASTER_MONITOR
// ASTER_CREW

float spot(float x,float r){
  float aa=max(.0001,fwidth(x)*.61);
  return 1.-smoothstep(r-aa,r+aa,abs(x));
}
float slots(float x,float radius){
  float w=fwidth(x);
  float aa=max(.0001,.61*w);
  return (1.-smoothstep(radius-aa,radius+aa,abs(fract(x+.5)-.5)))*(1.-smoothstep(.28,.91,w));
}

// Small engraved name and the star carried by this rescue launch.
// Distances are measured in cap heights so the letter strokes filter as
// a unit with the insignia, even when it is only a few pixels tall.
vec3 stencil(vec2 p){
  vec2 q=abs(p-vec2(1.13,0.));
  float ray=length(q);
  float star=spot(min(q.x,q.y)+.18*max(q.x,q.y),.131)*spot(ray,.774);
  star+=spot(ray-.529,.022)+spot(ray-.383,.019);
  vec2 t=p-vec2(2.61,0.);
  float a=segment(vec2(abs(t.x),t.y),vec2(.368,-.486),vec2(.01,.488));
  a=min(a,segment(t,vec2(-.225,-.139),vec2(.225,-.139)));
  t.x-=1.172;
  vec2 s=t.y>0.?t:-t;
  float h=segment(s,vec2(.321,.46),vec2(-.247,.46));
  h=min(h,segment(s,vec2(-.247,.46),vec2(-.348,.361)));
  h=min(h,segment(s,vec2(-.348,.361),vec2(-.348,.1)));
  h=min(h,segment(s,vec2(-.348,.1),vec2(-.249,.0)));
  h=min(h,segment(s,vec2(-.249,.0),vec2(.25,.0)));
  t.x-=1.169;
  float b=min(segment(t,vec2(-.372,.46),vec2(.372,.46)),segment(t,vec2(0.,.46),vec2(0.,-.471)));
  t.x-=1.16;
  float e=min(segment(t,vec2(-.31,-.46),vec2(-.31,.46)),segment(vec2(t.x,abs(t.y)),vec2(-.31,.46),vec2(.32,.46)));
  e=min(e,segment(t,vec2(-.31,0.),vec2(.218,0.)));
  t.x-=1.131;
  float r=segment(t,vec2(-.328,-.466),vec2(-.328,.46));
  r=min(r,segment(t,vec2(-.328,.46),vec2(.241,.46)));
  r=min(r,segment(t,vec2(.241,.46),vec2(.343,.355)));
  r=min(r,segment(t,vec2(.343,.355),vec2(.343,.067)));
  r=min(r,segment(t,vec2(.343,.067),vec2(.235,-.031)));
  r=min(r,segment(t,vec2(.235,-.031),vec2(-.318,-.031)));
  r=min(r,segment(t,vec2(.011,-.031),vec2(.364,-.47)));
  float title=spot(min(min(min(a,h),min(b,e)),r),.073);
  float mark=slots(p.x*7.47,.207)*spot(p.x-8.57,.449)*spot(p.y,.263);
  mark+=spot(p.y-.42,.026)*spot(p.x-8.57,.517);
  return vec3(.854,.764,.54)*title+vec3(.88,.503,.15)*(star+.43*mark);
}

// Match each instrument to its position on the console. These gauges
// belong to the cabin and obey the ordinary time stop, just like the adult.
vec3 instrumentLight(){
  vec2 uv=vUv;
  vec2 d=uv-.5;
  float edge=1.-smoothstep(.41,.5,max(abs(d.x),abs(d.y)));
  float scale=slots(d.x*8.,.029)+slots(d.y*8.,.029);
  vec3 c=vec3(.004,.016,.027)*(1.+.57*scale);
  if(vLocal.x<.705){
    float a=atan(d.y,d.x),r=length(d);
    float gain=vLocal.x<0.?.48:.77;
    float tick=slots(a*4.138,.13)*spot(r-.351,.039);
    float level=spot(r-.27,.016)*step(a,(gain-.5)*6.2831);
    float bearing=spot(r-.089,.021);
    c+=vec3(.045,.194,.321)*(tick+.56*spot(r-.309,.009));
    c+=vec3(.58,.274,.047)*(level+.43*bearing);
  }else if(vLocal.z>.088){
    vec2 g=d*vec2(1.,.74);
    float r=length(g);
    float angle=.639*uTime;
    float sweep=segment(g,vec2(0.),vec2(cos(angle),sin(angle))*.29);
    float ring=slots(r*9.71,.052)*spot(r,.328);
    c+=vec3(.056,.218,.351)*(.67*ring+spot(sweep,.008));
    c+=vec3(.777,.328,.047)*spot(length(g-vec2(-.146,.149)),.034);
  }else if(vLocal.z<-.088){
    float channels=slots(uv.x*11.,.267);
    float range=.44+.27*cos(floor(uv.x*11.)*7.91+.62*uTime);
    c+=vec3(.047,.268,.407)*channels*step(uv.y,range);
    c+=vec3(.669,.308,.077)*channels*spot(uv.y-range,.017);
  }else{
    float rate=uv.y-.5-.162*sin(uv.x*7.24+uTime*.813);
    c+=vec3(.091,.35,.489)*spot(rate,.018);
    c+=vec3(.614,.271,.041)*spot(rate-.083*sin(uv.x*29.),.011);
  }
  return c*edge;
}

void main(){
  vec3 eye=normalize(uEye-vWorld);
  vec3 n=normalize(vNormal);
  if(dot(eye,n)<0.)n=-n;
  float material=floor(vPart+.5);
  float rim=pow(1.-clamp(dot(eye,n),0.,1.),3.);
  vec3 sun=uRegion>10.5?uEast:normalize(vec3(.141,.084,-1.));
  vec3 planet=uRegion>10.5?normalize(vec3(.45,.26,.87)):normalize(vec3(0.,4.,-66.)-vWorld);
  vec3 sunlit=vec3(1.314,.98,.739)*max(0.,dot(n,sun))+vec3(.138,.164,.204)*(.46+.388*n.y);
  sunlit+=vec3(.28,.45,.88)*max(0.,dot(n,planet));
  vec2 p=vLocal.xy+vec2(.56,.91)*vLocal.z;
  vec3 grain=texture2D(uNoise,p*vec2(.504,2.112)).rgb;
  float clock=uAsterClock>=0.?uAsterClock:uTime;
  float drive=.22+.78*uGreeting.w;
  vec3 c;
  if((material>=7.&&material<=10.)||material==AS_Glove||(material>=16.&&material<=18.)||material>=40.){
    c=crew(material,n,eye,grain,rim,sunlit);
  }else if(material==AS_Ice){
    c=vec3(.128,1.259,2.29)*drive;
  }else if(material==AS_Honey){
    c=vec3(2.325,.958,.169);
  }else if(material==AS_White){
    c=vec3(2.95,2.714,2.346)*(.5+.5*drive);
  }else if(material==AS_Pulse){
    c=monitor()*.733;
  }else if(material==AS_Lamp){
    c=vec3(1.426,.741,.269)*(.739+.111*grain.b);
    if(uCoarse<.5&&vLocal.z>0.){
      // Heat breaks divide the close reading strip into six modules.
      float x=(vLocal.x-.003)*5.128205;
      float gasket=slots(x,.017);
      float lens=slots(x*22.,.174);
      float edge=smoothstep(.011,.0225,abs(vLocal.z-.256));
      c*=1.26-.71*gasket-.39*edge-.168*lens;
    }
  }else if(material==AS_Emitter){
    float r=1.-vUv.y;
    float arcs=smoothstep(.21,.67,r)*slots(vUv.x*32.+r*.219,.198);
    float swirl=.83+.17*cos(vUv.x*37.699+clock*3.-r*1.12);
    c=(vec3(.036,.69,1.48)*swirl+vec3(1.89,2.27,3.12)*pow(1.-r,4.))*(1.-arcs*.58)*drive;
    c+=vec3(.168,1.032,1.291)*drive*spot(r-.68,.039);
  }else if(material==AS_Field){
    float gradient=.78+.21*cos(6.283185*(vUv.x*3.-clock*.55));
    float rimLight=.88+.12*cos(vUv.y*12.5664);
    float phase=spot(fract(vUv.x*3.-clock*.194)-.5,.051);
    c=(vec3(.084,1.11,2.37)*gradient+vec3(.19,.485,.78)*phase)*drive*rimLight;
    c*=1.-.81*slots(vUv.x*48.,.071);
  }else if(material==AS_Display){
    c=instrumentLight();
  }else if(material==AS_Cabin||material==AS_Cushion||material==AS_Seat){
    vec3 tone=material==AS_Cushion?vec3(.186,.092,.045):vec3(.042,.061,.079);
    float ceiling=exp(-6.*abs(vLocal.y-.47));
    float sill=exp(-11.*abs(vLocal.y+.186));
    float panel=slots((vLocal.x+.21*vLocal.y)*97.,.25);
    c=tone*(.263+1.083*ceiling+.154*grain.g+.42*rim)*(1.-.14*panel);
    c+=vec3(.339,.136,.042)*ceiling*(.61+.39*grain.g)+vec3(.011,.042,.071)*sill;
    c*=1.-.787*vCavity;
    if(uCoarse<.5){
      vec3 lamp=vec3(clamp(.76*vLocal.x,-.57,.57),.472,.256);
      vec3 light=lamp-vLocal;
      float dist=length(light);
      float falloff=.027/(.049+dist*dist);
      float shade=hoodShadow(vLocal,lamp);
      c*=1.-.58*shade;
      c+=vec3(.81,.477,.211)*max(dot(vCabinNormal,light),0.)/max(.014,dist)*
        falloff*(1.-shade)*(1.-vCavity);
      if(vLocal.y>.429){
        vec2 lid=vLocal.xz-vec2(-.564,-.04);
        vec2 bolt=vec2(abs(fract(lid.x/.171+.5)-.5)*.171-.051,abs(lid.y)-.146);
        float cap=length(bolt);
        float slot=slots(lid.x*5.848,.274)*slots(lid.y*17.41,.049);
        c*=1.-.27*slot*(1.-smoothstep(.051,.098,abs(lid.y)));
        c*=1.-.84*spot(cap,.007);
        c+=vec3(.346,.24,.147)*spot(cap-.005,.0016);
      }
    }
    if(material==AS_Seat&&vLocal.z>.28){
      // The two resting gloves remain on the padded sill during the
      // wave. Their contact shadows tighten towards the fingertips.
      vec2 d=(vLocal.xz-vec2(-.161,.362))*vec2(9.67,16.3);
      vec2 e=(vLocal.xz-vec2(.084,.392))*vec2(12.1,19.6);
      float parent=segment(vLocal.xz,vec2(-.131,.403),vec2(-.08,.349));
      float child=segment(vLocal.xz,vec2(.088,.422),vec2(.141,.405));
      float distanceToGlove=min(parent,child);
      c*=1.-.702*(exp(-dot(d,d))+exp(-dot(e,e)));
      c*=1.-.835*exp(-distanceToGlove*distanceToGlove*2548.);
    }
  }else{
    // The hull shares a milled alloy map with the gauntlets. Lay the
    // long brush marks along the keel and wrap the casing about its axis.
    bool rubber=material==AS_Seal;
    bool gilded=material==AS_Brass||material==AS_Trim;
    bool carapace=material==AS_Shell||material==AS_Shield;
    bool glass=material==AS_Window||material==AS_Tint;
    bool steel=material==AS_Steel||material==AS_LeadingEdge;
    bool exposed=material==AS_Fin||material==AS_Petal||material==AS_Stator||material==AS_Grille;
    vec3 coat=vec3(.036,.055,.074);
    if(material==AS_Shell)coat=vec3(.074,.119,.162);
    if(material==AS_Shield)coat=vec3(.148,.209,.257);
    if(material==AS_Enamel||material==AS_Plate)coat=vec3(.508,.546,.549);
    if(material==AS_Fin)coat=vec3(.175,.236,.281);
    if(steel)coat=material==AS_Steel?vec3(.287,.338,.379):vec3(.446,.479,.498);
    if(gilded)coat=material==AS_Brass?vec3(.927,.515,.181):vec3(.558,.272,.103);
    if(rubber)coat=vec3(.014,.022,.029);
    if(glass)coat=vec3(.009,.041,.061);

    // Use the widest projection of each face. The tightly rolled lip of
    // a turbine would otherwise stretch one scratch around the full edge.
    vec3 gx=dFdx(vLocal),gy=dFdy(vLocal);
    vec3 plane=abs(cross(gx,gy));
    vec2 chart=vLocal.xy,derivativeX=gx.xy,derivativeY=gy.xy;
    if(material==AS_Stator||material==AS_Grille||material==AS_Petal){
      chart=vec2(vUv.x*2.,vUv.y*.367);
      derivativeX=dFdx(chart);derivativeY=dFdy(chart);
    }else if(plane.x>max(plane.y,plane.z)){
      chart=vLocal.zy;derivativeX=gx.zy;derivativeY=gy.zy;
    }else if(plane.y>plane.z){
      chart=vLocal.xz;derivativeX=gx.xz;derivativeY=gy.xz;
    }
    vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
    float weight=carapace?.696:exposed?.388:.167;
    float ao=1.-.859*vCavity,rough=glass?.15:rubber?.79:gilded?.251:steel?.294:carapace?.376:.483;
    float polish=glass?.98:rubber?.053:gilded?.91:steel?.858:exposed?.762:.559;
    if(uCoarse<.5&&!glass){
      vec4 relief=textureGrad(uAlloy,chart,derivativeX,derivativeY);
      vec3 brush=textureGrad(uAlloy,chart*vec2(.47,3.681),derivativeX*vec2(.47,3.681),derivativeY*vec2(.47,3.681)).rgb;
      vec2 slope=weight*(relief.rg-.5)+.147*(brush.rg-.5);
      vec3 h=cross(dy,n),v=cross(n,dx);
      vec3 tangent=h*derivativeX.x+v*derivativeY.x,bitangent=h*derivativeX.y+v*derivativeY.y;
      float scale=inversesqrt(max(1.e-16,max(dot(tangent,tangent),dot(bitangent,bitangent))));
      n=normalize(n+.517*scale*(tangent*slope.x+bitangent*slope.y));
      rough=clamp(rough+.154*(relief.a-.443)+.073*(grain.b-.5),.127,.84);
      ao*=.966+weight*(relief.b-.783)*.716+.084*(brush.b-.614);
      coat*=.788+.203*grain.g+.109*grain.b+.096*brush.b;
    }
    vec2 center=vLocal.xy-vec2(-1.062,.062);
    float radius=length(center);
    float recess=1.-smoothstep(.456,.579,radius);
    float occlusion=(1.-smoothstep(.201,.471,abs(vLocal.z)))*recess;
    ao*=1.-.756*occlusion;
    if(material==AS_Fin){
      ao*=.267+.61*smoothstep(.24,.435,radius);
      ao*=1.-.34*vUv.x;
    }
    if(material==AS_Stator||material==AS_Grille||material==AS_Petal){
      float count=material==AS_Stator?96.:material==AS_Grille?48.:22.;
      float vent=slots(vUv.x*count+.072*vUv.y,.31);
      coat=mix(vec3(.169,.252,.323),vec3(.008,.019,.024),vent);
      ao*=1.-.729*vent;
    }
    if(carapace){
      float outer=abs(vLocal.z);
      float seam=slots((vLocal.x+.081*abs(vLocal.y)-.094*outer)*2.829,.008);
      float fastener=slots((vLocal.x-.033)*2.829,.016)*slots(outer*7.83,.039);
      coat*=1.-.566*seam-.628*fastener;
      ao*=1.-.35*seam;
    }
    if(glass){
      vec2 edge=min(vUv,1.-vUv);
      float perimeter=min(edge.x,edge.y);
      ao=mix(.74,1.,ao)*(.19+.81*smoothstep(.009,.083,perimeter));
      coat+=vec3(.021,.069,.091)*smoothstep(.07,.84,vUv.y);
      // Slight pillow curvature in the polarising film. Keep the pressure
      // sheet and collision triangles planar.
      vec3 tangent=normalize(cross(vec3(.001,1.,.001),n));
      n=normalize(n+.104*tangent*(vUv.x-.5)+.067*cross(n,tangent)*(vUv.y-.5));
    }

    // Separate diffuse skylight, polished reflections and the tiny
    // specular lobe. The key changes with the returning sunrise.
    vec3 keyColour=vec3(1.27,.873,.539),fillColour=vec3(.196,.498,.864);
    if(uRegion>10.5){
      keyColour=mix(vec3(.12,.153,.407),vec3(2.171,.89,.253),uMorning);
      fillColour=mix(vec3(.214,.306,.597),vec3(.704,.615,.582),uMorning);
    }
    vec3 light=vec3(.132,.173,.238)*(.867+.59*n.y)+keyColour*(.13+.823*max(dot(n,sun),0.));
    light+=fillColour*(.067+.387*max(dot(n,planet),0.));
    vec3 ray=reflect(-eye,n);
    float low=smoothstep(-.567,.571,ray.y);
    vec3 reflected=mix(vec3(.022,.046,.077),vec3(.439,.392,.318),low);
    float yaw=atan(ray.x,ray.z);
    float posts=smoothstep(.58,.958,cos(yaw*39.+.364*sin(yaw*12.)));
    float skyline=exp(-abs(ray.y-.134)*3.01);
    reflected*=1.-.719*posts*skyline;
    reflected+=vec3(.81,.672,.458)*exp2(-abs(ray.y-.107)*23.)*(1.-.79*posts);
    reflected+=vec3(.583,.809,1.04)*exp2(-abs(ray.y+.482)*19.);
    reflected+=vec3(.642,.897,1.21)*exp2(-abs(abs(ray.x)-.876)*53.);
    float key=max(dot(ray,sun),0.);
    float focus=max(dot(ray,planet),0.);
    reflected+=keyColour*(.93*pow(key,13.)+3.1*pow(key,149.));
    reflected+=fillColour*(.81*pow(focus,19.)+1.27*pow(focus,76.));
    if(uCoarse<.5){
      vec2 sky=vec2(.5+atan(ray.x,-ray.z)*.159155,.5+asin(clamp(ray.y,-1.,1.))*.31831);
      vec3 stars=textureLod(uStars,sky,2.+rough*4.).rgb;
      reflected+=stars*stars*.943;
    }
    float ndv=clamp(dot(n,eye),0.,1.);
    float grazing=pow(1.-ndv,4.);
    float nh=max(0.,dot(n,normalize(sun+eye)));
    float a2=rough*rough*rough*rough,b=nh*nh*(a2-1.)+1.;
    float spec=min(4.2,.044*a2/max(1.e-6,b*b))*max(dot(sun,n),0.);
    vec3 f0=mix(vec3(.043),coat,polish);
    vec3 fresnel=mix(f0,vec3(1.),grazing);
    c=coat*light*(.86-.497*polish)+fresnel*(reflected*(.944-.347*rough)+spec*keyColour);
    c*=clamp(ao,.058,1.09);
    // Cooler light escaping into the vane bed, and the sleeper cabin
    // reflected in the inside edges of the coaming.
    c+=vec3(.017,.178,.315)*drive*ao*recess*exp(-10.*abs(radius-.126));
    c+=vec3(.022,.128,.243)*drive*ao*exp(-44.*abs(radius-.534))*(.42+.58*rim);
    if(material==AS_Nameplate){
      c*=.61;
      c+=stencil(vec2(vUv.x*9.66,(vUv.y-.5)*1.47))*(.71+.33*grain.g);
    }
    if(glass){
      float well=1.-smoothstep(.001,.039,min(min(vUv.x,vUv.y),min(1.-vUv.x,1.-vUv.y)));
      float band=exp(-15.*abs(vUv.x-.731+.237*vUv.y));
      float shade=exp(-9.*abs(vUv.y-.902+.113*vUv.x));
      float seal=spot(min(vUv.x,1.-vUv.x)-.062,.002);
      float heat=slots(vUv.y*31.,.041)*(.27+.73*seal);
      c+=vec3(.061,.109,.176)*(band+.42*shade+.429*heat);
      c+=vec3(.183,.192,.185)*(1.-well)*seal;
      c+=vec3(.167,.174,.217)*skyline*(1.-posts)*.31;
    }
    if(uRegion>10.5)c*=mix(vec3(.169,.229,.429),vec3(.986,.826,.741),uMorning);
  }
  if(uRegion>10.5){
    float m=1.-exp(-length(uEye-vWorld)*.00179);
    c=mix(c,mix(vec3(.057,.047,.112),vec3(.676,.392,.24),uMorning),m);
  }
  gl_FragColor=vec4(c,1.);
}
