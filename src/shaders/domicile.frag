uniform vec3 uObserver;
// Silhouettes occupy different depths inside the window box. The base of
// this coordinate system is the underside of Vesper's supporting plate.
float limb(vec2 p,vec2 a,vec2 b,float r,float width){
  vec2 k=b-a;
  float t=sat(dot(p-a,k)/max(.00001,dot(k,k)));
  return length(p-a-t*k)-mix(r,width,t);
}
float traveller(vec2 p,float phase,float gait,float aa,float noticed){
  if(abs(p.x)>.27||p.y>.61||p.y<-.04)return 0.;
  float sway=.004+.006*cos(2.*phase)*gait;
  vec2 hip=vec2(0.,.234+sway),shoulder=vec2(.006+gait*.016,.36+sway);
  vec2 head=shoulder+vec2(.012,.074);
  float d=length((p-head)*vec2(1.11,.913))-.034;
  d=min(d,limb(p,shoulder,head,.021,.012));
  d=min(d,limb(p,shoulder,hip,.046,.039));
  d=min(d,limb(p,head,head+vec2(.028,-.006),.017,.009));
  for(int i=0;i<2;i++){
    float side=i==0?1.:-1.;
    float lift=side*cos(phase),reach=gait*side*sin(phase);
    vec2 ankle=vec2(.027*side+.098*reach,.021+.046*max(0.,lift*gait));
    vec2 knee=mix(hip,ankle,.51)+vec2(.007+.047*max(0.,lift*gait),0.);
    vec2 elbow=shoulder+vec2(side*.048-reach*.049,-.065);
    vec2 wrist=elbow+vec2(.021-reach*.059,-.068);
    if(gait<.2&&i==1){
      wrist=shoulder+vec2(.098+.021*cos(phase),-.019+.017*sin(phase));
      elbow.x+=.067;
    }
    if(i==0){
      // A figure at the glass notices the observer and raises a hand.
      elbow=mix(elbow,shoulder+vec2(.071,.031),noticed);
      wrist=mix(wrist,shoulder+vec2(.073+.036*sin(uTime*7.+phase*.15),.118),noticed);
    }
    d=min(d,limb(p,hip,knee,.026,.018));
    d=min(d,limb(p,knee,ankle,.021,.012));
    d=min(d,limb(p,ankle,ankle+vec2(.026,-.008),.013,.011));
    d=min(d,limb(p,shoulder,elbow,.017,.013));
    d=min(d,limb(p,elbow,wrist,.013,.01));
  }
  return 1.-smoothstep(-aa,aa,d);
}

// A planter is a set of arching blades lit through the jade wall of a tank.
vec3 garden(vec2 p,float aa,float seed){
  vec3 wall=vec3(.24,.47,.35)*(.34+.69*p.y);
  wall+=band(fract(p.x*8.)-.5,.1,aa*8.)*vec3(.084,.14,.124);
  for(int k=0;k<5;k++){
    float i=float(k)-2.;
    vec2 q=p-vec2(.53+.106*i,.22);
    q.y*=1.+.32*cos(i*5.+seed*23.);
    float height=clamp(q.y*1.83,0.,1.);
    float blade=band(q.x-.15*i*height*height,.041*sin(height*3.14),aa)*step(.0,q.y);
    blade=max(blade,band(q.x,.0051,aa)*step(q.y,.227));
    wall=mix(wall,vec3(.042,.191,.078)*(.48+height),blade);
  }
  wall=mix(wall,vec3(.172,.091,.031),1.-smoothstep(.148,.161,p.y));
  wall+=vec3(.49,.29,.173)*band(p.y-.151,.019,aa);
  wall+=vec3(.5,1.06,.97)*band(p.y-.78,.014,aa);
  return wall;
}

// First hit on a furnished box. The rear wall, ceiling lights, projecting
// service desk and people all move by different amounts across the glass.
vec3 interior(vec2 p,vec2 slope,vec3 lamp,float seed,float aa,float life,vec2 visitor){
  vec2 safe=mix(vec2(-1.),vec2(1.),step(0.,slope))/max(vec2(.00002),abs(slope));
  vec2 stop=(step(0.,slope)-p)*safe;
  float depth=min(1.,min(stop.x,stop.y));
  vec3 hit=vec3(p+depth*slope,depth);
  vec3 room=vec3(.55,.53,.48)*(.63+.39*hit.y);
  float bounce=.53+.42*seed;
  float style=hash(vec2(seed,25.74));
  bool store=style>.72;
  if(depth>.999){
    vec2 t=hit.xy;
    float rail=band(t.y-.795,.013,aa);
    float batten=band(fract(t.x*6.)-.5,.077,aa*5.);
    float shelf=band(fract(t.y*5.)-.5,.068,aa*4.)*step(.69,t.x);
    room=mix(vec3(.33,.31,.29),vec3(1.,.88,.67),t.y*.58);
    room*=1.-.43*batten-.32*shelf;
    room+=rail*1.75;
    vec2 q=t-vec2(store?.393:.59,store?.563:.518);
    float screen=rect(q,vec2(.205,.134),aa);
    float text=band(fract(q.y*24.)-.5,.18,aa*18.)*step(q.x,.108+.067*cos(q.y*33.));
    vec3 image=mix(vec3(.064,.28,.48),vec3(.118,1.13,1.79),.21+.65*text);
    room=mix(room,image,screen);
    float hatch=rect(t-vec2(.185,.323),vec2(.122,.309),aa);
    room=mix(room,vec3(.17,.147,.124)+.54*band(t.x-.202,.008,aa),hatch);
    room+=vec3(2.25,.49,.073)*rect(t-vec2(.187,.668),vec2(.053,.024),aa);
    if(style<.206)room=garden(t,aa,seed);
    else if(style<.43){
      // Racks of supplies, divided into bins with independently lit tags.
      vec2 stack=t*vec2(8.,6.);
      vec2 bin=fract(stack);
      float label=hash(floor(stack)+seed);
      float frame=rect(bin-.5,vec2(.454,.388),aa*6.);
      vec3 box=mix(vec3(.69,.33,.18),vec3(.17,.294,.324),label);
      box+=rect(bin-vec2(.36,.61),vec2(.18,.079),aa*5.)*vec3(.91,1.21,1.13);
      room=mix(vec3(.085,.074,.064),box,frame);
      room+=vec3(.95,.73,.371)*exp(-4.2*abs(t.y-.72));
    }else if(style<.673){
      float arc=length((t-vec2(.463,.518))*vec2(1.31,1.));
      room=vec3(.3,.178,.094)+vec3(1.31,.677,.177)*band(arc-.183,.014,aa);
      room+=vec3(.196,.163,.133)*(1.-smoothstep(.112,.117,arc));
      room+=.294*vec3(1.,.89,.76)*step(.75,t.y);
    }
  }else if(stop.y<stop.x){
    vec2 t=hit.xz;
    float tracks=band(fract(t.x*5.)-.5,.067,aa*5.);
    if(slope.y>0.){
      float strip=band(t.y-.49,.092,aa)*band(t.x-.5,.395,aa);
      float rib=band(fract(t.y*5.)-.5,.051,aa*5.);
      room=vec3(.55,.59,.64)*(.68-.18*rib-.21*tracks)+vec3(3.14,3.04,2.73)*strip;
    }else{
      float grid=mod(floor(t.x*4.)+floor(t.y*4.),2.);
      room=vec3(.36,.328,.284)*(.89+.18*grid-.097*tracks);
      room+=vec3(.73,.64,.49)*exp(-17.*abs(t.x-.52))*t.y;
    }
  }else{
    vec2 t=hit.zy;
    float bays=band(fract(t.x*4.)-.5,.048,aa*4.);
    float line=band(t.y-.8,.027,aa);
    room*=.69-.41*bays;
    room+=vec3(.181,.137,.105)*exp(-6.8*abs(t.y-.71));
    float seam=band(fract((t.x+t.y)*11.)-.5,.09,aa*8.);
    room*=1.-seam*.13;
    room+=vec3(1.71,1.43,1.14)*line;
    if(store)room*=1.-.27*band(fract(t.y*6.)-.5,.095,aa*6.);
  }
  float cove=sat(6.1*min(min(hit.x,1.-hit.x)+min(hit.z,1.-hit.z),
    min(hit.y,1.-hit.y)+min(hit.z,1.-hit.z)));
  room*=bounce*(.36+.69*depth)*(.67+.33*cove);
  // Intersect a projecting service desk with an unclipped slab calculation.
  float offset=seed<.38?.053:.487;
  vec2 a=(vec2(offset,0.)-p)*safe,b=(vec2(offset+.416,store?.34:.227)-p)*safe;
  vec2 lo=min(a,b),hi=max(a,b);
  float nearDesk=max(.23,max(lo.x,lo.y)),farDesk=min(.61,min(hi.x,hi.y));
  if(nearDesk<farDesk&&nearDesk<depth){
    depth=nearDesk;
    vec2 t=p+slope*depth;
    float bevel=band(t.y-(store?.305:.194),.012,aa);
    float drawers=band(fract((t.x-offset)*9.)-.5,.059,aa*9.);
    room=vec3(.21,.147,.116)*(.65+.35*step(.245,nearDesk))*(1.-.64*drawers)+.89*bevel;
    if(nearDesk>.232&&lo.y>=lo.x)room=vec3(.53,.491,.44);
    if(store)room+=vec3(.054,.61,.82)*band(t.x-offset-.36,.02,aa);
  }
  if(depth>.423&&style<.72){
    vec2 pendant=p+slope*.423;
    float x=pendant.x-(offset+.184);
    float wire=band(x,.005,aa)*step(.697,pendant.y);
    float shade=rect(vec2(x,pendant.y-.684),vec2(.091+.49*(.684-pendant.y),.031),aa);
    float bulb=rect(vec2(x,pendant.y-.65),vec2(.084,.012),aa);
    room=mix(room,vec3(.156,.093,.021),max(wire,shade));
    room+=vec3(2.65,1.93,1.143)*bulb;
    room+=vec3(.431,.221,.138)*exp(-10.*length(vec2(x,pendant.y-.635)));
  }
  float clock=uTime*mix(.23,.52,seed)+seed*68.;
  if(depth>.685&&life>.05){
    vec2 q=p+slope*.685;
    float notice=visitor.y*step(.394,seed);
    float gait=step(.62,seed)*(1.-notice);
    float t=mix(.25+.41*fract(seed*178.63)+.011*sin(clock*6.),fract(clock*.38)*1.39-.205,gait);
    t=mix(t,clamp(visitor.x,.41,.75),notice);
    q.x=(q.x-t)*1.42;
    q.y*=.94+.16*style;
    float person=traveller(q,clock*10.73,gait,aa,notice);
    if(seed>.829&&store)person=max(person,traveller(q+vec2(.336,-.009),clock*9.6,1.,aa,0.));
    room*=1.-.935*person*life;
  }
  if(vAge.z>.015){
    vec2 t=p+slope*.11;
    float probe=length((t-vec2(.5,.51))*vec2(1.34,1.));
    vec2 diff=t-vec2(.5,.51);
    float beam=band(probe-.214,.018,aa)+band(probe,.052,aa);
    float teeth=step(.15,cos(atan(diff.y,diff.x+.0001)*9.-4.*uTime));
    room=mix(room,vec3(.20,.21,.35)+uv*2.21*beam*(.51+.49*teeth),vAge.z);
  }
  return max(vec3(.01),room)*lamp;
}

vec3 radiance(vec4 power,float seed,float light){
  vec3 day=vec3(1.74,1.03,.41)*power.r+vec3(.662,1.17,1.63)*power.g;
  vec3 dark=mix(cold,vec3(.95,.423,.14),step(.82,seed))*power.b;
  vec3 future=vec3(.622,.308,1.26)*power.a;
  return vAge.x*day+vAge.y*dark+vAge.z*future*light;
}

void main(){
  vec2 p=vChart.xy;
  float side=vChart.z-abs(p.x);
  float end=min(p.y,vChart.w-p.y);
  bool terminal=vAddress.x>.5;
  vec2 pitch=vec2(vChart.z*2.,vChart.w)/vCounts;
  vec2 location=p/pitch+vec2(vCounts.x*.5,0.)+floor(vec2(71.,359.)*vAddress.y);
  vec2 dx=dFdx(location),dy=dFdy(location);
  float aa=clamp(.58*max(length(dx),length(dy)),.001,.44);
  Surface s=housing(p);
  float speed=exp(-.29*mod(p.y+uTime*6.4+vAddress.y*39.,17.));
  float wave=.68+speed*.84;
  vec4 bank=textureGrad(uHomes,location/64.,dx/64.,dy/64.);
  vec3 distant=radiance(bank,vAddress.y,wave);
  float detail=(1.-smoothstep(.044,.139,aa))*(1.-smoothstep(19.,uCoarse>.5?58.:127.,s.distance));
  float skyline=1.21-.62*smoothstep(16.,316.,s.distance);
  float zone=.73+.37*hash(vec2(vAddress.y,17.3));
  vec3 color=s.base+distant*skyline*zone;
  if(detail>.001){
    vec2 cell=floor(location),q=fract(location);
    vec4 data=texelFetch(uHomes,ivec2(mod(cell,64.))*8+4,0);
    float seed=hash(cell+.893);
    float open=hash(cell.yx+23.7);
    float relay=smoothstep(.92,.98,sin(3.71*uTime+seed*259.)*.5+sin(17.46*uTime+open*83.)*.5);
    vec3 lamp=radiance(data,seed,wave)*(1.53+.32*open)*(1.-vAge.y*relay*.81);
    float power=sat(dot(lamp,vec3(.49,.624,.27)));
    vec2 aperture=vec2(terminal?.475:.436,terminal?.423:.355);
    float suite=hash(floor(cell*vec2(.33,1.)));
    aperture-=vec2(.084,.119)*max(0.,.83-suite);
    aperture.y-=.044*step(.87,open);
    vec2 pane=q-vec2(.5,.51);
    vec2 dist=abs(pane)-aperture;
    float d=max(dist.x,dist.y);
    float jamb=1.-smoothstep(-aa,aa,d);
    float liner=band(d-.021,.018,aa);
    float reveal=band(d+.022,.023,aa);
    float stud=band(pane.x-(open>.49?.137:-.129),.008,aa);
    float canopy=band(pane.y-.221,.009,aa);
    float porter=1.-smoothstep(.009,.009+aa,abs(abs(pane.x)-.262));
    float life=step(.118,power)*step(.284,seed)*(1.-vAge.z);
    vec3 room=lamp*.52;
    if(jamb>.001){
      vec2 ray=-vec2(dot(vRight,s.view),dot(vRise,s.view))/max(.032,s.angle);
      vec2 slope=clamp(ray*vec2(pitch.y/pitch.x,1.)*(.73+.28*seed),vec2(-54.),vec2(54.));
      vec3 toEye=uObserver-vWorld;
      vec3 local=toEye+(q.x-.5)*pitch.x*vRight+(q.y-.5)*pitch.y*vRise;
      vec2 visitor=vec2(.5+dot(local,vRight)/pitch.x,vAge.x*(1.-smoothstep(1.45,4.39,length(local))));
      room=interior(q,slope,lamp+vec3(.022,.026,.033),seed,aa,life,visitor);
      // Half-raised blinds and fritted lower panes break the reflections.
      float blind=step(.79,open)*smoothstep(.23,.28,q.y-.39*seed);
      float fins=band(fract(q.y*26.)-.5,.253,aa*22.);
      room=mix(room,s.base*.61+lamp*.31,blind*(.37+.56*fins));
      float glass=.173+.74*pow(1.-s.angle,2.);
      room=mix(room,s.glass,glass);
      room+=s.glass*.39+lamp*.112*exp(-18.*abs(pane.y-.244));
      float grime=sat(.064+.194*exp(-16.*abs(d)));
      vec3 dust=textureLod(uNoise,p*.365,0.).rgb;
      room*=1.-grime*dust.g;
      room+=vec3(.021,.026,.037)*grime*dust.z;
      if(vAge.y>.001){
        vec3 crack=textureLod(uNoise,p*.173+seed,0.).rgb;
        float burn=smoothstep(.53,.83,.75*open+.39*crack.x);
        float fracture=band(crack.y-.61,.018,aa)*burn;
        float guard=band(abs(pane.x+.096)-.91*abs(pane.y),.029,aa);
        room=mix(room,room*(1.-.87*burn)+vec3(.041,.096,.162)*fracture,vAge.y);
        room=mix(room,s.base*.366,guard*vAge.y*step(.68,seed));
      }
    }
    float bars=max(max(stud,canopy),porter*(terminal?1.:.27));
    room=mix(room,s.base*.26+.1*s.glass,max(bars,reveal)*.913);
    vec3 steel=s.base*(.96+.14*seed);
    steel+=s.glass*liner*.911;
    steel*=1.-.77*band(d-.052,.0055,aa);
    steel+=liner*.06*s.base;
    steel+=band(d-.016,.003,aa)*vec3(.083,.096,.121);
    steel+=lamp*.08*exp(-15.*max(d,0.));
    vec3 close=mix(steel,room,jamb);
    float code=step(.641,open)*rect(q-vec2(.848,.102),vec2(.045,.013),aa);
    code*=.83+.17*sin(uTime*1.71+71.623*seed);
    close+=code*mix(lineColor(),safety,step(.63,seed))*1.6;
    float channel=band(q.y-.066,.014,aa);
    float buckle=band(q.x-.16,.061,aa);
    close*=1.-channel*.61*step(.368,mod(cell.y,3.));
    close+=lineColor()*.29*channel*buckle;
    if(terminal){
      float arrows=band(abs(pane.y+.362)-.39*abs(fract(p.x*4.1)-.51),.026,aa);
      float running=band(pane.y+.356,.041,aa);
      close=mix(close,s.base*.29+lineColor()*(.42+arrows),running);
    }
    color=mix(color,close,detail);
  }
  float frame=min(side,end);
  color=mix(s.base,color,smoothstep(.027,.142,frame));
  color+=lineColor()*.38*band(frame-.058,.012,aa);
  if(vAddress.w>.5){
    float x=abs(p.x);
    float shaft=band(x,.197,aa);
    float guide=band(x-.151,.012,aa);
    float light=band(x-.085,.021,aa)*step(.86,fract(p.y*.43));
    color=mix(color,s.base*.27+s.glass*guide+lineColor()*light*.84,shaft);
  }
  finish(color,s);
}
