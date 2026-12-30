precision highp float;
varying vec2 vUV;
#ifdef WINDOW
varying vec3 vPortal;
uniform vec3 vAxis;
#endif
uniform sampler2D uStars,uNoise;
uniform vec3 uEye,vBody,vSun,vDirection,vPole,vEquator;
uniform mat3 uLook;
uniform vec2 uFocal,uCenter;
uniform float uCoarse,uTime,uAge,vDomain,vRadius,vFlare,vMorning,vOpen;
const float PI=3.14159265;
const float TAU=6.28318531;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec2 field(vec2 x){return texture2D(uNoise,x).xy;}

vec3 stars(vec3 ray){
  vec2 st=vec2(atan(ray.x,-ray.z)/TAU+.5,asin(clamp(ray.y,-1.,1.))/PI+.5);
  float level=max(0.,log2(713.*length(dFdy(ray)))-.51);
  vec3 map=textureLod(uStars,st+vec2(.16,0.),level).rgb;
  vec3 dust=textureLod(uStars,st*vec2(2.,.78)+vec2(.07,.184),level+1.7).rgb;
  float lum=dot(map*map,vec3(.28,.34,.38));
  float filament=dot(dust*dust,vec3(.36,.21,.43));
  vec3 c=vec3(.001,.0031,.009)+map.gbr*map.gbr*vec3(.108,.24,.37);
  c+=lum*vec3(.18,.37,.39)+filament*vec3(.48,.21,.063)*smoothstep(-.44,.61,ray.y);
  c+=vec3(1.,.89,.76)*smoothstep(.127,.64,lum)*1.79;
  c*=vec3(.24,.225,.36);
  if(vDomain>1.5){
    float cap=1.-smoothstep(.61,.97,abs(dot(ray,vPole)));
    vec3 u=cross(vPole,vEquator);
    vec2 wall=vec2(atan(dot(ray,u),dot(ray,vEquator))/TAU+.5,asin(clamp(dot(ray,vPole),-1.,1.))/PI+.5);
    vec2 a=field(wall*vec2(3.,1.83));
    vec2 b=field(wall*vec2(9.,4.7)+.17*a);
    vec2 w=field(wall*vec2(29.,17.)+.13*b+.21*a);
    float height=wall.y-.47+.16*(a.x-.5)+.093*(b.x-.5)+.034*(w.x-.5);
    float dust=exp(-abs(height)*18.);
    float cliff=.41*a.x+.33*b.y+.28*w.x;
    vec3 sky=textureLod(uStars,wall+vec2(.11,.04),level).rgb;
    vec3 gas=mix(vec3(.026,.17,.27),vec3(.41,.17,.083),smoothstep(.35,.93,b.x));
    c+=gas*pow(cliff,3.)*(.19+dust*.93)*cap;
    c+=sky*sky*vec3(.29,.44,.58)*(.23+.91*dust)*cap;
    vec2 st=field(vec2(41.*wall.x+.27*a.y,1.37*wall.y-.001*uTime));
    float folds=smoothstep(.34,.81,st.x+.18*w.x);
    c+=vec3(.054,.14,.183)*folds*exp(-abs(height-.079)*13.)*.083*cap;
  }
  return c;
}

vec3 observatory(vec3 rd,vec3 c,vec3 light){
  float t=uTime*.005,h=rd.y;
  float a=atan(rd.x,-rd.z)/TAU;
  vec2 n=field(vec2(4.*a,h*.83-t));
  vec2 f=field(vec2(13.*a,n.x*.15+h*.47-t*1.91));
  float shaft=pow(.54*n.y+.64*f.x+.44*f.y,4.);
  float gate=smoothstep(-.32,.46,h+.36*(n.x-.5));
  float sun=max(.0,dot(rd,light));
  vec3 amber=vec3(1.12,.59,.203),blue=vec3(.123,.239,.316);
  c*=.13;
  c+=mix(blue*.081,amber*.19,gate)*(.36+1.02*shaft);
  c+=blue*(.17+.57*shaft)*exp(-7.4*abs(h+.181));
  c+=amber*(.073+.86*shaft)*pow(sun,8.);
  c+=vec3(1.41,1.17,.81)*(.78*pow(sun,61.)+5.*pow(sun,721.));
  float rim=exp(-abs(h+.31)*19.)+.33*exp(-abs(h+.31)*3.2);
  c+=vec3(.23,.72,.61)*rim*.31;
  return c;
}

// Ray / photosphere intersection. The granular convection pattern uses
// the true surface normal; the streamer corona is in polar coordinates.
vec3 furnace(vec3 rd,vec3 axis,float size,vec3 fieldColor){
  float light=dot(rd,axis);
  if(light<.0)return fieldColor;
  vec3 r=rd-axis*light;
  float d=length(r)/size;
  if(d>12.)return fieldColor;
  float t=uTime*.015;
  vec3 t1=normalize(cross(axis,abs(axis.y)<.91?vec3(0.,1.,0.):vec3(1.,0.,0.)));
  vec2 plane=vec2(dot(r,t1),dot(r,cross(t1,axis)))/size;
  float az=atan(plane.y,plane.x)/TAU;
  float height=sqrt(max(d,.001));
  vec2 textureA=field(vec2(3.*az,height*.41-t*.31));
  float bow=(textureA.x-.47)*.37;
  vec2 textureB=field(vec2(19.*az+bow,height*.7-t));
  vec2 stream=field(vec2(67.*az+bow*.6,height*.55-t*1.47));
  float ropes=.41*textureA.x+.57*textureB.x+.49*stream.y;
  float flame=exp(-abs(d-1.-.036*(stream.y-.46))*(12.+24.*textureB.y));
  vec3 warm=vec3(1.26,.42,.084),white=vec3(1.27,1.05,.69);
  vec3 lightField=fieldColor;
  float corona=exp(-max(0.,d-.96)*2.93);
  lightField+=warm*pow(ropes,4.)*corona*.23;
  lightField+=white*(.071+.16*ropes)/(.39+sq(d));
  lightField+=vec3(1.84,.52,.031)*flame*(.73+.81*ropes);
  lightField+=warm*.15*exp(-abs(plane.y)*14.4)*exp(-abs(plane.x)*.51);
  if(d<1.012){
    float z=sqrt(max(0.,1.-d*d));
    vec3 n=normalize((light-size*z)*rd-axis);
    vec2 uv=vec2(.74*n.z+n.x,n.y-.37*n.z);
    vec2 a=field(uv*.72+vec2(t*.41,0.));
    vec2 b=field(uv*2.51+vec2(.12*a.y-t*.49,.16*a.x));
    vec2 salt=field(uv*6.8+.089*b);
    vec2 cells=field(uv*17.4+.61*a+.28*b-t);
    float vein=abs(.52*a.x+.47*b.x+.33*salt.y-.572);
    float cord=exp(-74.*vein);
    float smoke=smoothstep(.46,.81,.54*a.y+.21*b.y+.27*salt.x);
    float sunspot=1.-smoothstep(.021,.121,abs(.51*a.y+.29*b.x+.21*a.x-.23));
    vec3 gas=mix(vec3(.24,.021,.009),vec3(1.74,.49,.067),sat(.91*b.x+.57*a.x-.19));
    gas+=vec3(1.33,.87,.31)*(.37*salt.y+.44*cells.y+.81*smoke+.39*cord);
    gas*=.37+.57*sqrt(z)+.18*cells.x;
    gas*=1.-.87*sunspot;
    gas*=.54+.41*smoothstep(.19,.79,.51*cells.x+.39*b.x+.28*salt.y);
    gas+=vec3(1.89,.86,.16)*exp(-abs(d-1.)*49.)*(.35+salt.y);
    lightField=mix(gas,lightField,smoothstep(.992,1.012,d));
  }
  return mix(fieldColor,lightField,smoothstep(0.,.85,light)*(1.-smoothstep(8.,12.,d)));
}

vec3 limb(vec3 rd,vec3 sun,vec3 c){
  vec3 center=vBody-uEye;
  float z=dot(center,rd);
  if(z<0.)return c;
  vec3 edge=z*rd-center;
  float h=max(0.,length(edge)/vRadius-1.);
  vec3 n=normalize(edge);
  float day=dot(n,sun);
  float twilight=exp(-abs(day+.04)*6.2);
  float angle=max(0.,dot(rd,sun));
  float close=step(vDomain,1.5);
  float column=exp(-h*mix(26.,22.,close));
  float top=exp(-h*mix(107.,84.,close));
  vec3 green=vec3(.056,.55,.704);
  vec3 low=mix(vec3(.006,.175,.29),vec3(.25,.59,.86),smoothstep(-.29,.25,day));
  vec3 rim=low*(.26*column+.64*top);
  rim+=vec3(1.4,.34,.097)*twilight*(.34*column+.64*top);
  rim+=vec3(1.71,1.31,.91)*pow(angle,18.)*column*.68;
  if(close>.5&&h<.44&&uCoarse<.5){
    float az=atan(n.z,n.x)/TAU;
    vec2 a=field(vec2(az*9.+uTime*.009,n.y*.86));
    vec2 b=field(vec2(az*91.+a.x*.28,n.y*2.3-uTime*.013));
    float drape=pow(.42*a.y+.79*b.x,4.)*exp(-h*(17.-a.x*9.));
    float curtain=exp(-abs(h-.054-.046*sin(az*32.+a.y*4.))*19.);
    rim+=mix(green,vec3(.17,1.19,.44),a.y)*(1.-vMorning)*drape*curtain*.66;
  }
  return c+rim*smoothstep(0.,mix(.63,.33,close),z/vRadius)*.61;
}

void main(){
#ifdef WINDOW
  // A window in the sail opens directly onto the orbit seen on exit.
  vec3 ray=normalize(vPortal-uEye);
  vec3 sun=normalize(vec3(-176.,-37.,-435.));
  vec3 planet=normalize(vec3(-12.,-2.,-374.));
  float farSide=smoothstep(52.,174.,distance(vPortal,uEye));
  vec2 p=2.*vUV-1.;
  vec3 view=normalize(mix(ray,normalize(vec3(-.18+p.x*.63,.47*p.y,-1.)),farSide*.89));
  vec3 c=furnace(view,sun,.166,stars(view));
  float d=length(cross(view,planet))/.064;
  if(d<1.&&dot(view,planet)>0.)
    c=vec3(.003,.021,.039)+vec3(.13,.43,.64)*pow(d,7.);
  float edge=smoothstep(.76,1.,length(p));
  c+=vec3(.09,.77,.76)*edge*(.54+.41*sin(length(p)*53.+uTime*3.));
  gl_FragColor=vec4(c,1.);
#else
  vec3 ray=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  vec3 fieldColor=stars(ray);
  vec3 sun=vDirection;
  float r=.189;
  if(vDomain>1.5){
    vec3 m=vSun-uEye;
    sun=normalize(m);
    r=min(.991,vFlare/length(m));
  }
  vec3 c;
  if(vDomain<.5)c=observatory(ray,fieldColor,sun);
  else{
    c=furnace(ray,sun,r,fieldColor*(1.-.64*vMorning));
    c=limb(ray,sun,c);
    if(vDomain<1.5){
      float echo=.5+.5*ray.y;
      c+=vec3(.009,.023,.049)*echo+.005*vMorning;
    }
  }
  if(uAge<.5)c=mix(c,c.bgr*vec3(1.34,1.07,.86),.32);
  if(uAge>1.5)c=mix(c,c.brg*vec3(1.28,.68,1.45),.24);
  gl_FragColor=vec4(max(vec3(.0001),c),1.);
#endif
}
