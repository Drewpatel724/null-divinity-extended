precision highp float;
varying vec2 vUV;
uniform sampler2D uRaw,uHalo1,uHalo2,uHalo3,uHalo4,uHalo5;
uniform vec2 uPixel;
uniform vec3 uTint;
uniform sampler2D uNoise;
uniform float uWarp,uRegion,uTrace,uIris;
uniform sampler2D uSensor;
uniform float uMode,uNow,uWave,uPower,uMotion,uDamage,uKick,uFlash,uHurt,uVelocity,uFade,uAspect,uCoarse;
vec3 film(vec3 x) {
  // A luminance-preserving shoulder in a wider set of working primaries.
  // Neutral highlights stay neutral. Saturated instrument lights retain hue
  // in the midtones, then roll into a common white as the well fills.
  float gain=uIris>.5?exp2(texelFetch(uSensor,ivec2(0),0).r):1.;
  x=clamp(x*(.924*gain),vec3(0.),vec3(96.));
  float y=dot(x,vec3(.2126,.7152,.0722));
  vec3 w=mix(x,vec3(y),.114);
  // Rational soft knee, monotone to the white limit at infinity. This
  // also avoids clipping at the previous hard shoulder above ~7 stops.
  vec3 a=w*(2.51*w+.039);
  vec3 v=a/(a+.557*w+.153);
  float Y=dot(v,vec3(.2126,.7152,.0722));
  v=vec3(Y)+(v-Y)*1.12867;
  float peak=max(max(v.r,v.g),v.b);
  float floorC=min(min(v.r,v.g),v.b);
  float fit=min(1.,min((1.-Y)/max(peak-Y,.00001),Y/max(Y-floorC,.00001)));
  v=mix(vec3(Y),v,fit);
  // Apply the display transfer once. In particular, keep dim sky and
  // reflected black chrome on the linear toe instead of a gamma lift.
  vec3 soft=max(vec3(0.),v);
  vec3 display=mix(12.92*soft,1.055*pow(soft,vec3(1./2.4))-.055,step(.0031308,soft));
  return clamp(display,0.,1.);
}
float grain(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711056,.00583715))));}
vec3 smoothEdges(vec2 uv){
  vec3 c=texture2D(uRaw,uv).rgb;
  vec3 t=texture2D(uRaw,uv+vec2(0.,uPixel.y)).rgb,b=texture2D(uRaw,uv-vec2(0.,uPixel.y)).rgb;
  vec3 r=texture2D(uRaw,uv+vec2(uPixel.x,0.)).rgb,l=texture2D(uRaw,uv-vec2(uPixel.x,0.)).rgb;
  vec3 av=(l+r+t+b)*.25;
  float strength=smoothstep(.012,.25,length(c-av))*.25;
  return mix(c,min(av,c*1.5+.18),strength);
}
// During a crossing the two poles of the optical field become adjacent.
// Separate the continuous observer clock from reversible local time.
vec3 foldLight(vec3 image,vec2 p,float radius,float amount){
  float theta=atan(p.y,p.x)*.15915494;
  float depth=1./(.18+radius);
  float lane=theta*3.+.062*depth*amount;
  float advance=uNow*.47*uMotion;
  vec2 a=texture2D(uNoise,vec2(lane,depth*.105+advance)).rg;
  vec2 b=texture2D(uNoise,vec2(lane*6.,depth*.087+advance*.79)).rg;
  float fog=clamp(.7*a.x+.5*b.y,0.,1.);
  float strand=pow(max(.01,fog),5.);
  float veil=smoothstep(.07,.94,amount);
  float edge=abs(radius-(.56-.47*amount+.014*(a.x-.4)));
  float shell=.004/max(.003,edge);
  float horizon=pow(max(.01,1.-smoothstep(0.,.83,radius)),6.);
  float spread=.8*smoothstep(.0,.7,radius)+.2;
  vec3 spun=mix(vec3(.22,.077,.020),vec3(.075,.37,.54),smoothstep(.22,.63,a.y));
  vec3 seam=mix(vec3(.7,.37,.16),vec3(.52,.93,1.48),b.x);
  vec3 light=spun*(.042+.48*fog+2.12*strand)*spread;
  light+=seam*(.041+shell*(.49+1.16*strand)+.22*exp(-edge*36.));
  light+=vec3(1.,.76,.47)*horizon*(.15+5.*amount*amount);
  light+=seam*.68*exp(-abs(p.y)*112.)*exp(-radius*6.)*amount;
  vec3 swept=texture2D(uRaw,vec2(.5)+p/vec2(uAspect,1.)*(1.-amount*.29)).rgb;
  image=mix(image,swept,.32*amount*uMotion);
  float cover=smoothstep(.33, .939,amount);
  vec3 result=image*(1.-cover)+light*veil;
  return mix(image*(1.-cover)+vec3(.015,.026,.049)*cover,result,uMotion);
}
void main(){
  vec2 c=vUV-.5,p=c*vec2(uAspect,1.);
  float d=length(p);
  float fracture=0.,split=0.;
  if(uWave>=0.){
    float ring=d-uWave*(.65+uAspect*.6);
    fracture=exp(-abs(ring)*21.);
    split=exp(-abs(ring)*9.);
  }
  float edge=dot(c,c)*2.;
  float speed=uVelocity*uMotion;
  float channel=(min(.00044,1.1*uPixel.x)*edge+split*.029*uMotion+.00086*speed+.008*uHurt*uMotion);
  float distort=(.056*fracture+uKick*.017+uPower*.018)*uMotion;
  vec2 uv=vUV+c*(distort-speed*.013*edge);
  if(uWarp>.0001){
    float bend=uWarp*uMotion*(.14+.61*edge);
    uv-=c*bend+vec2(c.y,-c.x)*bend*.35;
  }
  vec3 col=uCoarse>.5||uTrace>.5?texture2D(uRaw,uv).rgb:smoothEdges(uv);
  if(uCoarse<.5||channel>.003){
  col.r=mix(col.r,texture2D(uRaw,uv+c*channel).r,.7);
  col.b=mix(col.b,texture2D(uRaw,uv-c*channel).b,.7);
  }
  if(speed>.1&&uTrace<.5){
    col=mix(col,(texture2D(uRaw,uv-c*speed*.034).rgb+texture2D(uRaw,uv-c*speed*.016).rgb)*.5,speed*edge*.32);
  }
  vec3 haze;
  if(uCoarse>.5){
    haze=texture2D(uHalo1,uv).rgb*.23+texture2D(uHalo3,uv).rgb*.56+texture2D(uHalo5,uv).rgb*.75;
  }else{
    haze=texture2D(uHalo1,uv).rgb*.14+texture2D(uHalo2,uv).rgb*.19+
      texture2D(uHalo3,uv).rgb*.26+texture2D(uHalo4,uv).rgb*.38+texture2D(uHalo5,uv).rgb*.57;
  }
  // Use a short scatter lobe near highlights. Suppress the widest
  // veiling component where multiple intense sources share the frame.
  float scatter=uRegion>10.5?.134:uRegion>6.5?.256:.373;
  col+=haze*(scatter/(1.+.24*dot(haze,vec3(.2126,.7152,.0722))));
  col+=uTint*(fracture*.59+split*.08);
  float intensity=abs(uMode);
  vec3 tint=uMode<0.?vec3(.56,.22,1.):(uMode>1.5?vec3(1.,.46,.08):vec3(.15,.8,1.));
  if(intensity>.0){
    float v=dot(col,vec3(.27,.55,.18));
    col=mix(col,vec3(v)*tint,.45*edge+.095);
    col+=tint*edge*edge*.135;
    if(uRegion>6.5&&uRegion<7.5&&uMode>.5&&uMode<1.5)col*=.86-.27*edge;
  }
  col+=uHurt*edge*vec3(.65,.018,.004)+uFlash*vec3(.33,.72,.94)*(.32+edge)*(.28+.72*uMotion);
  col*=1.-smoothstep(.12,.9,edge)*.49;
  if(uWarp>.0001)col=foldLight(col,p,d,uWarp);
  col=film(col);
  col+=vec3(.5,.75,1.)*.007;
  col+=(grain(gl_FragCoord.xy+floor(uNow*13.))-.5)*.005;
  gl_FragColor=vec4(mix(col,vec3(.003,.009,.016),uFade),1.);
}
