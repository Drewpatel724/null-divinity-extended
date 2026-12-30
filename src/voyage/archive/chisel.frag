uniform sampler2D uAtlas,uAlloy;
uniform vec3 uAccent,uPulseCenter,uPulseColor;
uniform float uPulse;
uniform vec2 uSerial;
varying vec3 wall,N;
varying vec4 paint,mark;
varying float chamber;
vec3 environment(vec3 r,float width){
  float rim=abs(length(r-uSunward)-uAtlasSeed.x);
  float slit=abs(r.y+.18);
  float fill=sat(dot(r,vec3(.39,.77,.5)));
  vec3 cold=uIce*(.063+.58*exp(-slit*31./width)+.41*exp(-abs(r.x+.52)*19./width));
  vec3 gloss=uEmber*(.64*pow(fill,5.)+2.21*exp(-rim*38./width));
  vec3 arc=vec3(1.,.73,.47)*(.37*exp(-abs(r.y-.53)*44./width)+.11*pow(fill,15.));
  return cold+gloss+arc;
}
vec3 localAt(vec3 light,vec3 n,vec3 ray,vec3 hue,float scale){
  vec3 d=light-wall;float len=max(dot(d,d),.01);
  d*=inversesqrt(len);
  float ndl=sat(dot(n,d));
  float s=pow(sat(dot(reflect(ray,n),d)),19.);
  return hue*scale*(.049+.52*ndl+1.93*s)/(1.+len*.0041);
}
// Four recessed enamel digits. Work in the physical plate coordinates,
// including angular derivatives, so the serial survives off-axis views.
float stroke(vec2 p,vec2 size){
  return max(abs(p.x)-size.x,abs(p.y)-size.y);
}
float number(vec2 at,float serial){
  float column=clamp(floor(at.x*2.+2.),0.,3.);
  vec2 p=vec2(at.x*2.-column+1.5,at.y);
  int digit=int(mod(floor(serial/pow(10.,3.-column)),10.));
  int segments=digit==0?63:digit==1?6:digit==2?91:digit==3?79:digit==4?102:
    digit==5?109:digit==6?125:digit==7?7:digit==8?127:111;
  int across=p.y>.32?1:p.y<-.32?8:64;
  int above=p.x>.0?2:32;
  int below=p.x>.0?4:16;
  int side=p.y>.0?above:below;
  vec2 bar=vec2(p.x,abs(p.y)-.64*step(.32,abs(p.y)));
  vec2 vert=abs(p)-vec2(.275,.32);
  float d=(segments&across)>0?stroke(bar,vec2(.225,.043)):1.;
  if((segments&side)>0)d=min(d,stroke(vert,vec2(.041,.254)));
  float blur=max(.012,fwidth(at.y)*.68);
  return (1.-smoothstep(-blur,blur,d))*(1.-smoothstep(.23,.71,blur));
}
void main(){
  vec3 to=wall-cameraPosition;
  float distanceToEye=max(.01,length(to));
  vec3 ray=to/distanceToEye;
  vec3 n=normalize(N);
  if(dot(ray,n)>0.)n=-n;
  float id=floor(.5+paint.x);
  float h=paint.z;
  float noise=paint.y;
  vec3 c;
  float energized=chamber<.5?1.:step(chamber-.5,uState.y*5.);
  if(id>=9.&&id<14.){
    vec3 light=id==9.?vec3(1.77,.54,.054):id==10.?vec3(.077,1.15,2.38):
      id==11.?vec3(1.6,1.43,1.18):id==12.?uAccent:vec3(1.6,.071,.016);
    c=light*h*(.69+.31*noise)*(.024+.976*energized);
  }else{
    bool black=id==0.;
    bool gold=id==3.||id==4.;
    bool pearl=id==5.;
    bool glass=id==7.||id==14.;
    bool city=id==8.;
    vec3 coat=black?vec3(.061,.074,.102):id==1.?vec3(.18,.22,.27):
      id==2.?vec3(.44,.5,.59):id==3.?vec3(.48,.217,.067):
      id==4.?vec3(.92,.51,.148):pearl?vec3(.81,.79,.71):glass?vec3(.045,.073,.12):
      city?vec3(.16,.195,.23):vec3(.31,.31,.35);
    vec2 site=mark.xy*(city?.018:.114)+noise*.21;
    vec2 grain=site*3.87;
    vec2 dx=dFdx(grain),dy=dFdy(grain);
    vec3 ux=dFdx(wall),uy=dFdy(wall);
    vec3 plate=texture2D(uAtlas,site).rgb;
    float ao=.58+.42*noise;
    float rough=glass?.11:pearl?.44:gold?.26:.37;
    if(uCoarse<.5&&distanceToEye<155.&&!glass){
      vec4 mill=textureGrad(uAlloy,grain,dx,dy);
      vec4 wear=textureGrad(uAlloy,grain.yx*4.6,dx.yx*4.6,dy.yx*4.6);
      vec2 slope=(mill.rg*2.-1.)+(wear.rg-.5)*.57;
      vec3 a=cross(uy,n),b=cross(n,ux);
      vec3 x=a*dx.x+b*dy.x,y=a*dx.y+b*dy.y;
      float k=inversesqrt(max(1.e-16,max(dot(x,x),dot(y,y))));
      float w=1.-smoothstep(44.,155.,distanceToEye);
      n=normalize(n+(x*slope.x+y*slope.y)*k*.47*w);
      float pitch=grain.x*4.6+wear.g*.09+grain.y*.17;
      float finely=1.-smoothstep(.11,.41,length(vec2(dx.x,dy.x))*4.6);
      float score=sq(.5+.5*cos(6.2831853*pitch))*finely;
      float seam=min(mark.z-abs(mark.x),mark.w-abs(mark.y));
      float patina=exp(-abs(seam-.094)*31.)*step(.01,mark.z);
      rough=mix(rough,.12+.49*mill.a,w*.73);
      rough=clamp(rough+w*(.043*score-.052*patina),.087,.85);
      coat*=1.+w*(.087*score+.29*patina);
      ao*=mix(1.,.36+.59*mill.b+.13*wear.b,w);
    }
    float edge=sat(1.+dot(n,ray));
    float fill=sat(dot(n,normalize(vec3(-.36,.39,.86))));
    float sun=sat(.14+.86*dot(n,key()));
    vec3 reflected=reflect(ray,n);
    vec3 halfV=normalize(key()-ray);
    float sharp=pow(sat(dot(n,halfV)),6./max(.026,rough*rough));
    float spec=.11+1.95*sharp;
    float finesse=.46+.43*plate.r+.37*noise;
    float width=.56+rough*1.55;
    vec3 sky=environment(reflected,width);
    float f=.16+.71*pow(edge,4.);
    vec3 diffuse=coat*(uEmber*(.016+sun*.56)+uIce*(.054+.17*fill)+.029);
    c=diffuse*ao*finesse;
    c+=sky*mix(coat,vec3(1.),f*.51)*ao*(glass?.98:gold?.6:.34);
    c+=uEmber*spec*sun*ao*(.18+f)*mix(coat,vec3(1.),.58);
    c+=uIce*sq(edge)*(.048+.076*noise);
    if(id==6.&&paint.w>6.5&&paint.w<7.5){
      vec2 local=mark.xy/max(mark.zw,.001);
      float code=uAccent.b>2.05?uSerial.y:uSerial.x;
      float bits=number(local,code);
      float line=exp(-abs(max(abs(local.x),abs(local.y))-.94)*82.);
      float edge=1.-smoothstep(.031,.111,abs(fract(local.x*2.+.5)-.5));
      c=c*.073+uAccent*(.12*line+1.26*bits)+sky*.053;
      c*=1.-.44*edge;
    }
    if(id==14.){
      vec2 pt=mark.xy;
      float slit=exp(-abs(pt.y-.11+.064*pt.x*pt.x)*88.);
      c+=uAccent*slit*2.4;
    }
    if(city){
      vec2 windows=abs(fract(mark.xy*vec2(.34,.42))-.5);
      float room=(1.-smoothstep(.14,.29,windows.x))*(1.-smoothstep(.21,.36,windows.y));
      float occupied=smoothstep(.59,.76,plate.r+.19*noise);
      c+=vec3(1.36,.66,.21)*(plate.g+.53*room*occupied)*(.02+.71*energized);
    }
    if(!glass&&paint.w<.5)c+=uAccent*.19*plate.b;
    c+=localAt(vec3(0.,0.,-392.),n,ray,vec3(1.65,.53,.09),.34*uState.x);
    c+=localAt(uPulseCenter,n,ray,uPulseColor,uPulse*2.6);
  }
  gl_FragColor=vec4(air(ray,distanceToEye,c),1.);
}
