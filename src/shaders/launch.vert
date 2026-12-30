attribute vec2 section;
uniform vec4 uGreeting,uReach;
uniform float uAsterClock,uTime,uReply;
uniform vec3 uWitness,uEye;
varying vec3 vLocal,vWorld,vNormal;
varying vec2 vUv;
varying float vPart;
varying float vCavity;
varying vec3 vCabinNormal,vCabinEye;
varying vec3 vCabinPosition;
varying vec2 vGaze;

mat2 turn(float a){
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}

// The wrist twists away from the glass on the way down. Solve the elbow
// and wrist offsets in the same frame as the pivots, including at rest.
void waveHand(inout vec3 p,inout vec3 n,float joint){
  const vec3 shoulder=vec3(.242,.004,.205);
  const vec3 elbow=vec3(.405,.021,.248);
  const vec3 wrist=vec3(.418,.193,.314);
  float rest=1.-uGreeting.x,wave=uGreeting.y;
  // When the visitor waves back she steadies her hand near the glass.
  float meet=uReply*uGreeting.x*uGreeting.x;
  float lead=uReach.x*(1.-.94*meet);
  float drag=uReach.y*(1.-.94*meet);
  wave*=1.-.94*meet;
  mat2 lift=turn(-1.118*rest-.056*lead+.04*uReach.z);
  mat2 swing=turn(.43*rest+.117*sin(rest*3.14159));
  p-=joint<1.5?shoulder:joint<2.5?elbow:wrist;
  if(joint<1.5){
    p.zx=swing*p.zx;n.zx=swing*n.zx;
    p.xy=lift*p.xy;n.xy=lift*n.xy;
    p+=shoulder;
    return;
  }
  vec3 upper=elbow-shoulder;
  upper.zx=swing*upper.zx;upper.xy=lift*upper.xy;
  mat2 reach=turn(1.923*rest+.091*lead+.436*meet);
  mat2 arc=turn(1.149*rest+.194*lead-.049*uReach.z);
  if(joint<2.5){
    p.yz=reach*p.yz;n.yz=reach*n.yz;
    p.xy=arc*p.xy;n.xy=arc*n.xy;
  }else{
    // Let the index and middle fingers uncurl first, then the ring
    // and little fingers. The thumb opens independently of the palm.
    if(joint>5.5){
      float digit=joint-7.;
      float fold=smoothstep(.0,.72,rest+.038*digit);
      float curl=joint<6.5?.21:.26+.064*digit;
      float angle=(curl*fold+(.042+.01*digit)*drag+.174*meet)*uv.y;
      if(joint<6.5){
        p.z+=angle*uv.y*.047;
        p.x+=fold*uv.y*.009;
      }else{
        mat2 bend=turn(angle);
        p.yz=bend*(p.yz-vec2(.066,0.))+vec2(.066,0.);
        n.yz=bend*n.yz;
        p.x-=.006*fold*(digit-1.5)*uv.y;
      }
    }
    vec3 lower=wrist-elbow;
    lower.yz=reach*lower.yz;lower.xy=arc*lower.xy;
    mat2 palm=turn(-.703*rest+.286*drag-.078*meet);
    mat2 tilt=turn(-1.976*rest+.498*wave+.082*drag-.036*meet);
    p.zx=palm*p.zx;n.zx=palm*n.zx;
    p.xy=tilt*p.xy;n.xy=tilt*n.xy;
    p+=lower;
  }
  p+=upper+shoulder;
}
void main(){
  vec3 p=position,n=normal;
  float joint=section.y;
  // The hull uses negative tags. A crew vertex packs its local occlusion
  // into the fractional part of a nonnegative joint address.
  vCavity=joint<0.?-joint:4.*fract(joint);
  joint=floor(joint);
  vGaze=vec2(0.);
  if(joint>3.5&&joint<5.5){
    bool child=joint<4.5;
    vec3 pivot=child?vec3(.105,.209,.236):vec3(-.241,.293,.145);
    float clock=child&&uAsterClock>=0.?uAsterClock:uTime;
    float beat=sin(clock*2.07),breath=sin(clock*1.45-.42);
    vec3 aim=vec3(.113+.021*beat,-.073+.009*breath,-.112-.017*breath);
    if(child){
      float look=uGreeting.z;
      vec3 to=uWitness-pivot;
      vec2 direction=clamp(to.xy/max(.24,to.z-.09),vec2(-.54,-.4),vec2(.54,.4));
      aim.xy=mix(vec2(-.204,-.094),direction*.72,look);
      aim.y+=.019*breath-.085*uReply+.035*(uReach.z-uGreeting.x);
      aim.z=.071*look+.017*beat-.043*uReach.x+.089*uReply;
      // Eyes lead the sealed helmet. A brief glance checks the raised
      // hand, followed by a return to the visitor through the pane.
      float glance=4.*uGreeting.x*(1.-uGreeting.x)*look;
      vGaze=direction*(.42*uReach.w-.159*look)+vec2(.082*glance,.043*uReply-.052*glance);
    }
    p-=pivot;
    mat2 a=turn(aim.z),b=turn(aim.y),c=turn(aim.x);
    p.xy=a*p.xy;n.xy=a*n.xy;
    p.zy=b*p.zy;n.zy=b*n.zy;
    p.zx=c*p.zx;n.zx=c*n.zx;
    p+=pivot;
    p.y+=.0011*breath;
  }
  else if(joint>10.5){
    // The parent is on the harbour clock. The child's motion can tug
    // the fabric but the bracing hand on the sill remains the anchor.
    // Transport the supporting forearm as a rigid link about its elbow.
    float breath=sin(1.45*uTime-.42);
    float give=.59*uReach.z+.46*uReply-.15*uReach.x;
    float flex=.061*give+.009*breath;
    vec3 elbow=vec3(-.021,-.115,.102);
    if(joint>11.5){
      // Only the pressure pads compress against the shoulder. Keep
      // knuckle positions and the sealing sleeve coincident.
      float w=smoothstep(.015,.91,uv.y);
      float squeeze=w*(.001+.003*give+.00043*breath);
      p+=squeeze*(joint<12.5?vec3(.46,.12,.53):vec3(.57,-.56,-.64));
    }
    mat2 load=turn(flex),bend=turn(-.046*give+.008*breath);
    p-=elbow;
    p.yz=load*p.yz;n.yz=load*n.yz;
    p.xy=bend*p.xy;n.xy=bend*n.xy;
    p+=elbow;
  }
  else if(joint>.5)waveHand(p,n,joint);
  // Only the child leans into the straps. Bound the shift at the belt.
  // The head and complete moving arm get the full rigid translation.
  if(joint>0.&&joint!=5.&&joint<10.5){
    // The neck retracts into the seal as the shoulder extends. A hard
    // stop keeps the curved crest behind the pane even at maximum yaw.
    float reach=joint==4.?.011*uReach.z:.012*uReach.z+.016*uReply;
    p+=vec3(.009*uReach.z,.008*uReach.z-.003*uReach.x,reach);
  }else if(joint==0.&&(section.x==7.||section.x==8.||section.x>=40.)){
    float w=smoothstep(-.179,.018,position.y)*smoothstep(-.019,.049,position.x);
    p+=w*vec3(.009*uReach.z,.008*uReach.z-.003*uReach.x,.012*uReach.z+.016*uReply);
  }
  vec4 world=modelMatrix*vec4(p,1.);
  vWorld=world.xyz;
  vNormal=normalize(mat3(modelMatrix)*n);
  vCabinNormal=n;
  vCabinPosition=p;
  vCabinEye=(uEye-world.xyz)*mat3(modelMatrix);
  vLocal=position;
  vUv=uv;
  vPart=section.x;
  gl_Position=projectionMatrix*viewMatrix*world;
}
