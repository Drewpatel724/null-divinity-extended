varying vec3 vWorld,vNormal;
varying vec2 vUv;
uniform float shellKind;
vec2 project(vec3 radial){
  vec3 pole=normalize(vec3(.39,.89,.23));
  vec3 axis=normalize(vec3(pole.y,-pole.x,0.));
  vec3 north=cross(axis,pole);
  float y=asin(clamp(dot(radial,pole),-1.,1.));
  float x=atan(dot(radial,axis),dot(radial,north));
  return vec2(x,y);
}
float channel(float x,float w){
  return 1.-smoothstep(w,w+max(.00001,fwidth(x)),abs(fract(x+.5)-.5));
}
vec3 plating(vec3 p,vec3 n,vec3 v,float d){
  vec2 uv=project(n);
  vec2 sector=uv*vec2(7.64,5.63);
  sector.x+=floor(sector.y)*.5;
  vec2 id=floor(sector);
  float random=bit(id);
  vec2 local=fract(sector);
  vec2 outside=min(local,1.-local);
  float rim=min(outside.x,outside.y);
  vec2 tiles=vec2(sector.x*4.,uv.y*11.26);
  tiles.y+=.25*floor(tiles.x);
  vec2 seams=fract(tiles);
  vec2 e=min(seams,1.-seams);
  float cut=min(e.x,e.y);
  float band=channel(tiles.y,.034);
  float stay=channel(tiles.x,.067);
  float lines=channel(tiles.x*6.,.041);
  vec2 arc=vec2(sin(uv.x),cos(uv.x));
  vec2 uv0=uv*vec2(.37,.74)+.024*arc;
  vec2 stain=gas(uv0);
  vec2 pits=gas(uv*vec2(2.61,3.87)+stain*.06);
  vec3 plate=texture2D(uAtlas,uv*vec2(4.42,5.88)+random*.3).rgb;
  vec4 bevel=texture2D(uAlloy,uv*34.4);
  float edge=smoothstep(.003,.014,cut)*smoothstep(.006,.022,rim);
  vec3 lacquer=mix(vec3(.084,.089,.097),vec3(.592,.537,.443),sat(random*.81+stain.x*.21));
  lacquer=mix(lacquer,vec3(.419,.206,.117),smoothstep(.39,.87,pits.x)*.75);
  lacquer*=.41+.77*plate.r;
  lacquer*=.21+.79*edge;
  lacquer*=1.-.44*stay*(1.-.71*lines);
  lacquer*=1.-.57*band;
  lacquer*=mix(.22,1.,smoothstep(.004,.039,vUv.y));
  float rough=.16+.24*bevel.a+.22*stain.y;
  // Differential relief gives the etched panel edges a bevel in
  // world space. Near the rim it catches a narrow line of sunset.
  vec3 dx=dFdx(p),dy=dFdy(p);
  float h=edge*1.5+plate.r*.54+bevel.b*.32-stay*1.3+lines*.3;
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=dFdx(h)*a+dFdy(h)*b;
  vec3 N=normalize(n-sign(det)*grad/max(abs(det),.001));
  N=normalize(mix(n,N,.76));
  float grazing=1.-sat(dot(n,v));
  vec3 B=normalize(vec3(.18,.8,.57));
  vec3 r=reflect(-v,N);
  float above=smoothstep(-.01,.08,dot(n,sun));
  float direct=max(0.,dot(N,sun))*above;
  float bounce=max(0.,dot(N,B));
  vec3 ambient=vec3(.015,.023,.039)+vec3(.084,.129,.20)*bounce;
  vec3 light=ambient+copper*direct*2.71;
  float spec=pow(sat(dot(r,sun)),4./sq(rough))*above;
  vec3 highlight=copper*spec*7.+vec3(.071,.133,.226)*pow(sat(dot(r,B)),12.);
  vec3 c=lacquer*light+highlight*(.072+.65*pow(grazing,3.));
  // Warmth leaks through abraded fault lines near the rupture.
  float heat=cone(vUv.y,24.);
  c+=copper*heat*(.21+.92*pits.y)*(.11+.66*plate.r);
  float strips=fade(.007,.013,abs(outside.x-.045))*channel(tiles.y*4.,.21);
  float blinds=step(.69,bit(floor(tiles*vec2(5.,12.))));
  c+=lamp*strips*blinds*(.76+.38*random)*fade(540.,2510.,d);
  float corona=pow(grazing,5.)*smoothstep(-.39,.14,dot(n,sun));
  c+=copper*corona*(.091+stain.y*.21);
  return c;
}
vec3 wound(vec3 p,vec3 n,vec3 v,float d){
  vec3 delta=cross(dFdx(p),dFdy(p));
  vec3 face=delta*inversesqrt(max(.000001,dot(delta,delta)));
  n=normalize(n+face*sign(dot(n,face))*1.18);
  vec2 uv=vUv;
  float height=length(p)-1480.;
  float bias=sq(n.x);
  vec2 fine=gas(vec2(p.x+p.y*.697,p.z)*.039);
  vec2 stain=gas(vec2(p.x*.64-p.y,p.z)*.009+fine*.049);
  vec3 board=mix(texture2D(uAtlas,p.xz*.022).rgb,texture2D(uAtlas,p.yz*.022).rgb,bias);
  vec4 brushed=mix(texture2D(uAlloy,p.xz*.131),texture2D(uAlloy,p.yz*.131),bias);
  vec2 rim=vec2(height*.0569,uv.x*62.);
  float layer=channel(rim.x,.061);
  float pipes=channel(height*.39,.126);
  float rail=channel(height*.024,.079);
  float vents=channel(rim.y,.279)*rail;
  float shelf=bit(floor(rim));
  float aluminium=.22+.54*smoothstep(.37,.56,stain.x)+.24*shelf;
  vec3 m=mix(vec3(.093,.078,.077),vec3(.46,.425,.341),aluminium);
  m=mix(m,vec3(.126,.097,.073),smoothstep(.61,.91,fine.y));
  m*=.13+.79*board.r+.32*brushed.b;
  m*=.54+.49*smoothstep(.13,.88,board.r);
  m*=1.-.51*layer-.17*pipes;
  m*=1.-.53*rail;
  float heat=cone(height-141.,.057)+cone(height-72.,.074)*.71;
  vec3 R=reflect(-v,n);
  float fres=sq(1.-sat(dot(v,n)));
  float spec=pow(sat(dot(R,sun)),26.);
  vec3 light=mix(vec3(.046,.139,.238),vec3(.237,.256,.306),uv.y);
  light+=vec3(.084,.222,.367)*sat(n.z);
  vec3 c=m*(light+copper*(.13+.53*fine.y)*heat*1.32);
  c+=vec3(.179,.339,.51)*fres*(.037+.33*stain.y)*(.44+.56*board.r);
  c+=lamp*spec*(.33+brushed.b)*directSun();
  c+=copper*heat*sq(fine.x)*sq(stain.x)*(.88+vents*2.);
  c+=lamp*vents*step(.73,board.r)*stain.x;
  c+=tide*lampLight(p)*.64;
  return c+callLight(p)*.36;
}
vec3 lining(vec3 p,vec3 n,vec3 v,float d){
  vec2 uv=project(-n);
  vec2 sector=uv*vec2(9.55,4.71);
  vec2 wind=gas(uv*vec2(.32,.64)+vec2(uTime*.003,.63));
  vec2 clouds=gas(uv*vec2(1.7,1.31)+wind*.16);
  vec3 plate=texture2D(uAtlas,uv*vec2(14.61,7.4)).rgb;
  float shell=channel(sector.x,.034)+channel(sector.y,.044);
  float panel=channel(sector.x*6.,.037);
  float r=plate.r*(.51+.42*wind.y)*mix(1.,.19,sat(shell))+.061*panel;
  float spot=radiance(p);
  vec3 c=mix(vec3(.009,.021,.049),vec3(.039,.119,.153),awake)*r;
  float flash=tremor*cone(uv.x+1.3,3.1);
  c+=vec3(.163,.29,.59)*flash*wind.x;
  float storm=smoothstep(.31,.77,wind.x*.56+clouds.y*.53);
  c+=mix(vec3(.009,.018,.052),vec3(.208,.138,.164),awake)*storm*(.22+clouds.x);
  c+=(callLight(p)*.67+tide*lampLight(p)+lamp*spot)*r;
  float rows=channel(sector.y*4.,.048);
  float points=step(.67,bit(floor(sector*vec2(48.,17.))));
  c+=lamp*rows*points*(.022+.46*awake)*fade(395.,2370.,d);
  return c;
}
void main(){
  vec3 n=normalize(vNormal);
  vec3 p=vWorld;
  vec3 dir=uEye-p;
  float d=length(dir);
  vec3 v=dir/max(d,.01);
  if(dot(v,n)<0.)n=-n;
  vec3 col;
  if(shellKind<.5)col=plating(p,n,v,d);
  else if(shellKind<1.5)col=wound(p,n,v,d);
  else col=lining(p,n,v,d);
  gl_FragColor=vec4(haze(col,p),1.);
}
