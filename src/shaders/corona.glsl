// The stellar sky has a nearby component. Integrate a turbulent shell in
// world coordinates so bright wisps and the dust silhouetted against them
// separate when the observer translates. The equirectangular painting is
// at infinity. Both paths use the direction that escaped the gravity well.
vec3 nebula(vec3 field,vec3 rd,float lod){
  if(uCoarse>.5||uInterval>.5)return field;
  vec3 eye=uEye/2800.;
  float b=dot(eye,rd),h=dot(eye,eye)-b*b;
  float start=sqrt(max(.01,.85*.85-h))-b;
  float stop=sqrt(max(.01,1.32*1.32-h))-b;
  vec3 normal=vec3(.107,.978,-.18);
  vec3 middle=eye+rd*((start+stop)*.5);
  float height=dot(normal,middle);
  float layer=1.-smoothstep(.24,.61,abs(height));
  if(layer<.01)return field;
  vec3 velocity=vec3(.00057,.000083,-.00032)*uTime;
  // Gauss-Legendre nodes over the length of the ray inside the shell.
  bool deep=uDeep>.5;
  const vec4 nodes=vec4(-.86113631,-.33998104,.33998104,.86113631);
  const vec4 weights=vec4(.34785485,.65214515,.65214515,.34785485);
  vec3 halfRay=rd*(.5*(stop-start));
  vec3 light=vec3(0.);
  float transmission=1.;
  // Two skew projections of each sample avoid a preferred viewing plane.
  // A cloud absorbs its own backlight while the lit side scatters forward.
  vec3 towards=normalize(uSun-uEye);
  float mu=dot(rd,towards);
  float warmth=smoothstep(-.22,.91,mu);
  // Henyey-Greenstein forward lobe with g=.43 mixed with isotropic dust.
  float phase=.7+.30*.8151/pow(1.1849-.86*mu,1.5);
  float depth=layer*(stop-start)*.5;
  for(int j=0;j<4;j++){
    if(j>=2&&!deep)break;
    vec3 p=middle+halfRay*(deep?nodes[j]:(j==0?-.57735027:.57735027));
    vec3 x=p-velocity;
    vec2 first=vec2(x.x+.43*x.z,.71*x.y-.162*x.x-.144*x.z);
    vec2 other=vec2(.726*x.z-.37*x.x,1.23*x.y+.142*x.z);
    vec2 bulk=textureLod(uNoise,first*.631+vec2(.21,.12),0.).rg;
    vec2 eddy=textureLod(uNoise,other*vec2(1.28,1.83)+.069*bulk+velocity.zy,1.).rg;
    vec2 filaments=textureLod(uNoise,first*vec2(4.73,10.17)+eddy*.14+bulk.y*.095,lod+1.3).rg;
    float ridge=1.-abs(1.-2.*filaments.r);
    float density=.82*bulk.r+.68*eddy.r+.34*filaments.g+.37*ridge;
    float altitude=dot(p,normal)+.29*(bulk.g-.5)+.113*(eddy.y-.5);
    float weight=exp(-abs(altitude)*4.68);
    float mass=13.96*sq(max(0.,density-1.121))*weight;
    float opacity=1.-exp(-depth*mass*(deep?weights[j]:1.));
    float frontLight=smoothstep(.24,.86,bulk.g*.67+.64*eddy.g-.14*filaments.r);
    vec3 cool=mix(vec3(.001,.002,.004),vec3(.085,.242,.455),frontLight);
    vec3 warm=mix(vec3(.016,.004,.002),vec3(.393,.123,.037),frontLight);
    vec3 dust=mix(cool,warm,warmth*smoothstep(.38,.77,eddy.g+.14*bulk.r));
    float exposure=.06+.54*sq(eddy.g)+.74*sq(filaments.g);
    if(deep&&mass>.01){
      // Two taps towards the sun estimate density between this lit cell
      // and the illuminated rim. Skip diffuse empty space.
      float tau=0.;
      for(int s=0;s<2;s++){
        vec3 q=x+towards*(s==0?.035:.132);
        vec2 a=textureLod(uNoise,vec2(q.x+.43*q.z,.71*q.y-.162*q.x-.144*q.z)*.631+vec2(.21,.12),1.).rg;
        vec2 b2=textureLod(uNoise,vec2(.726*q.z-.37*q.x,1.23*q.y+.142*q.z)*vec2(1.28,1.83)+.069*a+velocity.zy,2.).rg;
        float z=dot(q+velocity,normal)+.29*(a.g-.5)+.113*(b2.g-.5);
        float column=sq(max(0.,.82*a.r+.68*b2.r-.71))*exp(-4.68*abs(z));
        tau+=column*(s==0?1.32:2.64);
      }
      exposure*=phase*(.32+.84*exp(-tau));
    }
    light+=transmission*opacity*dust*exposure;
    transmission*=1.-opacity;

  }
  return field*transmission+light;
}

// Intergranular lanes are the cool boundaries of convection cells. Their
// centres drift with the local velocity field on the photosphere.
float cells(vec2 p,float time){
  vec2 tile=floor(p),fp=fract(p);
  vec2 best=vec2(3.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 cell=vec2(i,j);
    vec2 random=texelFetch(uNoise,ivec2(tile+cell)&ivec2(511),0).gb;
    vec2 motion=sin(random.yx*37.2+time*vec2(.73,.57));
    vec2 d=cell+.5+.47*(fract(random*vec2(21.3,37.2))-.5)+.178*motion-fp;
    float v=dot(d,d);
    best=vec2(min(best.x,v),min(best.y,max(best.x,v)));
  }
  vec2 r=sqrt(best);
  return smoothstep(.006,.182,r.y-r.x)*(.54+.61*exp(-3.46*best.x));
}
vec3 photosphere(vec2 p,float d,float footprint){
  float mu=sqrt(max(0.,1.-d*d));
  vec2 q=mat2(.928,.372,-.372,.928)*p;
  float t=uTime;
  float longitude=atan(q.x,max(.0001,mu))+.026*t*(1.-.23*q.y*q.y);
  vec2 uv=vec2(longitude/TAU,.231*q.y);
  float lod=max(0.,log2(119.*footprint/max(.49,mu))-.56);
  vec2 supercell=textureLod(uNoise,uv*vec2(3.,2.68)+vec2(.193,.31),lod).rg;
  vec2 flow=textureLod(uNoise,uv*vec2(7.,6.3)+.132*supercell+vec2(-.011*t,.429),lod+.86).rg;
  float contrast=.51*supercell.r+.49*flow.g;
  float variation=(supercell.x-.5)*.54+(flow.x-.5)*.57+(flow.y-.68)*.39;
  float grain=flow.x;
  float spots=0.;
  if(uCoarse<.5){
    vec2 eddies=textureLod(uNoise,uv*vec2(18.,13.)+.46*flow,lod+1.73).rg;
    vec2 grainlet=textureLod(uNoise,uv*vec2(41.,31.)+.34*eddies,lod+2.82).rg;
    vec2 convect=uv*vec2(236.,183.)+supercell*2.31+1.47*flow+.84*eddies;
    float resolved=1.-smoothstep(.013,.049,footprint/max(.51,mu));
    float membrane=resolved>.005?cells(convect,t):0.;
    grain=mix(.65*eddies.x+.35*grainlet.x,.52*membrane+.5*grainlet.x,resolved);
    contrast+=.26*(grainlet.g-.67);
    variation+=.294*(eddies.r-.48)+.16*(grainlet.r-.5);
    // Magnetically active regions turn past the limb and change shape.
    float spot=length(vec2(sin(longitude-.071),q.y+.19)+.14*(flow-.5)+.044*(grainlet-.5));
    float partner=length(vec2(sin(longitude+.107),q.y+.32)+.13*(flow.yx-.5));
    spots=1.-smoothstep(.021,.089,min(spot,partner*1.42));
    spots+=.42*(1.-smoothstep(.021,.16,spot));
  }
  float magnetic=smoothstep(.72,.953,contrast);
  float temperature=sat(.179+.74*grain+variation);
  float limb=.42+.58*mu;
  vec3 cool=vec3(.73,.103,.014);
  vec3 hot=vec3(2.59,1.126,.219);
  vec3 surface=mix(cool,hot,temperature*temperature);
  surface+=vec3(1.56,1.195,.75)*pow(temperature,8.);
  surface*=limb*(.74+.43*contrast);
  surface*=vec3(1.11,1.21,1.28)+vec3(.31,.46,.68)*mu*mu;
  // Near the centre the line of sight reaches hotter, deeper material.
  surface+=vec3(1.12,.63,.275)*sq(mu*mu)*(.27+1.48*temperature);
  surface*=exp(-1.9*spots);
  surface+=vec3(1.6,.639,.117)*magnetic*(.42+1.27*(1.-mu));
  surface+=vec3(1.46,.37,.049)*exp(-abs(1.-d)*34.)*(.61+flow.r);
  return surface;
}

// Footpoints move apart, twist, brighten and fall back independently of
// the gas flowing around them. Evaluate each arc in the local limb plane.
float arch(vec2 p,vec2 foot,vec2 curl,float t,float span,float height,float pixel){
  vec2 v=vec2(dot(p,vec2(-foot.y,foot.x)),dot(p,foot)-1.);
  if(abs(v.x)>span*2.1||v.y<-.15)return 0.;
  float phase=.5+.5*sin(t);
  float rise=height*(.41+.72*phase);
  vec2 warp=(curl-.5)*vec2(.091,.062);
  float tilt=sin(t*.81)*.47;
  v.x+=v.y*tilt+.061*sin(t*1.35);
  vec2 local=vec2(v.x+warp.x,v.y+.083+warp.y);
  vec2 ellipse=local/vec2(span,rise);
  float radius=length(ellipse);
  float gap=abs(radius-1.)*min(span,rise);
  float width=.007+pixel*.58;
  float core=exp(-gap/width)*(.007/width);
  float veil=exp(-gap*23.);
  float lit=(.23+phase*.84)*(.3+1.22*curl.y)*smoothstep(-.096,.043,v.y);
  return (core*4.16+veil*.96)*lit;
}

vec3 atmosphere(vec2 p,float d,float pixel){
  float a=atan(p.y,p.x)/TAU;
  float t=uTime;
  float h=max(0.,d-1.);
  float lod=max(0.,log2(pixel*72./max(1.,d))-.43);
  vec2 outer=textureLod(uNoise,vec2(a*3.,sqrt(d)*.74-t*.009),lod).rg;
  vec2 ray=textureLod(uNoise,vec2(a*14.+outer.r*.049,sqrt(d)*.35-t*.017),lod+.18).rg;
  float m=sq(.18+.52*outer.g+.73*ray.r);
  float halo=(.094+.15*m)*exp(-d*.64)+.083/(.17+.89*d*d);
  vec3 glow=vec3(.98,.24,.042)*halo;
  glow+=vec3(.81,.301,.059)*(.057+.53*m)*exp(-h*2.42);
  if(d<1.63){
    vec2 plumes=textureLod(uNoise,vec2(a*19.+.047*outer.x,d*.48-t*.028),lod+.014).rg;
    float spicule=exp(-abs(d-.995-.063*plumes.r)*22.);
    glow+=vec3(.887,.22,.023)*spicule*(.22+sq(plumes.x+.28));
    if(uCoarse<.5){
      vec2 feet=textureLod(uNoise,p*1.78+vec2(.47,.72)+outer*.113,lod).rg;
      vec2 knots=textureLod(uNoise,p*3.38+.17*feet+vec2(-.021,.024)*t,lod+.7).rg;
      vec2 curl=.58*feet+.42*knots;
      float loops=arch(p,vec2(.612,.791),curl,t*.391,.229,.354,pixel);
      loops+=arch(p,vec2(-.936,.352),curl.yx,t*.274+2.6,.21,.441,pixel);
      loops+=arch(p,vec2(-.527,-.85),curl,t*.338+4.4,.146,.26,pixel);
      loops+=arch(p,vec2(.982,-.188),curl,t*.523+1.97,.128,.226,pixel);
      glow+=vec3(1.802,.293,.018)*loops;
      glow+=vec3(1.31,.34,.027)*exp(-h*9.7)*pow(curl.x,3.34);
    }
  }
  return glow*(1.-smoothstep(7.2,10.,d));
}

// Project the photosphere into the camera. Streaks and faint lens ghosts
// have the optical axis as their centre. The visible fraction of the
// source cuts their intensity during an occultation by the central shadow.
vec3 flare(vec3 axis,float radius,float visible){
  vec3 sun=axis*uLook;
  if(sun.z>-.16||visible<.001)return vec3(0.);
  vec2 centre=sun.xy/(-sun.z);
  vec2 q=(vUV*2.-1.)*uFocal+uCenter;
  vec2 edge=uFocal-abs(centre-uCenter);
  float vignette=smoothstep(-.21,.16,min(edge.x,edge.y));
  if(vignette<.001)return vec3(0.);
  vec2 delta=(q-centre)/radius;
  float shaft=.131*exp(-abs(delta.x)*.368)*exp(-abs(delta.y)*10.4);
  vec3 f=vec3(1.07,.572,.213)*shaft;
  if(uCoarse<.5){
    float horizontal=exp(-abs(delta.x)*.22)*exp(-abs(delta.y)*33.);
    f+=vec3(.119,.22,.395)*horizontal;
    vec2 g=q+centre*.52;
    float ring=length(g);
    float veil=exp(-sq(ring/.153));
    vec2 ghost=q+centre*1.163;
    float outer=exp(-11.*abs(length(ghost)-.19));
    vec3 glass=vec3(.019,.066,.114)*veil+vec3(.032,.013,.009)*outer;
    glass+=vec3(.017,.067,.074)*exp(-92.*abs(ring-.123));
    f+=glass*min(.58,dot(centre,centre)*.94);
  }
  return f*visible*vignette;
}

vec4 star(vec3 rd,vec3 axis,float radius,float pixel,float visible){
  float d=length(rd-axis)/radius;
  if(uCoarse>.5&&d>10.)return vec4(0.);
  vec3 lens=flare(axis,radius,visible);
  if(uCoarse>.5)lens*=1.-smoothstep(7.2,10.,d);
  vec3 energy=vec3(0.);
  float mask=0.;
  if(d<10.){
    vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
    vec2 p=vec2(dot(rd,right),dot(rd,cross(right,axis)))/radius;
    float width=max(.0007,pixel/radius);
    mask=1.-smoothstep(1.-width*.78,1.+width*.78,d);
    if(mask>.001)energy=photosphere(p,d,width);
    if(mask<.999)energy=mix(atmosphere(p,d,width),energy,mask);
  }
  vec3 light=energy+lens*(1.-mask*.92);
  if(uAge>1.5)light=light.bgr*vec3(.83,.64,.92)+vec3(.063,0.,.108)*light.r;
  if(uAge<.5)light*=vec3(1.15,.939,.82);
  return vec4(light,mask);
}
