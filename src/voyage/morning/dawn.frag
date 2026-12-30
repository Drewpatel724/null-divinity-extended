precision highp float;
varying vec2 vUV;
uniform sampler2D uAir,uNoise,uStars;
uniform vec2 uFocal,uCenter;
uniform mat3 uLook;
uniform vec3 uEast,uEye;
uniform float uTime,uMorning,uCoarse,uReflected,uRemember;
const float PI=3.14159265359;
float sat(float x){return clamp(x,0.,1.);}
float square(float x){return x*x;}
float smooth01(float x){x=sat(x);return x*x*(3.-2.*x);}
vec3 sampleAir(float k,vec2 st){
  vec2 count=vec2(8.,6.),size=vec2(textureSize(uAir,0))/count;
  vec2 start=vec2(mod(k,8.),floor(k/8.));
  vec2 uv=(start+(.5+st*(size-1.))/size)/count;
  vec3 q=texture2D(uAir,uv).rgb;
  return 12.*(q*q)*(q*q);
}
vec3 scatter(vec3 rd){
  float incline=uEast.y/length(uEast.xz);
  float k=clamp(min((incline+.125)*114.7541,35.+(incline-.18)*36.363636),0.,47.);
  float dir=dot(rd.xz,normalize(uEast.xz))/max(.0001,length(rd.xz));
  vec2 st=sqrt(vec2(acos(clamp(dir,-1.,1.))/PI, max(.0,rd.y)));
  return mix(sampleAir(floor(k),st),sampleAir(min(47.,floor(k)+1.),st),fract(k));
}
// Perspective layers with a warm lower face, a self-shadowed body and an
// exposed cirrus edge. Advection stops when the shore clock stops.
vec2 cloud(vec2 p){
  vec2 a=texture2D(uNoise,p*.097).xy;
  vec2 b=texture2D(uNoise,p*.218+vec2(.12*a.x,.13)).xy;
  vec2 c=texture2D(uNoise,p*.473+.029*b).xy;
  vec2 d=texture2D(uNoise,p*1.04+.04*a).xy;
  return a*.52+b*.28+c*.143+d*.057;
}
vec3 clouds(vec3 rd,vec3 c,float lit,vec3 light){
  if(rd.y<-.008)return c;
  float h=rd.y+.021;
  vec2 flow=vec2(.0027,.0008)*uTime;
  vec2 uv=(rd.xz/h+uEye.xz*.000721)*vec2(.193,.51)+flow;
  vec2 wide=texture2D(uNoise,uv*.0361+.071).rg;
  vec2 a=cloud(uv+.4+wide*.34);
  float mist=smoothstep(.005,.079,h);
  float plume=smoothstep(.417,.677,.75*a.x+.25*wide.y);
  float d=length(rd-uEast);
  float fade=smoothstep(.061,.224,d);
  float warm=smoothstep(-.111,.02,uEast.y)*(1.-.76*uMorning);
  vec3 overcast=mix(vec3(.013,.013,.046),vec3(.21,.198,.312),lit);
  vec3 shadow=mix(overcast*.64,overcast,a.y);
  vec3 silver=mix(vec3(.113,.048,.092),vec3(1.08,.486,.267),lit);
  float rim=exp(-11.*abs(a.x-.45));
  vec3 lining=light*(rim+.3)*exp(-d*2.54)*.38;
  vec3 water=mix(shadow,silver,.6*rim*lit+.26*warm)+lining;
  c=mix(c,water,mist*(.32+.56*fade)*plume);
  // Parallel feather streaks coming off the high, cold fringe.
  vec2 v=uv*vec2(.74,3.58)+flow*1.7+vec2(.47,.34);
  float filament=texture2D(uNoise,v*.107+vec2(.07,.103*wide.y)).x;
  float hair=smoothstep(.495,.74,filament)*(.29+.71*wide.r);
  c+=mix(vec3(.03,.014,.04),vec3(1.,.449,.245),lit)*mist*hair*(.1+.25*warm);
  if(uCoarse<.5&&uReflected<.5){
    vec2 pos=uv*1.33+vec2(2.64,-.41)-flow*.4;
    vec2 rock=cloud(pos);
    float cumulus=smoothstep(.519,.61,.83*rock.x+.17*wide.y);
    float value=cloud(pos+vec2(.011,-.036)).r;
    float edge=clamp((rock.x-value)*4.6+.37,0.,1.);
    vec3 scud=mix(shadow,water*1.35,edge);
    scud+=light*exp(-d*3.05)*.84*edge*edge;
    c=mix(c,scud,mist*cumulus*fade*.68);
  }
  return c;
}
// A severed habitat hoop still in low orbit. The sun reaches the exposed
// trusses several minutes before it reaches the sea. The hidden archive
// encounter returns the inner segment and the lights of a second harbour.
vec3 halo(vec3 rd,vec3 c,float lit){
  vec3 n=normalize(vec3(.248,.877,.329));
  vec3 center=vec3(.08,.254,-1.21);
  float d=dot(rd,n);
  float t=dot(center,n)/max(.0001,abs(d))*sign(d);
  if(t<=0.||t>3.6)return c;
  vec3 q=t*rd-center;
  float r=length(q);
  vec3 k=normalize(cross(n,vec3(0.,0.,1.)));
  float a=atan(dot(q,k),dot(q,cross(k,n)))/6.2831853+.5+uTime*.000047;
  float band=abs(r-.913);
  float alt=rd.y;
  float aa=max(1.e-4,fwidth(r));
  float section=abs(fract(a*71.)-.5);
  float breakage=texture2D(uNoise,vec2(floor(a*71.)*.064,.876)).x;
  float opening=step(.279,breakage);
  float girder=abs(fract(a*1031.)-.5);
  float plate=smoothstep(.43,.49,section)*.51+smoothstep(.391,.48,girder)*.31;
  float width=.009+.022*step(section,.453)*step(.367,breakage);
  float body=1.-smoothstep(width-aa,width+aa,band);
  float shade=.14+.51*step(.915,r)+.35*step(0.,q.x);
  vec3 metal=mix(vec3(.015,.026,.066),vec3(.177,.129,.126),lit*.71);
  metal*=shade*(1.-plate);
  float edge=1.-smoothstep(.0,.0019+aa,abs(r-.913-width));
  metal+=vec3(.548,.273,.11)*(.31+lit)*edge;
  metal+=vec3(.216,.387,.77)*step(.373,section)*(.071+.75*step(.75,breakage))*(1.-smoothstep(.001,.003+aa,band));
  float inner=1.-smoothstep(.001,.004+aa,abs(r-.876));
  float fill=sat(body*opening+inner*(.23+.77*uRemember));
  float tr=mix(.91,.48,lit)*smoothstep(.077,.257,alt);
  return mix(c,c*(1.-tr*.87)+metal*tr,fill);
}
void main(){
  vec3 rd=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  float dusk=uMorning;
  float alt=uEast.y;
  float daylight=smoothstep(-.1,.12,alt);
  float lit=smoothstep(-.154,.048,alt);
  float chroma=smoothstep(.001,.201,alt);
  float rise=smoothstep(-.063,.015,alt);
  float sun=length(rd-uEast);
  float forward=pow(max(0.,dot(rd,uEast)),4.);
  float y=max(-.002,rd.y);
  float horizon=exp(-y*6.31);
  float daylightExposure=mix(.844,.45,dusk);
  vec3 air=scatter(rd);
  float block=1./(1.+.54*max(air.r,max(air.g,air.b)));
  vec3 c=air*vec3(1.211,.743,.69)*daylightExposure*block;
  c+=vec3(.011,.048,.164)*dusk*smoothstep(.13,.76,rd.y);
  vec3 cold=vec3(.005,.013,.039)+vec3(.011,.029,.067)*horizon;
  vec3 arc=mix(vec3(.409,.049,.004),vec3(1.713,.317,.057),lit);
  float twilight=exp(-square((alt+.058)*9.61));
  c+=cold*(1.-.83*daylight);
  c+=vec3(.079,.023,.059)*twilight*exp(-square((y-.176)*6.56))*(.46+.54*forward);
  c+=arc*(.18+.78*forward)*twilight*exp(-square((y-.028)*10.1));
  vec2 st=vec2(.5+atan(rd.x,-rd.z)/6.2831853,.5+asin(rd.y)/PI);
  vec3 galaxy=texture2D(uStars,st+vec2(.42,-.104)).rgb;
  c+=galaxy*galaxy*(1.-daylight)*smoothstep(.051,.374,y)*vec3(.369,.31,.47);
  vec3 light=mix(vec3(1.477,.183,.029),vec3(1.67,.797,.263),chroma);
  c=halo(rd,c,lit);
  c=clouds(rd,c,lit,light);
  float rho=sun/.042;
  float limb=sqrt(max(0.,1.-rho*rho));
  float star=(1.-smoothstep(.041,.043,sun))*(.42+.58*limb);
  float glint=exp(-sun*18.)+.59*exp(-abs(sun-.042)*72.);
  c+=light*(glint*.23*rise+star*(3.7+3.6*chroma))*smoothstep(-.006,.004,rd.y);
  float seaMist=1.-smoothstep(-.018,.002,rd.y+max(0.,uEye.y+19.6)*.00029);
  c=mix(c,mix(vec3(.023,.032,.067),vec3(.383,.42,.511),dusk),seaMist);
  gl_FragColor=vec4(c,1.);
}
