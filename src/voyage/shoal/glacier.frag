precision highp float;
varying vec3 wall,normalW,stone,localN;
varying vec4 amount;
uniform vec3 uPulsar,uEye,uPulseCenter,uPulseColor;
uniform float uTime,uAge,uPulse,uCoarse;
uniform sampler2D uNoise,uFaults;
float sat(float x){return clamp(x,0.,1.);}
float sq(float v){return v*v;}
vec2 noiseAt(vec2 uv){return texture2D(uNoise,uv).xy;}
vec4 sheet(vec2 uv){return texture2D(uFaults,uv);}

void main(){
  vec3 N=normalize(normalW);
  vec3 ray=wall-uEye;
  float dist=length(ray);
  ray/=max(.0001,dist);
  if(dot(N,ray)>0.)N=-N;
  float kind=amount.x;
  float grade=amount.y,ambient=amount.z;
  bool shard=kind>1.5;
  float black=step(2.5,kind);
  vec3 S=normalize(uPulsar-uEye);
  vec3 moon=normalize(vec3(-.69,.56,-.62));
  float close=1.-smoothstep(214.,690.,dist);
  // The rock strata share world space. Cleaved planes have anisotropic
  // striations that follow the long axis of each splinter.
  vec3 axes=abs(localN);
  bool top=axes.y>max(axes.x,axes.z);
  vec2 uv=top?stone.xz:(axes.z>axes.x?stone.xy:stone.zy);
  uv+=stone.y*.013;
  if(shard)uv.y*=.47+.38*axes.y;
  vec2 large=noiseAt(uv*.00381+vec2(.22,.71));
  vec2 folded=uv*.0075+large*.041;
  vec2 grain=noiseAt(uv*.041+large*.077);
  vec4 cell=sheet(folded);
  vec4 salts=sheet(folded*3.79+grain*.01);
  float seam=cell.z*.71+salts.z*.49;
  float fault=smoothstep(.38,.84,seam+.32*large.y);
  float strata=(shard?uv.x:stone.y)+large.x*8.25+grain.x*.31;
  vec2 layers=noiseAt(vec2(uv.x*.007,strata*.042));
  float vein=exp(-abs(layers.x-.54-.11*grain.y)*22.);
  float frost=sat(.09+large.x*.37+grain.x*.24+layers.y*.31+.27*cell.a);
  float glitter=.0,split=.0,rime=.0;
  vec2 rough=(cell.xy-.5)*.12+(salts.xy-.5)*.15;
  rough+=(grain-.5)*.096+(large-.5)*.089;
  if(uCoarse<.5&&dist<670.){
    vec4 crumbs=sheet(uv*.17+grain*.04);
    vec2 micro=noiseAt(uv*.414+crumbs.x*.004);
    rough+=(crumbs.xy-.5)*(.063+.22*fault)*close;
    rough+=(micro-.5)*.17*close;
    glitter=pow(micro.x,6.)*sq(crumbs.z);
    split=pow(.23*salts.z+.75*crumbs.z+.48*micro.y,3.)*close;
    rime=smoothstep(.37,.72,.36*frost+.44*micro.x+.12*crumbs.a)*close;
    // Sedimentary bands buckle against the quartz. Cracks contain a hairline
    // of air, with a darker buried layer displaced behind the surface.
    float fin=exp(-abs(micro.x-.62+.24*crumbs.z)*42.);
    vec4 bubble=sheet(uv*.54+rough*.17+ray.xz*.082);
    fault+=fin*sq(crumbs.z)+.32*bubble.z;
    frost+=.31*close*(bubble.a-.5)+.14*close*(micro.x-.5);
    rough+=(bubble.xy-.5)*.21*close;
    glitter+=sq(bubble.z)*pow(sat(micro.x+.17),11.)*close;
  }
  vec3 T=normalize(cross(N,abs(N.y)>.987?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 B=cross(T,N);
  float depth=shard?.91:1.21;
  N=normalize(N+depth*(T*rough.x+B*rough.y)*(1.+seam*.67));
  float ndv=sat(-dot(N,ray)),ndS=dot(N,S),ndP=sat(dot(N,moon));
  float snow=smoothstep(.74,1.15,N.y*.56+frost*.63+.13*layers.y-.05);
  float fresnel=pow(1.-ndv,3.);
  vec3 reflected=reflect(ray,N);
  float primary=sat(dot(reflected,S)),satellite=sat(dot(reflected,moon));
  float front=sat(dot(S,ray)),back=sat(dot(moon,ray));
  float zen=reflected.y;
  float polished=mix(1.,.33,snow);
  float edge=shard?smoothstep(.86,.996,abs(amount.w)):0.;
  float caustic=(.07+.93*pow(large.x,2.21))*(sq(grain.y)+.32*layers.x);
  vec3 key=vec3(.67,.86,1.04);
  vec3 sky=vec3(.043,.086,.142)*(.37+.63*sat(N.y+.28));
  vec3 fill=vec3(1.,.51,.26)*ndP*.167;
  vec3 ice=mix(vec3(.018,.098,.154),vec3(.25,.46,.58),sq(frost)*.71+.162*grade);
  ice=mix(ice,vec3(.78,.84,.87),snow*.81);
  ice+=vec3(.078,.19,.24)*(rime*.27+split*.39);
  ice*=.58+.48*cell.a+.34*grain.x;
  if(uAge<.5){ice=mix(ice,ice.bgr,.32);key=vec3(1.,.87,.68);}
  if(uAge>1.5){ice*=vec3(.75,.63,1.16);key=vec3(.63,.44,1.14);}
  float occlusion=ambient*(.76+.31*large.y+.13*grade);
  float cracks=fault*.33+split*.21+vein*.43+edge*.61;
  // Thin edges transmit the light of the pulsar. Deep ice absorbs the
  // long wavelengths first, leaving a blue-green scattering volume.
  float through=sat(-ndS*.8+.24);
  float path=shard?(.58+.38*grade):.37;
  float subsurface=(.018+.086*through+.26*pow(front,5.))*path;
  vec3 sub=vec3(.021,.48,.77)*subsurface*(.19+caustic+cracks*1.71);
  vec3 rock=(sky+fill+key*(sat(ndS)*.81+.033))*ice;
  rock*=.68+.47*layers.x+.41*cell.a-.24*cracks;
  vec3 reflectedLight=key*(pow(primary,32.)*.46+pow(primary,224.)*3.2);
  reflectedLight+=vec3(.83,.49,.29)*(pow(satellite,21.)*.41+pow(satellite,146.)*1.23);
  reflectedLight+=vec3(.12,.26,.34)*exp(-abs(zen+.12)*6.1)*(.29+.67*large.x);
  reflectedLight+=vec3(.14,.087,.067)*exp(-abs(zen-.27)*8.)*.37;
  reflectedLight*=polished*(.19+.67*grade+.24*fresnel);
  vec3 col=rock+sub+reflectedLight;
  col+=vec3(.46,.87,1.)*(glitter*.39+edge*caustic*.28+fresnel*.056);
  float depth1=1.-smoothstep(-193.,144.,wall.y);
  float radial=smoothstep(.19,.76,frost*.48+.45*large.y);
  float occlude=1.-.67*depth1;
  col*=occlusion*(1.-black*.86)*occlude;
  col+=vec3(.022,.66,.9)*cracks*caustic*pow(radial,6.)*.49;
  col+=vec3(.006,.044,.071)*smoothstep(91.,269.,-wall.y);
  // The plume lights its banks. It does not tint the whole landscape.
  vec2 toJet=vec2(-44.,-846.)-wall.xz;
  float jet=1./(1.+dot(toJet,toJet)*.000037);
  float face=sat(dot(normalize(toJet),N.xz)+.23);
  col+=vec3(1.,.196,.049)*jet*face*(.16+frost*.46+cracks*.4)*(.91+.09*sin(uTime*5.36));
  vec3 toLift=vec3(-98.,112.,-1862.)-wall;
  float lift=1./(1.+dot(toLift,toLift)*.000037);
  col+=vec3(.041,.66,.87)*lift*sat(dot(normalize(toLift),N)+.3)*(.29+.38*caustic);
  col+=vec3(1.,.24,.058)*exp(-abs(wall.z+2356.)*.007)*(.031+.15*cracks);
  if(uPulse>.01){
    vec3 d=uPulseCenter-wall;
    col+=uPulseColor*uPulse*(.14+.56*sat(dot(N,normalize(d))))/(1.+.011*dot(d,d));
  }
  float haze=1.-exp(-dist*.00101);
  vec3 vapour=mix(vec3(.004,.011,.024),vec3(.018,.033,.046),sat(ray.y+.3));
  vapour+=vec3(.12,.049,.031)*pow(back,8.)+vec3(.12,.23,.34)*pow(front,12.);
  col=mix(col,vapour,haze*.88);
  gl_FragColor=vec4(max(vec3(.00036),col),1.);
}
