varying vec4 vCoat,vUv;
varying vec3 vWorld,vN;
uniform float uProjected,uBody;
uniform vec3 uMirror;
uniform float uAsh;

// Radiance of a polished surface facing the stacks. The two long
// apertures in the stone appear as strips in the reflected directions.
vec3 env(vec3 r,float blur,vec3 w){
  vec3 axis=solarAxis();
  float d=length(r-axis);
  float rim=abs(d-solarRadius());
  vec3 iron=cool(),gold=warm();
  float h=r.y+.00021*w.y;
  float box=max(abs(r.x),abs(r.z));
  float y=h/max(.15,box);
  float wall=.45+.55*r.z*r.z;
  vec3 c=iron*(.015+.058*max(0.,h)+.011*wall);
  c+=gold*(.37*exp(-d*4.7)+1.78*exp(-rim*17./blur));
  c+=iron*(.79*exp(-abs(y-.49)*16./blur)+.46*exp(-abs(y+.31)*23./blur))*wall;
  c+=gold*(.55*exp(-abs(y-.13)*54./blur)+.37*exp(-abs(y+.72)*13./blur))*(1.-wall*.64);
  float light=max(0.,dot(r,keyDir));
  c+=vec3(1.16,1.29,1.4)*(.84*pow(light,19.)+4.7*pow(light,152./blur));
  float other=max(dot(r,vec3(.69,.41,.58)),0.);
  c+=gold*(.27*pow(other,12.)+1.4*pow(other,39.));
  return c;
}
vec3 lightFrom(vec3 p,vec3 w,vec3 n,vec3 v,vec3 col,float power){
  vec3 d=p-w;
  float a=dot(d,d);
  vec3 dir=d*inversesqrt(max(.001,a));
  float h=max(0.,dot(dir,reflect(-v,n)));
  return col*power*(.11+.58*sat(dot(n,dir))+.92*pow(h,14.))/(1.+a*.0094);
}
void main(){
  vec3 w=vWorld;
  vec3 I=w-uEye;
  float dist=length(I);
  I/=max(.0001,dist);
  vec3 N=normalize(vN);
  vec3 dx=dFdx(w),dy=dFdy(w);
  if(uProjected>.5)N=normalize(cross(dx,dy));
  if(dot(N,I)>0.)N=-N;
  float id=floor(vCoat.x+.5),v=vCoat.y;
  float detail=vCoat.z;
  vec3 color;
  vec3 iron=cool(),gold=warm();
  if(id>=9.&&id<14.){
    vec3 tint=id==9.?vec3(2.13,.86,.22):id==10.?vec3(.065,1.05,1.62):
      id==11.?vec3(1.86,1.92,1.86):id==12.?uAccent:vec3(1.7,.18,.08);
    float pulse=.92+.08*sin(v*19.+uTime*2.2);
    color=tint*(.72+v*.37)*pulse*detail;
    dist*=.59;
  }else{
    bool brass=id==3.||id==4.;
    bool visor=id==14.;
    bool glass=id==6.||id==7.||visor;
    bool city=id==8.;
    vec3 metal=vec3(.41,.5,.55);
    if(id==0.)metal=vec3(.035,.051,.065);
    if(id==1.)metal=vec3(.15,.174,.192);
    if(id==3.)metal=vec3(.38,.203,.088);
    if(id==4.)metal=vec3(.94,.587,.218);
    if(id==5.)metal=vec3(.92,.87,.74);
    if(id==6.)metal=vec3(.12,.245,.253);
    if(id==7.)metal=vec3(.021,.05,.079);
    if(visor)metal=vec3(.062,.085,.103);
    if(city)metal=vec3(.118,.153,.19);

    vec2 uv=vUv.xy*detail*(city?.0031:.032)+v*vec2(3.17,5.19);
    vec4 tex=texture2D(uEtch,uv);
    vec2 slope=tex.gb-.502;
    vec2 cloud=texture2D(uNoise,uv*.353).rg;
    float wear=sat(.39+cloud.r*.66+.49*(cloud.g-.5));
    float polish=.46+.86*tex.r;
    float eps=.14;
    if(uCoarse<.5){
      vec4 fine=texture2D(uEtch,uv*5.17);
      slope+=.61*(fine.gb-.502);
      polish*=.61+.72*fine.r;
      eps=glass?.126:brass?.47:.63;
    }
    vec2 ex=dFdx(uv),ey=dFdy(uv);
    vec3 s0=cross(dy,N),s1=cross(N,dx);
    vec3 a=s0*ex.x+s1*ey.x,b=s0*ex.y+s1*ey.y;
    float g=inversesqrt(max(1.e-15,max(dot(a,a),dot(b,b))));
    vec3 bump=(a*slope.x+b*slope.y)*g;
    N=normalize(N+bump*(visor?.018:eps)*(.59+wear));
    float face=abs(dot(-I,N)),edge=pow(1.-min(face,1.),4.);
    vec3 R=reflect(I,N);
    vec2 border=vUv.zw-abs(vUv.xy);
    float bevel=min(border.x,border.y);
    float roll=max(.045,fwidth(bevel));
    float trim=clamp(1.-max(0.,bevel)/roll,0.,1.)*min(1.,.09/roll);
    float ao=shade(w,N);
    float key=(.067+.933*ao)*sat(dot(keyDir,N));
    float rim=sat(dot(N,solarAxis()));
    float indirect=sat(N.y*.5+.5);
    vec3 diffuse=iron*(.045+.097*indirect+.13*key);
    diffuse+=vec3(.72,.79,.83)*key+gold*.74*rim;
    diffuse+=vec3(.52,.321,.162)*.22*sat(dot(N,vec3(.71,.42,.558)));
    float rough=(glass?1.02:brass?1.23:1.43)+.38*(1.-wear);
    vec3 ref=env(R,rough,w);
    float mirror=glass?.85:brass?.64:id==5.?.19:.388;
    color=metal*(.52*diffuse+mirror*ref*(.52+.48*ao));
    color+=ref*(.011+.34*edge);
    color*=polish*(.67+.47*tex.r)*(.65+.49*v)*(.57+.47*wear);
    color+=mix(iron,gold,float(brass))*trim*(.13+.37*key+.24*rim);
    if(glass){
      // Looking into thick dark quartz exposes a displaced internal
      // reflection and a second, silvered layer under the visible face.
      vec2 offset=vec2(dot(I,a),dot(I,b))*g;
      vec4 stria=texture2D(uEtch,uv*.41+offset*(.087+.14*tex.r));
      float hair=pow(sat(.54+cloud.y-.54*stria.r),6.);
      vec3 inner=env(refract(I,N,.674),1.86,w);
      color+=inner*metal*(.12+hair*.39+stria.a*.31);
      color+=uAccent*.041*hair*(.24+edge);
      color+=mix(iron,gold,.39)*(.14*edge+.17*pow(edge,4.));
    }
    if(city){
      vec2 st=vUv.xy*detail*vec2(.47,.389);
      vec2 bank=floor(st);
      float lit=textureLod(uNoise,(bank+v*46.)/512.,0.).b;
      float strip=step(.62,lit)*step(.28,fract(st.x))*step(.68,fract(st.y));
      color+=mix(gold,iron,step(.43,v))*strip*.72*(1.-smoothstep(.59,1.6,length(fwidth(st))));
      color+=tex.a*mix(gold,iron,v)*1.27;
    }else color+=uAccent*tex.a*(brass?.18:.49);
    if(dist<580.){
      vec3 hit=lightFrom(uWeights[0],w,N,-I,vec3(1.4,.49,.104),1.02);
      hit+=lightFrom(uWeights[1],w,N,-I,vec3(.04,.7,1.14),1.16);
      if(uPulse>.015)hit+=lightFrom(uPulseCenter,w,N,-I,uPulseColor,.42*uPulse);
      color+=hit*mix(metal,vec3(.19),.28)*polish*polish*(.23+.49*tex.r)*(.84+.16*wear);
    }
    if(uBody>.5){
      float front=sat(dot(-I,N));
      float side=sat(dot(N,vec3(.64,.57,.515)));
      float wrap=.058+.21*front+.23*side;
      color+=metal*polish*vec3(.68,.8,.91)*wrap*.57;
      color+=uAccent*(.006+.16*edge+.021*tex.a);
      // The ceramic face has two optical surfaces. The outer surface
      // reflects the gallery while the pupil sits below the clear coat.
      if(visor){
        vec2 st=vUv.xy+vec2(dot(I,a),dot(I,b))*g*.092;
        st.y-=.136;
        float r=length(st),theta=atan(st.y,st.x);
        float detail=max(.003,fwidth(r));
        float ticks=.12+.88*smoothstep(-.14,.14,cos(theta*24.));
        float annulus=1.-smoothstep(.051,.051+detail,abs(r-.399));
        float rim=1.-smoothstep(.012,.012+detail,abs(r-.526));
        float iris=1.-smoothstep(.14,.14+detail,abs(st.x)+.178*abs(st.y));
        float pin=1.-smoothstep(.04,.04+detail,abs(st.x)+.095*abs(st.y));
        float grille=pow(.5+.5*sin(87.*st.y),18.)*(1.-smoothstep(.03,.11,detail));
        color=color*.46+ref*(.071+.25*edge);
        color+=warm()*(.49*rim+.28*annulus*ticks);
        color+=uAccent*(1.46*iris+pin+.31*annulus*ticks+.024*grille);
      }
    }
  }
  if(uBody>.5&&uAsh>0.){
    vec3 q=w-uMirror;
    float h=dot(q,vec3(.16,1.,-.17))/38.+.649-uAsh;
    vec2 grit=texture2D(uNoise,.087*q.xy+.029*q.z).rg;
    h+=(grit.x+grit.y-1.)*.062;
    if(h<0.)discard;
    vec3 flare=mix(uAccent,vec3(1.78,1.47,1.32),grit.x);
    color+=flare*(.27*exp(-h*23.)+2.57*exp(-h*83.));
  }
  color=air(w,I,dist,color);
  gl_FragColor=vec4(max(vec3(.00015),color),1.);
}
