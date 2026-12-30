varying vec3 vLocal,vWorld,vNormal;
varying vec3 vCabinPosition;
varying vec2 vUv;
varying float vPart;
uniform vec3 uEye,uEast;
uniform float uRegion,uMorning,uReply,uCoarse;
uniform vec4 uGreeting;
uniform mat4 modelMatrix;
uniform mat3 uPilotBasis;
uniform vec3 uPilotOrigin;
uniform float uTime;
uniform sampler2D uNoise,uStars;
uniform vec3 uVisitor[12];

// Distance to a finite segment in the plane perpendicular to the ray.
// The visibility test keeps the reflection on the outside of the glass.
float segmentDistance(vec3 q,vec3 a,vec3 b,vec3 dir){
  vec3 r=a-q,d=b-a;
  r-=dir*dot(r,dir);
  d-=dir*dot(d,dir);
  return length(r-d*clamp(dot(r,d)/max(.00000001,dot(d,d)),0.,1.));
}
vec3 glove(vec3 ray,float cone){
  vec3 d=uVisitor[0]-vWorld;
  float t=dot(d,ray);
  if(t<=0.||t>4.6||length(d-ray*t)>.31)return vec3(0.);
  float blur=clamp(cone*t*.43,.0015,.037);
  float palm=segmentDistance(vWorld,uVisitor[0],uVisitor[1],ray);
  float mask=1.-smoothstep(.041-blur,.049+blur,palm);
  float fingers=0.,tip=0.;
  for(int j=0;j<5;j++){
    vec3 a=uVisitor[2+j*2],b=uVisitor[3+j*2];
    float stem=segmentDistance(vWorld,a,b,ray);
    float nail=length(cross(b-vWorld,ray));
    fingers=max(fingers,1.-smoothstep(.008-blur,.012+blur,stem));
    tip=max(tip,1.-smoothstep(.006-blur,.01+blur,nail));
  }
  float bore=length(cross(uVisitor[1]-vWorld,ray));
  float ring=1.-smoothstep(.003-blur,.005+blur,abs(bore-.015));
  float zone=.34+.66*uReply;
  return zone*(vec3(.057,.117,.17)*max(mask,fingers)+
    (vec3(.029,.39,.56)*ring+vec3(.2,.35,.46)*tip+vec3(.13,.44,.63)*exp(-7300.*bore*bore))*
    (.009/(.009+blur)));
}

// An annular berth reflected behind the observer. Segment spacing stays
// stationary in world space as the camera moves past the two surfaces.
float berth(vec3 ray,float aa){
  vec2 dir=ray.xy+vec2(.135,.252)*ray.z;
  float span=length(dir);
  float phase=atan(dir.y,dir.x+.00001)*5.092959;
  float bar=1.-smoothstep(.278,.387+aa*5.,abs(fract(phase)-.5));
  float r=span-.587;
  float light=1.-smoothstep(.009,.018+aa,abs(r));
  float rail=1.-smoothstep(.001,.005+aa,abs(r+.044));
  return (light*(.074+.926*bar)+.45*rail)*smoothstep(.11,.51,ray.z);
}

// Pilot proxy in the plane through the eyes. The shoulders follow head
// roll, the right hand is separately traced against the live finger rig.
// Keep the black chrome opaque where it interrupts the bright launch bay.
vec3 visitor(vec3 ray,float cone,vec3 beyond){
  vec3 q=(vWorld-uPilotOrigin)*uPilotBasis,r=ray*uPilotBasis;
  if(r.z<.15||q.z>=0.||q.z< -4.6)return beyond;
  float t=-q.z/r.z;
  vec2 at=q.xy+t*r.xy;
  float aa=clamp(.42*cone*t,.002,.086);
  vec2 h=at*vec2(.98,.86);
  float helmet=length(h)-.131;
  float body=length((at+vec2(0.,.48))*vec2(.92,.615))-.196;
  float shoulder=length((vec2(abs(at.x),at.y)-vec2(.182,-.264))*vec2(.884,1.))-.089;
  float collar=length(vec2(max(0.,abs(at.x)-.094),at.y+.169))-.051;
  float d=min(min(helmet,collar),min(body,shoulder));
  float chrome=1.-smoothstep(-aa,.005+aa,d);
  float edge=exp(-abs(d+.014)*40.)*(.31+.69*smoothstep(-.26,.04,at.y));
  float line=exp(-abs(at.y-.028+.78*at.x*at.x)*78.)*(1.-smoothstep(.074,.116,abs(at.x)));
  float pin=exp(-abs(length(at+vec2(0.,.277))-.043)*46.);
  vec3 metal=vec3(.002,.007,.012)+vec3(.076,.062,.045)*edge;
  metal+=vec3(.016,.142,.218)*(line+.67*pin)*(.017/(.017+aa));
  return mix(beyond,metal,chrome*(1.-smoothstep(2.8,4.6,t)));
}

// A visor sees the actual angled pressure pane and the lamp channel
// overhead. Intersect reflected rays in Aster's local coordinates after
// the lean and nod; the two helmets see different pieces of the frame.
vec3 portReturn(vec3 ray,vec3 local,float cone,vec2 p){
  vec3 pos=vCabinPosition;
  float t=(.466-dot(pos,vec3(.025,.052,1.)))/max(.012,dot(local,vec3(.025,.052,1.)));
  vec2 q=pos.xy+local.xy*t;
  float gap=min(min(.49-q.y,q.y+.269),min(q.x+.601,.77-.246*q.y-q.x));
  float aa=clamp(.42*t*cone/max(.1,local.z),.002,.128);
  float aperture=smoothstep(-aa,.012+aa,gap)*smoothstep(.025,.18,local.z);
  float flange=1.-smoothstep(.004,.018+aa,abs(gap+.021));
  float seal=1.-smoothstep(.002,.012+aa,abs(gap-.008));
  float facing=smoothstep(.032,.23,local.z);
  vec3 frame=vec3(.005,.015,.023)*(.61+.37*local.y);
  frame+=vec3(.17,.365,.533)*flange*.019/(.019+aa)*facing;
  frame+=vec3(.44,.254,.091)*seal*.009/(.009+aa)*facing;
  // Aster's two recessed strip lights are at y=.472, z=+/-.256.
  float h=(.472-pos.y)/max(.062,local.y);
  vec2 roof=pos.xz+local.xz*h;
  float span=1.-smoothstep(.536,.601,abs(roof.x));
  float width=clamp(h*cone*.47,.001,.08);
  float bulb=1.-smoothstep(.012,.022+width,abs(abs(roof.y)-.256));
  float gasket=abs(fract((roof.x-.003)*5.128205+.5)-.5);
  bulb*=1.-.64*(1.-smoothstep(.009,.033+2.6*width,gasket))*.004/(.004+width);
  float above=smoothstep(.11,.43,local.y)*span;
  float divider=abs(fract((roof.x+.564)/.171+.5)-.5);
  frame+=above*(vec3(1.06,.674,.363)*bulb*.019/(.019+width)
            +vec3(.104,.062,.031)*smoothstep(.017,.207,divider));
  float az=atan(ray.x,ray.z+.00001);
  // Reduce the far skyline to tapered profiles. Below the waterline
  // their inverted images break along the ocean's advancing wavelets.
  vec2 swell=textureLod(uNoise,ray.xy*vec2(1.38,6.31)+vec2(.011,.027)*uTime,
    clamp(cone*37.,1.,5.)).rg;
  float shore=smoothstep(-.16,-.127,ray.y+.029*(swell.y-.5));
  float altitude=mix(-.29-ray.y+.165*(swell.y-.5),ray.y,shore);
  float lane=az*4.79+.17*sin(az*12.)+.4*(swell.x-.5)*(1.-shore);
  float seed=fract(sin(floor(lane)*5.213)*82.16);
  float tower=abs(fract(lane)-.5);
  float reach=.021+.336*seed;
  float taper=(1.-smoothstep(-.136,reach,altitude))*(.115+.146*seed);
  float city=(1.-smoothstep(taper-.073,taper+.064+cone,tower))*(1.-smoothstep(reach-.043,reach,altitude));
  float water=.11+.37*swell.x+.19*swell.y;
  vec3 outside=mix(vec3(.133,.224,.29)*water,vec3(.259,.174,.098),shore);
  outside*=exp(-abs(altitude+.072)*4.49)*(1.-.872*city);
  if(uRegion>10.5){
    float peak=pow(max(dot(ray,uEast),0.),36.);
    outside=mix(vec3(.017,.024,.057),vec3(.137,.082,.068)+vec3(.78,.481,.193)*peak,uMorning);
    outside*=.326+.674*shore;
  }
  float rim=berth(ray,clamp(cone*.41,.0001,.066))*(1.-step(10.5,uRegion));
  vec2 sampleAt=vec2(.5+atan(ray.x,-ray.z)*.159155,.5+asin(clamp(ray.y,-1.,1.))*.31831);
  vec3 field=textureLod(uStars,sampleAt,clamp(1.+cone*29.,1.,5.)).rgb;
  outside+=field*field*.26+rim*vec3(.336,.293,.214)*smoothstep(-.084,.27,p.y+.13*p.x);
  outside=visitor(ray,cone,outside)+glove(ray,cone);
  vec3 source=mix(frame,outside,aperture);
  return source*(.271+.729*smoothstep(.093,.397,abs(p.y)));
}
float pad(vec2 p,vec2 size){
  p/=size;
  float d=dot(p,p);
  return exp2(-d*1.47);
}
// Trace left by the small pressure glove, in metres on the inner pane.
// Five individual pads, heel and thenar. No texture in screen coordinates.
float imprint(vec2 p){
  float palm=pad(p,vec2(.038,.041));
  palm+=.68*pad(p+vec2(.024,.013),vec2(.018,.027));
  vec2 fingertip=vec2(.011,.019);
  float tips=pad(p+vec2(.078,-.021),vec2(.016,.021));
  tips+=pad(p+vec2(.044,-.097),fingertip);
  tips+=pad(p+vec2(.012,-.105),fingertip);
  tips+=pad(p-vec2(.021,.09),fingertip);
  tips+=pad(p-vec2(.049,.074),fingertip*.92);
  return min(1.,.75*palm+tips);
}

void main(){
  vec3 eye=normalize(uEye-vWorld),n=normalize(vNormal);
  vec3 ray=reflect(-eye,n);
  float rim=pow(1.-clamp(abs(dot(eye,n)),0.,1.),3.);
  vec3 sun=uRegion>10.5?uEast:normalize(vec3(.14,.084,-1.));
  float sky=smoothstep(-.41,.61,ray.y);
  vec3 reflected=mix(vec3(.042,.083,.112),vec3(.491,.417,.388),sky);
  reflected+=vec3(1.13,.631,.289)*pow(max(dot(ray,sun),0.),21.);
  vec3 local=normalize(ray*mat3(modelMatrix));
  if(vPart>15.5){
    // The visor is antireflection coated in front, catching the bars of
    // the reading lights only on the curved glass over brow and cheek.
    vec2 p=vUv*2.-1.;
    float edge=smoothstep(.613,.954,length(p));
    float lamp=smoothstep(-.172,.383,local.z)*(1.-smoothstep(.35,.83,abs(local.x+.093)));
    float arc=exp(-abs(local.y-.823+.051*local.x)*43.)*smoothstep(.24,.59,p.y)*lamp;
    float lower=exp(-abs(local.y+.711+.097*local.x)*46.)*smoothstep(.31,.63,-p.y);
    float column=exp(-abs(abs(local.x)-.859)*53.)*edge;
    vec3 colour=reflected*vec3(.447,.706,.901)+vec3(.011,.045,.068);
    colour+=vec3(1.52,1.094,.671)*arc+vec3(.273,.557,.959)*(lower+column);
    float opacity=.005+.137*edge+.386*rim+.194*arc+.183*column+.11*lower;
    if(uCoarse<.5){
      float cone=length(fwidth(ray));
      vec3 shine=portReturn(ray,local,cone,p);
      opacity=.046+.142*edge+.416*rim+.071*column;
      colour=vec3(.007,.018,.029)+.26*reflected*edge+shine/opacity;
    }
    gl_FragColor=vec4(colour,opacity);
    return;
  }

  // A bonded frit around each pane turns into a dithered edge seal.
  // The centre of the near pane remains optically clear.
  vec2 inset=min(vUv,1.-vUv)*vec2(1.72,1.);
  float edge=min(inset.x,inset.y);
  float seal=1.-smoothstep(.028,.063,edge);
  vec2 dotUV=vUv*vec2(134.,75.);
  float dots=1.-smoothstep(.18,.28+length(fwidth(dotUV)),length(fract(dotUV)-.5));
  float corner=smoothstep(.61,1.,vUv.y)*smoothstep(.63,.94,abs(vUv.x*2.-1.));
  float streak=exp(-abs(local.x-.52+.158*local.y)*21.)*(.21+corner);
  float dust=texture2D(uNoise,vLocal.xy*vec2(.655,1.773)).g;
  float cosine=clamp(abs(dot(eye,n)),0.,1.);
  float reflectance=.038+.962*pow(1.-cosine,5.);
  float oblique=1.-cosine;
  vec3 colour=reflected*vec3(.38,.617,.893)+vec3(.008,.029,.036);
  colour+=vec3(.26,.471,.804)*streak;
  float opacity=reflectance+.019*dust+.074*streak+.091*corner+.117*rim;
  opacity+=.247*seal+.349*(1.-smoothstep(.051,.069,edge))*dots;
  vec3 highlights=vec3(0.);
  if(uCoarse<.5){
    float aa=clamp(length(fwidth(ray.xy)),.0001,.04);
    // Back surface tilted by the wedge of the laminate. Both images
    // move together, with the fainter image separating at glancing angles.
    vec3 secondary=normalize(ray+mat3(modelMatrix)*vec3(.004,.01,0.)/
      max(length(modelMatrix[0].xyz),.0001)*(1.+1.38*oblique));
    float arcs=berth(ray,aa)+.406*berth(secondary,aa);
    float sunlight=1.-smoothstep(10.25,10.94,uRegion);
    highlights+=vec3(.076,.049,.029)*arcs*sunlight*(.75+.42*dust)/(1.+48.*aa);
    // The heat seal collects dust and fine arcs left by cleaning cloths.
    vec2 q=vLocal.xy;
    vec3 fleck=texture2D(uNoise,q*vec2(1.84,3.413)).rgb;
    float scratch=length(q-vec2(-.21,-.352))+.0021*fleck.r;
    float w=fwidth(scratch);
    float trail=(1.-smoothstep(.00024,.00073+w,abs(scratch-.817)))*.0016/(w+.0016);
    float edgeDust=1.-smoothstep(.021,.205,edge);
    float grit=smoothstep(.673,.94,fleck.b)*(.11+.86*edgeDust);
    highlights+=vec3(.233,.279,.319)*(trail*.21+grit)*(.49+fleck.g);
    if(vLocal.z>0.){
      // A much weaker copy crosses the laminated window itself.
      highlights+=glove(ray,aa)*(.19+.32*oblique);
      vec2 hand=q-vec2(.434,.207);
      float outline=imprint(hand);
      float meet=smoothstep(.48,.99,uReply*uGreeting.x*uGreeting.x);
      float thumb=pad(hand+vec2(.059,-.003),vec2(.012,.019));
      float track=length((hand+vec2(.059,-.003))*vec2(1.,.78))*3104.;
      float tread=1.+.41*cos(track)*(1.-smoothstep(.8,3.1,fwidth(track)));
      // The gold trace wakes only when the visitor waves back. The
      // child's old print remains after the glove releases.
      float mark=(outline+thumb*tread*.41)*(.45+.73*fleck.g+.21*fleck.b);
      opacity+=mark*(.083+.097*meet);
      highlights+=mark*mix(vec3(.039,.049,.066),vec3(.398,.176,.044),meet);
      highlights+=vec3(.077,.038,.011)*pad(hand-vec2(0.,.041),vec2(.087,.116))*meet;
    }
  }
  opacity=clamp(opacity,.01,.92);
  gl_FragColor=vec4(colour+highlights/opacity,opacity);
}
