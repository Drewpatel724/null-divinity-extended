varying vec3 w,n;
varying vec2 st;
varying vec4 clip;
varying float flow,broken,exitWater;
uniform sampler2D uBackdrop;
uniform float uTransmission,uFall,uRise;
void main(){
  vec3 v=normalize(uEye-w);
  float d=distance(uEye,w);
  vec2 p=w.xz+.47*w.y;
  #ifdef CREST
    if(broken<.018)discard;
    // At an overturn the side of the sheet can be edge-on to the
    // planar projection. Carry some of its unfolded arc coordinate
    // through the fold, so the foam remains distinct there.
    p=vec2(w.x,w.y+.28*w.z)+vec2(.0,24.*uTime);
    if(uCoarse<.5){
      vec2 fold=vec2(st.x*9.7,st.y*2.8-uTime*.16);
      vec2 strain=cloud(fold+cloud(.37*fold)*.16)-.5;
      p+=vec2(17.,28.)*strain+vec2(.071*w.z,-68.*st.y);
    }
  #endif
  #ifdef STREAM
    p=vec2(st.x*211.,st.y*481.-uTime*36.);
  #endif
  vec2 swirl=cloud(.00133*p+uTime*vec2(.0038,-.0061));
  vec4 a=ripple(p*.0047+swirl*.19);
  vec4 b=ripple(p*.0236-.26*swirl);
  vec2 chop=cloud(p*.014+.1*a.gb);
  vec2 small=cloud(p*.083+.12*b.gb);
  vec2 perturb=(a.gb-.5)+.52*(b.bg-.5)+.28*(chop-.5)+.13*(small-.5);
  vec3 N=normalize(n);
  #ifdef CREST
    N=normalize(cross(dFdx(w),dFdy(w)));
  #endif
  if(dot(N,v)<0.)N=-N;
  N=normalize(N+vec3(perturb.x,.42*swirl.x-.22,perturb.y)*.38);
  vec3 r=reflect(-v,N);
  vec3 T=refract(-v,N,uWet>.5?1.333:.75);
  float fresnel=.029+.971*positive(1.-abs(dot(N,v)),4.6);
  float tir=1.-smoothstep(.0,.04,dot(T,T));
  float glass=fresnel+(1.-fresnel)*tir*.85;
  vec2 caustics=plane(w);
  float light=.53*a.r+.41*b.r+.17*chop.r;
  float key=positive(dot(r,SUN),84.);
  float glint=positive(dot(r,SUN),451.);
  float shallow=sat(.51+.63*dot(-N,SUN));
  float silver=positive(sat(.43+r.y),4.);
  vec3 reflection=mix(vec3(.007,.024,.05),vec3(.17,.39,.41),silver);
  reflection+=GOLD*(.21*positive(dot(r,-SUN),32.)+.19*sq(sin(atan(r.x,r.z)*21.))*sat(-r.y));
  reflection+=vec3(1.2,1.48,1.22)*(1.67*key+3.41*glint);
  vec3 marine=mix(vec3(.0023,.023,.058),vec3(.017,.271,.274),shallow);
  marine*=.37+.71*swirl.x+.42*light;
  vec3 backlit=vec3(.09,.84,.77)*positive(dot(-v,SUN),6.)*(.37+swirl.g);
  vec3 water=mix(marine+backlit,reflection,.12+.73*glass);
  float veins=.54*swirl.x+.28*chop.x+.18*small.x;
  float lace=.41*a.a+.34*b.a+.27*small.r+.13*light;
  float froth=smoothstep(.55,.91,veins+.21*lace+.13*flow);
  float alpha=.96;
  #ifdef VAULT
    vec3 night=vec3(.0006,.003,.016);
    float underside=smoothstep(-.45,.25,w.y/700.);
    water=mix(night+vec3(.006,.038,.047)*a.r,water,.11+.89*underside);
    froth*=.18*underside;
    alpha=mix(.94,.31,uWet);
    if(d>.0)alpha*=smoothstep(.29,23.,d);
    water+=.09*underside*vec3(.24,.58,.52)*lightMap(caustics);
  #endif
  #ifdef CREST
    float margin=st.y-.04*(swirl.y-.5)-.036*(chop.g-.5)-.014*(a.b-.5);
    float lip=smoothstep(.72,.991,margin);
    float falling=smoothstep(0.,390.,uFall);
    if(uCoarse<.5){
      // Eddies are carried down the overturning sheet. Thin finger-like
      // filaments demarcate entrained air. Keep world time as their only
      // driver so stopping, reversing and splitting the tide remain exact.
      vec2 advect=p*vec2(.0061,.0021)+swirl*.113;
      vec2 ridge=cloud(advect+chop*.029);
      vec2 folds=cloud(advect*3.6+ridge*.13);
      vec2 fizz=cloud(advect*9.7+folds*.21);
      float roll=smoothstep(.06,.62,st.y)*(1.-smoothstep(.68,.99,st.y));
      float plume=.37*ridge.x+.27*folds.x+.21*fizz.x+.15*small.y;
      float wake=smoothstep(.72,.95,margin);
      margin+=wake*(.112*(folds.x-.5)+.087*(fizz.x-.5)+.06*(chop.x-.5));
      float air=smoothstep(.31,.82,.39*fizz.x+.47*small.x+.14*b.r);
      float exposure=positive(dot(-v,SUN),4.);
      float aerated=smoothstep(.53,.811,plume+.145*lip+.079*roll+.16*flow);
      float lacing=1.-smoothstep(.012,.105,abs(plume-.566));
      float spume=sat(.89*aerated+.38*lacing*(.25+.75*fizz.g)*roll);
      froth+=spume*(.48+.65*air)+.61*air*lip;
      float depth=smoothstep(.07,.92,.27*ridge.x+.34*folds.g+.49*chop.x);
      vec3 through=mix(vec3(.001,.015,.038),vec3(.017,.386,.32),depth);
      through+=vec3(.215,.76,.675)*(.07+.7*exposure)*depth*(.37+.63*light);
      water=mix(through,water,sat(.14+.69*glass));
      water+=vec3(.5,.86,.77)*aerated*(.14+.62*exposure)*(.74+.52*air);
    }
    froth=sat(.71*froth+smoothstep(.63,.93,lace+.33*lip+.13*flow)*(.58+.29*falling));
    // The most dilute edge becomes spray before reaching the last
    // vertex row. Fade by both actual mixing and the sheet's domain.
    float dispersal=(1.-smoothstep(.865,.996,margin))*(1.-smoothstep(.936,.999,st.y));
    if(dispersal<.005)discard;
    alpha=dispersal*broken*(.72+.19*glass+.26*froth)*smoothstep(1.,29.,d)*smoothstep(.0,.19,st.y);
    water+=vec3(.021,.183,.182)*sat(lip+.57*exitWater)*(.26+.74*a.r);
  #endif
  #ifdef STREAM
    froth=.29*froth;
    water+=vec3(.025,.276,.277)*(.26+light);
    alpha=broken*(.49+.27*glass+.29*froth)*smoothstep(13.,62.,d);
  #endif
  // At the boundary one extra half-resolution pass contains only the
  // architecture behind the surface. Projection uses the active eye.
  if(uTransmission>.0){
    vec2 screen=clip.xy/clip.w*.5+.5;
    vec2 refraction=(T.xy+v.xy)*.036+perturb*.012;
    vec4 city=texture2D(uBackdrop,clamp(screen+refraction,.002,.998));
    float transparency=city.a*uTransmission*(1.-.63*glass);
    water=mix(water,city.rgb*vec3(.74,.93,.98),.81*transparency);
  }
  #ifdef VAULT
    if(uCoarse<.5){
      vec2 shear=cloud(p*vec2(.003,.0015)+swirl*.29+vec2(.003,.004)*uTime);
      float curl=.59*shear.x+.21*swirl.x+.2*chop.r;
      float lacework=1.-smoothstep(.002,.084,abs(curl-.563));
      vec3 deep=mix(vec3(.001,.006,.023),vec3(.013,.134,.172),smoothstep(.18,.76,curl));
      water=mix(water,deep,.49*underside);
      water+=vec3(.06,.335,.303)*sat(1.3*underside-.21)*(.29*lacework+.42*lightMap(caustics)*sq(curl));
      froth+=.42*underside*smoothstep(.56,.94,curl+.14*lace)*(.29+.71*lacework);
    }
  #endif
  vec3 foam=mix(vec3(.13,.4,.45),vec3(.81,.96,.89),.19+.62*light+.2*shallow);
  water=mix(water,foam,froth*.96);
  water+=vec3(.76,1.07,.98)*(.016+.33*glass)*(key+2.*glint);
  vec3 col=atmosphere(water,w);
  #ifdef VAULT
    col+=volume(-v,d,.00167,uCoarse>.5?2:8)*(.16+.59*sat(-v.y+.1));
  #endif
  gl_FragColor=vec4(col,sat(alpha));
}
