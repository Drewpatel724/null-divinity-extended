uniform float uReply;
uniform vec4 uReach;
varying vec2 vGaze;
varying vec3 vCabinNormal,vCabinEye,vCabinPosition;

float bell(vec2 p){return exp(-dot(p,p));}
float signalLine(float d,float width,float aa){
  return 1.-smoothstep(max(0.,width-aa),width+aa,abs(d));
}
// Soft shadow of each head on the shoulder webs and fittings. Project
// toward the nearest point of the actual overhead strip. Falloff widens
// as the fabric moves away from the shell. Positions are in cabin metres.
float hoodShadow(vec3 p,vec3 lamp){
  vec3 child=vec3(.105,.209,.236)+uReach.z*vec3(.009,.008,.011)-vec3(0.,.003*uReach.x,0.);
  vec3 beam=lamp-p;
  float norm=max(.00001,dot(beam,beam));
  vec3 a=child-p,b=vec3(-.241,.293,.145)-p;
  float t=clamp(dot(a,beam)/norm,0.,1.),u=clamp(dot(b,beam)/norm,0.,1.);
  float d=length(a-t*beam),e=length(b-u*beam);
  float shade=(1.-smoothstep(.104,.157+.087*t,d))*smoothstep(.005,.29,t);
  return max(shade,(1.-smoothstep(.111,.162+.087*u,e))*smoothstep(.005,.29,u));
}
vec3 aperture(bool young,float rim){
  // A dark filter looks through to two independently clocked optical
  // benches. Each bench reports the wearer's gaze to a visitor outside.
  vec2 p=(vUv*2.-1.)*vec2(1.,1.144);
  float clock=young&&uAsterClock>=0.?uAsterClock:uTime;
  float period=fract((young?.264:.209)*clock+.018*sin(clock*.78)+(young?.187:.731));
  float blink=smoothstep(.615,.647,period)*(1.-smoothstep(.654,.714,period));
  float response=young?uReply:0.;
  float greet=young?uGreeting.z:0.;
  vec3 n=normalize(vCabinNormal),eye=normalize(vCabinEye);
  vec3 r=reflect(-eye,n);
  float aa=max(.002,.57*length(fwidth(p)));
  float radial=length(vUv*2.-1.);
  vec3 carbon=vec3(.004,.011,.019);
  vec3 gold=vec3(1.86,.849,.181);
  vec3 blue=vec3(.073,1.261,2.24);
  vec3 lamp=young?mix(blue,gold,smoothstep(.06,.82,response)):gold;
  vec3 c=carbon+vec3(.017,.036,.049)*(.56+.44*r.y);
  // Overhead bars, port lamp and the gold strip beneath the sill.
  float brow=exp(-32.*abs(r.y-.742+.098*r.x))*smoothstep(.12,.52,p.y);
  float strip=signalLine(abs(r.x-.124)-.75,.033,.043)*smoothstep(-.22,.18,r.z);
  float secondSurface=uCoarse>.5?1.:.24;
  c+=vec3(1.428,.862,.374)*(.51*brow+.052*smoothstep(.47,.83,r.y))*secondSurface;
  c+=vec3(.097,.422,.866)*strip*(.064+.164*rim);
  c+=vec3(.071,.181,.28)*rim;
  // Warm reflections stay on the polycarbonate, independently of the
  // eyes behind it. The two arc-light glints follow the observer.
  float catchlight=bell((r.xy-vec2(-.442,.524))/vec2(.098,.059));
  c+=vec3(.826,.524,.237)*catchlight*smoothstep(.06,.59,r.z)*secondSurface;
  c+=vec3(.037,.064,.082)*smoothstep(.539,.87,r.x)*smoothstep(.15,.54,p.y);
  float shell=signalLine(radial-.741,.009,aa)*smoothstep(.17,.55,abs(p.y));
  float y=p.y+.14*abs(p.x)*abs(p.x)-.021;
  float level=abs(y);
  float bay=level+.21*max(0.,abs(p.x)-.36);
  float channel=young?.307:.204;
  float trench=1.-smoothstep(channel-.032-aa,channel+.033+aa,bay);
  c=mix(c,carbon*.56,trench*.71);
  c+=vec3(.314,.187,.067)*(.49*shell+.34*signalLine(bay-channel,.009,aa));
  vec2 aim=young?vGaze*1.13:vec2(.036,-.041);
  float side=sign(p.x-aim.x);
  vec2 o=vec2(aim.x+side*(young?.302:.276),aim.y+.019);
  vec2 q=p-o;
  float pulse=.823+.112*sin(clock*1.907)+.236*greet+.42*response;
  if(uCoarse<.5){
    // The physical eye is a recessed objective, with a knurled iris
    // and a floating emitter. Parallax separates it from the cover.
    vec2 offset=.069*(eye.xy-n.xy);
    q+=offset;
    vec2 cell=q*(young?vec2(1.):vec2(.84,1.24));
    float radius=young?.216:.179;
    float dist=length(cell)-radius;
    float shoulder=signalLine(dist,.017,aa);
    float socket=1.-smoothstep(-.018-aa,.003+aa,dist);
    float angle=atan(cell.y,cell.x+.00001);
    float tooth=sin(28.*angle)*(1.-smoothstep(.43,2.79,aa*29./radius));
    float lens=bell((cell+vec2(.045,-.059)+.28*offset)/vec2(.047,.021));
    float glint=max(0.,dot(cell,vec2(-3.,4.)));
    vec3 machine=vec3(.012,.028,.039)*(1.+.53*tooth)+vec3(.196,.128,.064)*pow(glint,3.);
    c*=1.-.51*socket;
    c+=machine*shoulder+vec3(.46,.66,.84)*lens*(1.-.89*max(blink,response));
    c+=lamp*.034*signalLine(dist+.046,.006,aa);
  }
  if(young){
    float soften=.183*greet+.44*response;
    float tilt=(1.-greet)*.099*side;
    q.y+=q.x*tilt;
    // A second blade inside the pressure shell narrows during a blink.
    // The child lifts her eyes into a pair of bright arcs on recognition.
    float d=length(q),a=atan(q.y,q.x+.00001);
    float reach=clamp(q.x/.149,-1.,1.);
    float arc=.026+.061*soften-(.013+.14*soften)*reach*reach;
    float lid=1.-smoothstep(.011-aa,.023+aa,abs(q.y-arc*blink)-.172*(1.-blink));
    float iris=signalLine(d-.124,.025,aa);
    float pupil=1.-smoothstep(.054-aa,.069+aa,d);
    float lash=signalLine(q.y-arc,.026,aa)*(1.-smoothstep(.12-aa,.159+aa,abs(q.x)));
    float tick=smoothstep(.31,.84,sin(a*16.+.375*clock));
    float band=signalLine(d-.191,.016,aa)*(.34+.66*tick);
    float glance=clamp(response+.26*greet+.9*blink,0.,1.);
    float core=mix(lid*(.763*iris+.185*pupil),lash,glance);
    c+=lamp*pulse*(core+.151*band+.138*exp(-9.*d));
    c+=vec3(.99,.714,.423)*.706*core*core;
    c+=vec3(.051,.321,.492)*signalLine(y+.381-.337*p.x*p.x,.009,aa)*signalLine(p.x,.27,.038);
  }else{
    float slit=signalLine(y-aim.y,.022,aa)*(1.-smoothstep(.61,.716,abs(p.x)));
    float open=1.-blink;
    float d=length(q*vec2(.71,1.));
    float iris=signalLine(d-.087,.019,aa);
    float blade=signalLine(q.x,.017,aa)*signalLine(q.y,.109*open,aa);
    c+=lamp*(slit*(.065+.134*open)+(.62*iris+.83*blade+.351*exp(-16.*d))*open)*pulse;
    c+=vec3(1.19,1.37,.86)*.716*blade*open;
  }
  float notch=signalLine(abs(p.x)-.559,.097,aa)*signalLine(y+.414,.006,aa);
  return c+lamp*(notch*.591+rim*.013);
}

// Angular filaments in the webbing and cuffs. Fade below the width of a
// pixel so the rescue launch can orbit away without the weave flashing.
float filament(float phase){
  float width=fwidth(phase);
  return sin(phase)*(1.-smoothstep(.74,3.14,width));
}
vec3 badge(vec2 uv){
  vec2 p=abs(uv-.5);
  float r=length(p),aa=max(.006,fwidth(r)*.6);
  float arms=min(p.x,p.y)+.212*max(p.x,p.y);
  float glint=1.-smoothstep(.062-aa,.065+aa,arms);
  float ring=1.-smoothstep(.009,.017+aa,abs(r-.232));
  float seam=1.-smoothstep(.009,.017+aa,abs(max(p.x,p.y)-.44));
  return vec3(.011,.027,.047)+vec3(1.08,.541,.17)*(glint+.84*ring)+vec3(.88,.817,.662)*.55*seam;
}
vec3 crew(float material,vec3 worldNormal,vec3 view,vec3 grain,float rim,vec3 sunlit){
  if(abs(material-16.5)<.75)return aperture(material>16.5,rim);
  if(material==45.)return vec3(.21,1.47,2.19);

  vec3 n=normalize(vCabinNormal),eye=normalize(vCabinEye);
  n*=dot(eye,n)<0.?-1.:1.;
  vec2 cloth=vLocal.xy+vLocal.z*vec2(.692,.711);
  vec3 thread=texture2D(uNoise,cloth*vec2(1.871,2.741)).rgb;
  bool hardware=material==41.||material==42.||material==44.;
  bool tailored=material==7.||material==52.||material==54.||material==56.;
  float relief=1.,wear=0.,ridge=0.;
  if(uCoarse<.5){
    // Differentiate a height field on the *moving* surface. The map
    // stays in the original cut of the fabric while its highlights
    // follow the elbow, palm and gusset as they rotate.
    vec3 dx=dFdx(vCabinPosition),dy=dFdy(vCabinPosition);
    vec3 e=cross(dy,n),f=cross(n,dx);
    float area=dot(dx,e);
    float height=0.;
    if(hardware){
      vec4 milling=texture2D(uAlloy,cloth*vec2(.947,1.484),.64);
      relief=clamp(.58+.52*milling.b,.46,1.12);
      wear=clamp((.407-milling.a)*2.8,-.54,.94);
      height=.00081*(milling.b-.7)+.000067*thread.b;
    }else if(tailored){
      float angle=6.283185*vUv.x;
      float u=vUv.y*(material==7.?85.:22.);
      float load=material==52.||material==56.?uReach.z*smoothstep(.24,.38,vLocal.x):0.;
      float pinch=3.1*sin(angle*2.+u*(.51-.023*load))+1.41*sin(angle*3.+1.73+.31*load);
      float pleat=sin(u+pinch+1.8*thread.r);
      float gather=sin(u*1.93+pinch+1.14*thread.g);
      float cuff=material==52.||material==56.?smoothstep(.12,.37,abs(vUv.y-.38)):1.;
      float fold=.36+.766*cuff;
      ridge=fold*(.64*pleat+.36*gather);
      height=fold*(.00184*pleat+.00077*gather)+.00055*thread.g+.00024*thread.b;
      relief=.89+.17*ridge+.086*thread.r;
    }else{
      height=.00021*thread.b+.00031*thread.g;
      relief=.89+.212*thread.g;
    }
    vec3 grad=e*dFdx(height)+f*dFdy(height);
    float fade=1.-smoothstep(.002,.009,max(length(dx),length(dy)));
    n=normalize(n-fade*sign(area)*grad/max(abs(area),length(grad)*1.89+1.e-11));
  }
  vec3 key=normalize(vec3(-.77,.79,.44)),fill=normalize(vec3(.818,.02,.413));
  vec3 diffuse=vec3(.133,.171,.181)+vec3(.794,.613,.478)*max(0.,dot(n,key))
    +vec3(.189,.357,.521)*max(0.,dot(n,fill));
  vec3 ray=reflect(-eye,n);
  vec3 spec=vec3(.193,.286,.323)*(.19+.49*smoothstep(-.1,.83,ray.y));
  spec+=vec3(.376,.683,.992)*pow(max(0.,dot(ray,fill)),18.);
  spec+=vec3(1.45,.84,.52)*pow(max(0.,dot(ray,key)),24.);
  spec+=vec3(.511,.967,1.46)*exp(-42.*abs(ray.x+.789))*smoothstep(-.57,.7,ray.z);
  spec+=vec3(1.63,1.04,.731)*exp(-21.*abs(ray.y-.62))*smoothstep(-.24,.59,ray.z);

  float metal=.03;
  vec3 tint=vec3(.019,.034,.052);
  if(material==7.||material==8.||material==54.){
    bool blue=material<7.5;
    vec3 navy=vLocal.x<-.09?vec3(.021,.047,.074):vec3(.032,.078,.116);
    tint=blue?navy:vec3(.715,.275,.047);
    metal=blue?.08:.23;
    vec2 fabric=cloth*vec2(1362.,1151.);
    float fiber=filament(fabric.x+1.59*sin(fabric.y))*filament(fabric.y);
    float fold=filament(vUv.y*(blue?153.:36.)+2.*sin(13.*vUv.x)+3.*thread.g);
    if(blue){
      // Quilting is bias-cut, pulled upward toward the two harness webs.
      vec2 weave=vec2(vUv.x*15.,vUv.y*26.+1.19*abs(sin(vUv.x*6.283185)));
      vec2 seam=weave.xx+weave.y*vec2(1.,-1.);
      vec2 width=fwidth(seam);
      vec2 score=1.-smoothstep(vec2(.011),vec2(.056)+.34*width,abs(fract(seam)-.5));
      score*=1.-smoothstep(vec2(.18),vec2(.78),width);
      tint*=1.-.373*max(score.x,score.y);
    }
    tint*=.847+.132*fold+.137*fiber+.184*thread.b;
  }else if(material==9.){
    tint=vec3(.47,.211,.119);
  }else if(material==40.){
    metal=.24;
  }else if(material==41.){
    tint=vec3(.143,.219,.281);metal=.873;
  }else if(material==42.){
    tint=vec3(.973,.502,.139);metal=.88;
  }else if(material==43.){
    vec3 cushion=vec3(.019,.027,.036)*(.46+.74*grain.g+.191*filament(vUv.x*1320.));
    cushion+=vec3(.094,.107,.11)*pow(max(0.,dot(n,key)),3.);
    return cushion*(1.-.411*vCavity);
  }else if(material==44.){
    tint=vec3(.221,.278,.327);metal=.79;
  }else if(material==46.){
    vec2 glove=vec2(sin(vUv.x*6.283185),vUv.y);
    float pad=bell((glove-vec2(-.49,.352))/vec2(.44,.215))
      +bell((glove-vec2(.573,.453))/vec2(.33,.234));
    float grip=1.-smoothstep(.067,.127,abs(glove.y-.622+.067*glove.x*glove.x));
    float seam=smoothstep(.897,.968,abs(glove.x));
    tint=mix(vec3(.581,.684,.73),vec3(.117,.163,.196),max(smoothstep(.27,.38,pad),.789*grip));
    float back=smoothstep(-.14,.14,-cos(vUv.x*6.283185));
    vec2 panel=abs(glove-vec2(0.,.46))*vec2(.53,1.09);
    float trim=max(panel.x,panel.y);
    float plate=1.-smoothstep(.243,.267,trim);
    float ribs=filament(92.*panel.y);
    float welt=1.-smoothstep(.004,.021,abs(trim-.294));
    vec3 shell=mix(vec3(.472,.557,.642),vec3(.092,.157,.182),plate);
    shell*=.93+.19*ribs*plate;
    shell+=vec3(.781,.469,.214)*welt;
    shell=mix(shell,vec3(.746,.596,.371),plate*(1.-smoothstep(.022,.048,panel.y)));
    metal=.444; tint=mix(tint,shell,back);
    tint*=1.-.72*seam;
    tint*=1.-.126*max(0.,filament(172.*glove.y+6.9*glove.x*glove.x));
    tint*=.891+.189*thread.b+.059*filament(vUv.y*146.);
  }else if(material==47.){
    float y=vUv.y;
    float seam=smoothstep(.876,.988,abs(sin(vUv.x*6.283185)));
    float pleat=1.-smoothstep(.009,.036,min(abs(y-.391),abs(y-.675)));
    float grip=smoothstep(.721,.766,y);
    float tread=filament(141.*y+2.5*cos(vUv.x*6.283));
    tint=mix(vec3(.539,.626,.713),vec3(.162,.193,.211),grip);
    metal=.376; tint*=.901+.213*thread.b-.456*pleat-.314*seam+.079*tread*grip;
  }else if(material==48.){
    float edge=abs(abs(vUv.x-.5)-.35);
    float tape=filament(vUv.y*504.);
    float seam=1.-smoothstep(.004,.023+fwidth(edge),edge);
    tint*=.72+.224*tape+.317*thread.b;
    tint+=vec3(.64,.431,.23)*seam*(.5+.5*filament(vUv.y*312.));
  }else if(material==49.){
    tint=vec3(.008,.016,.024);metal=.34;
    vec2 p=vUv-vec2(.477,.45);
    float arc=1.-smoothstep(.015,.026+fwidth(p.x),abs(length(p*vec2(1.43,1.))-.171));
    float grid=filament(79.*p.x);
    float readout=dot(p,vec2(.73,.14));
    tint+=vec3(.114,.443,.76)*arc*(.539+.362*grid);
    tint+=vec3(.196,.931,.949)*(1.-smoothstep(.002,.018,abs(readout)))*step(length(p),.123);
  }else if(material==50.){
    tint=vec3(.946,.771,.524)*(.879+.077*filament(vUv.x*164.));
  }else if(material==51.){
    tint=badge(vUv);
  }else if(material==52.||material==56.){
    bool upper=material==52.;
    float y=vUv.y;
    float strip=abs(y-(upper?.369:.809));
    float width=upper?.112:.08;
    float band=1.-smoothstep(width-.012,width,strip);
    float pin=1.-smoothstep(.006,.019,abs(strip-width*.697));
    float tape=vUv.x*18.8496+.352*sin(12.*y);
    float seam=smoothstep(.962,.994,abs(sin(tape)));
    seam*=1.-smoothstep(.24,.87,fwidth(tape));
    tint=(vLocal.x<-.113?vec3(.024,.075,.129):vec3(.052,.101,.146))*(1.-.14*seam);
    if(upper){
      float yoke=1.-smoothstep(.172,.188,y);
      tint=mix(tint,vec3(.121,.224,.272),yoke*.53);
    }
    tint=mix(tint,vec3(.689,.391,.126),band);
    tint=mix(tint,vec3(.792,.828,.899),pin);
    float quilt=filament(87.*y+2.54*sin(vUv.x*18.85));
    float sewn=1.-smoothstep(.001,.008+fwidth(y),abs(strip-width));
    tint*=.864+.11*quilt+.191*thread.b-.371*sewn;
    tint+=vec3(.073,.098,.11)*seam*(.54+.39*filament(252.*y))*(1.-band);
    if(uCoarse<.5){
      // Four stitched channels follow the surface of the compression
      // bladder. The last one continues under the closure at the cuff.
      float turn=vUv.x*4.+.031*sin(y*11.);
      float along=abs(fract(turn+.5)-.5);
      float line=signalLine(along-.027,.014,max(.001,fwidth(turn)*.52));
      float resolved=1.-smoothstep(.068,.31,fwidth(turn));
      float stitch=.52+.41*filament(238.*y);
      tint*=1.-.42*line*resolved;
      tint+=vec3(.14,.201,.223)*line*resolved*stitch*(1.-band);
    }
  }else if(material==55.){
    tint=vec3(.206,.216,.223)*(.76+.23*filament(vUv.x*182.));
  }else if(material==53.){
    tint=vec3(.073,.103,.125)*(.73+.272*filament(vUv.y*194.));
  }
  if(hardware&&uCoarse<.5){
    // Wide overhead diffusers, their sharp brass retaining rails
    // and a cooler port return skim the brushed pressure locks.
    float rail=exp(-abs(ray.y-.118+.057*ray.x)*44.)*smoothstep(.1,.62,ray.z);
    float slot=exp(-abs(abs(ray.x)-.876)*27.)*smoothstep(-.3,.81,ray.z);
    float overhead=exp(-abs(ray.y-.687)*14.)*(.614+.386*ray.z);
    spec*=.54+.39*smoothstep(.03,.86,ray.y);
    spec+=(vec3(.52,.842,1.24)*slot+vec3(.716,.441,.184)*rail+
      vec3(.934,.647,.39)*overhead)*(1.+.38*wear);
    tint*=.79+.22*thread.r+.16*wear;
  }
  vec3 f0=mix(vec3(.043),tint,metal);
  vec3 c=tint*diffuse*(1.-.43*metal)*(.84+.22*grain.g+.06*thread.b);
  c+=spec*mix(f0,vec3(1.),rim)*(.24+1.1*metal);
  // A warm key from the ceiling and a slim blue reflection from the sill.
  float top=max(0.,dot(n,normalize(vec3(-.37,.894,-.692))));
  float base=exp(-9.*abs(vLocal.y+.224));
  c+=vec3(.958,.491,.189)*rim*(.106+.695*top);
  c+=vec3(.014,.072,.116)*base*max(0.,.47-n.y);
  c+=.083*sunlit*tint;
  // The helmet and shoulder shade the harness under the collar. The
  // ceiling lamp skims the top edges without lifting the footwell.
  vec3 hood=vec3(.105,.209,.236);
  vec3 adult=vec3(-.241,.293,.145);
  vec3 d=vLocal-(vLocal.x<-.068?adult:hood);
  float overlap=bell((d.xz+d.y*vec2(-.209,.09))/vec2(.181,.137));
  float shade=overlap*smoothstep(.114,.192,-d.y);
  float ambient=.71+.32*smoothstep(-.217,.299,vLocal.y);
  c*=ambient*(1.-.54*shade)*(1.-.804*vCavity);
  c+=vec3(.928,.513,.194)*(.117+.193*metal)*top*top*rim;
  if(uCoarse<.5){
    // Back-light escapes around the pressure hood and rolls onto
    // raised yarn. Short-range shade moves with the small shoulder.
    vec3 p=vCabinPosition;
    vec3 toKey=vec3(clamp(p.x,-.521,.42),.442,-.176)-p;
    vec3 toLamp=vec3(clamp(p.x*.69,-.566,.566),.472,.256)-p;
    float rearIllum=max(0.,dot(n,toKey))/max(.02,length(toKey));
    float frontIllum=max(0.,dot(n,toLamp))/max(.04,length(toLamp));
    float facing=1.-clamp(dot(n,eye),0.,1.);
    float nap=tailored?.61+.32*ridge:hardware?.175:.227;
    float obscured=hoodShadow(p,p+toLamp);
    float under=1.-smoothstep(.083,.156,p.y);
    c*=1.-under*.47*obscured;
    c+=tint*vec3(1.62,1.03,.601)*frontIllum*(1.-obscured)*(1.-vCavity)*(1.-.68*metal);
    c+=vec3(1.39,.71,.331)*rearIllum*(nap*facing+metal*.29)*(1.-vCavity);
    c+=vec3(.11,.268,.424)*facing*facing*max(n.x,0.)*(1.-vCavity);
    if(tailored){
      vec3 contact=p-vec3(-.047,-.043,.266);
      float grip=bell(contact.xy/vec2(.071,.094))*smoothstep(.129,.234,p.z);
      c*=1.-.54*grip;
      c+=vec3(.021,.058,.096)*max(0.,n.y)*(.82+.63*ridge);
      // Nap is visibly longer between the stitched folds. A very fine
      // grain in the lining follows the cut of the arm as it turns.
      float weave=.59*thread.b+.41*grain.b;
      c*=.849+.296*weave;
    }
    c*=relief;
  }
  if(material==46.||material==47.){
    float reach=smoothstep(.5,1.,uReply*uGreeting.x*uGreeting.x);
    c+=vec3(.234,.098,.031)*reach*smoothstep(.265,.356,vLocal.x)*max(0.,n.z)*(1.-vCavity);
  }
  return c;
}
