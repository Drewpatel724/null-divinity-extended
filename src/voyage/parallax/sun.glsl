
vec3 heavens(vec3 rd,vec3 axis,float lod){
  vec2 st=skyCoord(rd);
  vec3 bg=textureLod(uStars,st,lod).rgb;
  vec2 noise=texture2D(uNoise,st*vec2(4.,2.)).rg;
  vec3 gas=textureLod(uStars,vec2(2.*st.x,.25+st.y*.591)+noise*.024,lod+.4).rgb;
  vec3 mist=bg*bg*.51+gas.bgr*gas.bgr*vec3(.71,.96,1.15)*.89;
  vec3 blue=cool(),amber=warm();
  float h=rd.y-.24*rd.x+.017;
  float y=abs(h);
  float band=exp(-3.84*y);
  float halo=max(0.,dot(axis,rd));
  vec2 uv=vec2(st.x*8.+uTime*.001,h*1.74);
  vec2 dust=texture2D(uNoise,uv).rg;
  vec2 cloud=texture2D(uNoise,uv*3.04+dust*.32).rg;
  float filament=pow(sat(.51*dust.g+.61*cloud.g+cloud.r*.45-.16),3.21);
  mist+=blue*(.003+.024*band*(.51+noise.r)+filament*band*.097);
  mist+=amber*(.017*band+.13*filament*exp(-y*7.)*sq(halo));
  return mist;
}
vec3 eclipse(vec3 rd,vec3 col,vec3 axis,float scale){
  float r=length(rd-axis)/scale;
  if(r>5.1)return col;
  vec3 u=normalize(cross(axis,vec3(0.,1.,0.)));
  vec3 v=cross(u,axis);
  vec2 p=vec2(dot(rd,u),dot(rd,v))/scale;
  float a=atan(p.y,p.x)/tau;
  float t=uTime*.011;
  vec2 swirl=textureLod(uNoise,vec2(5.*a,1.07*r-t),.27).rg;
  a+=(swirl.x-.49)*.043*min(1.,abs(r-1.3))+.017*r;
  vec3 flame=warm();
  vec2 large=textureLod(uNoise,vec2(a*6.,.28*log(r+.18)-t),.26).rg;
  vec2 detail=textureLod(uNoise,vec2(a*17.+large.r*.007,r*.42-t*1.16),.3).rg;
  vec2 filigree=textureLod(uNoise,vec2(a*31.,r*1.43-t*1.63),.42).rg;
  float jets=pow(sat(.17+large.g*.46+detail.g*.46+filigree.r*.41),3.86);
  float plasmaBand=pow(sat(.77+swirl.y*.23-abs(detail.x+.42*filigree.y-.71)),6.);
  jets+=.24*plasmaBand;
  float crown=r-1.,f=abs(crown);
  float bright=dot(normalize(p+1e-7),normalize(vec2(-.89,.412)));
  float pearlescence=.45+.47*bright+.13*jets;
  float ring=1.-smoothstep(.002,.01,crown);
  float d=length(p+vec2(.896,-.404));
  float bead=.0021/(.000216+sq(d));
  vec3 plasma=flame*(.29+jets*1.14)*exp(-4.7*f)*pearlescence;
  plasma+=mix(cool(),flame,.68)*exp(-1.31*f)*jets*pearlescence*.26;
  plasma+=vec3(1.13,.85,.57)*bead*2.35;
  plasma+=flame*(.22*exp(-f*37.)+1.63*exp(-f*131.))*(.67+.74*jets)*(.43+pearlescence);
  plasma+=vec3(.97,.78,.57)*exp(-f*252.)*(2.44+2.8*jets)*(.28+pearlescence);
  if(ring>0.){
    float z=sqrt(max(0.,1.-dot(p,p)));
    vec2 uv=p/(.946+z);
    vec2 mass=texture2D(uNoise,uv*1.25+vec2(.16,t*.04)).rg;
    vec2 fissure=texture2D(uNoise,uv*7.5+mass*.17).rg;
    float crust=pow(sat(mass.g*.39+fissure.r*.47+mass.r*.32),2.);
    vec3 body=vec3(.0011,.0018,.0024)+cool()*(.001+.008*crust);
    body+=flame*crust*(.032*exp(-9.*f)+.23*exp(-50.*f))*pearlescence;
    col=mix(col,body,ring);
    plasma*=mix(1.,.015+exp(-91.*f),ring);
  }
  plasma+=flame*exp(-d*4.4)*.16;
  float streak=exp(-abs(p.y-.404)*138.)*exp(-abs(p.x+.896)*2.6);
  plasma+=vec3(.796,.674,.521)*streak*.54;
  float blaze=uShine+uFinal;
  float arc=abs(crown-1.26*uOpen);
  float flash=(exp(-arc*29.)+exp(-arc*160.))*(.48+jets*2.)*.61;
  plasma+=blaze*mix(flame,cool(),.52)*(flash+jets*exp(-f*2.63)*(1.-.82*ring));
  plasma+=bead*blaze*vec3(3.1,2.17,1.71);
  plasma+=uFinal*vec3(1.41,.93,.51)*(.21+plasmaBand)*exp(-f*.88);
  return col+plasma*(1.-smoothstep(4.,5.1,r));
}
