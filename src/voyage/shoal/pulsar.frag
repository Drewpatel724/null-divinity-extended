precision highp float;
varying vec2 vUV;
uniform mat3 uLook;
uniform vec2 uFocal,uCenter;
uniform vec3 uEye,uPulsar;
uniform float uTime,uAge,uCoarse;
uniform sampler2D uStars,uNoise;
const float PI=3.14159265359,TAU=6.28318530718;
float sat(float f){return clamp(f,0.,1.);}
float sq(float f){return f*f;}
vec2 sphere(vec3 p){return vec2(.5+atan(p.x,-p.z)/TAU,.5+asin(clamp(p.y,-1.,1.))/PI);}
vec2 cloud(vec2 p){return texture2D(uNoise,p).xy;}

// Filaments of the remnant are faint optically thin lines seen against
// a cooler, older arm of the galaxy. Reuse the distant stellar radiance
// with a different galactic pole. Parallax comes from the younger material.
vec3 remnant(vec3 rd,float lod){
  vec3 d=normalize(rd+vec3(-.08,.18,-.04)*rd.x-vec3(.0,.17,.0));
  vec2 uv=sphere(d);
  vec3 c=textureLod(uStars,uv+vec2(.132,0.),lod).rgb;
  vec3 base=c*c;
  vec2 v=sphere(normalize(rd+vec3(.04,.24,-.05)*rd.z+uEye*.000037));
  vec2 knots=cloud(v*vec2(13.,9.));
  vec3 outer=textureLod(uStars,vec2(v.x+.47,v.y)+.024*(knots-.5),lod+.45).rgb;
  vec2 wine=cloud(v*vec2(8.,5.)-.022*knots);
  float fil=exp(-abs(.34-wine.x-.22*outer.y)*24.);
  float gas=dot(outer*outer,vec3(1.,.72,.49));
  vec3 dust=vec3(1.,.19,.047)*(.17+fil*.7)*gas;
  vec3 scar=base.bgr*vec3(.51,.28,.32)+base*vec3(.33,.17,.24);
  scar+=dust*1.46+(.14+.39*wine.y)*gas*vec3(.41,.072,.027);
  scar+=vec3(.24,.36,.55)*sq(sat(c.g-.11));
  scar+=pow(sat(c.r+.13),6.)*vec3(.73,.75,.88);
  if(uCoarse<.5){
    vec2 wisps=cloud(v*vec2(24.,13.)+.19*knots+.14*wine);
    float shadow=smoothstep(.36,.72,wine.x*.67+wisps.y*.32+knots.y*.28);
    float cold=exp(-abs(wisps.x*.56+wine.y*.42-.43)*71.);
    scar*=.69+.48*shadow;
    scar+=vec3(.34,.64,.83)*cold*pow(sat(gas),2.)*.61;
  }
  if(uAge<.5)scar=scar*vec3(1.29,1.33,1.12)+gas*vec3(.19,.073,.028);
  if(uAge>1.5)scar=scar.bgr*vec3(.77,.63,1.34);
  return scar+vec3(.00023,.00053,.0012);
}

// A bipolar radio source. The pencil beam precesses; successive packets
// reach the surrounding gas later. The wind has an oblique termination
// shock and a striped equatorial outflow with a brighter approaching side.
vec3 neutron(vec3 rd,vec3 axis){
  float facing=dot(rd,axis);
  if(facing<.24)return vec3(0.);
  vec3 E=normalize(cross(axis,vec3(0.,1.,0.))),N=cross(E,axis);
  vec2 p=vec2(dot(rd,E),dot(rd,N))/facing;
  float r=length(p),t=uTime;
  vec2 j=mat2(.898,.44,-.44,.898)*p;
  float h=abs(j.y),travel=h-t*.26;
  float beat=.5+.5*sin(4.06*t);
  float phi=h*11.84-4.06*t;
  float axisX=j.x-j.y*(.017*sin(phi)+.031*sin(2.55*h+t*.42));
  float width=.0041+h*(.075+.032*cos(phi))+.008*smoothstep(.04,.28,h);
  float x=axisX/width;
  vec2 a=cloud(vec2(.27*x,.5*travel));
  vec2 b=cloud(vec2(.31*x+a.y*.108,travel*1.63));
  float sc=abs(x+.25*(a.x-.49)+.16*(b.y-.5));
  vec2 d=cloud(vec2(sin(phi)*.04+x*.066+j.x*.163,travel*.85)+a*.023);
  float structure=.074+.38*a.x+.53*b.y+.29*b.x+.49*d.y;
  float knots=exp(-abs(sin(11.93*travel+1.8*a.y))*6.);
  float jet=(exp(-sc*8.)*1.9+exp(-sc*1.51)*.51+exp(-abs(sc-.72)*8.1)*.18);
  jet*=sq(structure*.74)*(.79+knots*2.1);
  jet/=1.+h*5.75;
  float lining=exp(-sc*.64)/(1.+6.*h);
  float wake=.56*exp(-sc*.11)*exp(-h*1.34);
  vec3 shock=vec3(.35,.84,1.64)*(jet+.21*lining);
  shock+=vec3(.08,.37,.73)*wake*structure*.115;
  float sheath=1.05*(.46+.92*d.x+.31*a.x)+.5*cos(phi);
  float silk=exp(-abs(sc-sheath)*2.8)*pow(.74*d.x+.67*d.y,3.);
  shock+=vec3(.19,.45,.81)*(.31*silk+.067*exp(-abs(sc-sheath*.45)*3.6))*exp(-h*3.);
  shock+=vec3(.22,.55,.86)*sq(d.y)*sq(b.x)*exp(-sc*.71);
  shock+=vec3(.66,.71,.84)*exp(-sc*17.)*.47/(1.+6.*h);
  float ejecta=pow(sat(.63*d.x+.81*a.x-.17),3.);
  float spool=exp(-abs(sc-.49-.34*sin(41.*h-2.1*t)-.21*a.x)*21.);
  shock+=vec3(.31,.62,.91)*(spool*.74+sq(b.y)*.28)*ejecta*exp(-sc*.74)/(1.+h);
  // Log-polar flow around the source. Curved shock fronts shade one another.
  if(r<.78){
    vec2 v=j*vec2(1.,2.41);
    float rad=length(v);
    float az=atan(v.y,v.x)/TAU;
    float height=log(.41+rad*7.);
    vec2 c=cloud(vec2(az*3.-t*.014,height*2.3-t*.097));
    vec2 f=cloud(vec2(az*13.,height*3.26-t*.15)+c*.089);
    float lane=rad+.011*c.x+.004*f.y-.006*j.x;
    float belt=exp(-abs(lane-.149)*34.)+.49*exp(-abs(lane-.201)*72.);
    float fold=pow(.5+.5*sin(lane*334.-t*1.45+.73*c.x+.43*f.y),4.);
    float chaff=(.31+fold*.64+.26*c.y)*sq(.32+c.x+f.y*.5);
    float direction=1.17-.75*sat(.5+j.x*2.1);
    float lines=(belt+.34*exp(-rad*6.27))*chaff*direction;
    float back=1.-smoothstep(.02,.28,abs(j.y));
    vec3 equator=mix(vec3(.37,.45,.71),vec3(1.,.53,.24),sat(direction*1.23-.29));
    shock+=equator*lines*(.17+.29*back)*(1.-smoothstep(.4,.78,r));
  }
  float core=.0116+beat*.00088;
  float haze=.17*exp(-r*7.3)+.042*exp(-r*2.23);
  float halo=.46/(1.+sq(r/.043))+1.38/(1.+sq(r/.017));
  vec3 key=uAge<.5?vec3(1.,.73,.47):(uAge>1.5?vec3(.66,.54,1.):vec3(.44,.78,1.));
  shock+=key*(halo+haze)*(.87+.19*beat);
  shock+=vec3(1.69,1.82,2.)*pow(max(0.,1.-r/(core*3.6)),4.);
  shock+=vec3(7.5,8.,10.)*(1.-smoothstep(core*.87,core,r));
  float streak=abs(dot(rd-axis,uLook[1]));
  shock+=key*(exp(-streak*278.)*.31+exp(-streak*50.)*.046)*exp(-r*4.6);
  return shock*smoothstep(.24,.56,facing);
}

// Lens-shaped storms turn in differential winds. Stretch in longitude
// before twisting the layer, preserving the latitudinal band structure.
vec2 vortex(vec2 q,vec2 centre,vec2 size,float sweep){
  vec2 v=(q-centre)/size;
  float a=exp(-dot(v,v)*.71)*sweep;
  vec2 d=mat2(cos(a),sin(a),-sin(a),cos(a))*v;
  return centre+d*size;
}

// Intersect a finite cloud deck and a tilted ring plane. Planetary shadow
// actually interrupts the rings and falls on the visible crescent.
vec3 primary(vec3 rd,vec3 sun,vec3 sky){
  const vec3 O=vec3(-5790.,2910.,-9430.);
  const float R=3230.;
  vec3 axis=normalize(vec3(.348,.927,.302));
  vec3 co=(O-uEye)/R;
  float tc=dot(rd,co);
  float b2=dot(co,co)-tc*tc;
  float b=sqrt(max(0.,b2));
  float chord=sqrt(max(0.,1.-b2));
  float disc=tc-chord;
  bool hit=tc>0.&&b2<1.;
  vec3 col=sky;
  vec3 gradient=normalize(rd*tc-co);
  float limb=dot(gradient,sun);
  if(tc>0.&&b<1.76){
    vec3 air=vec3(.11,.39,.72);
    float haze=exp(-abs(b-1.)*12.)*.087+exp(-abs(b-1.)*66.)*.27;
    if(hit){
      vec3 N=normalize(rd*disc-co);
      float ny=dot(N,axis);
      vec3 east=normalize(cross(axis,vec3(.0,.0,1.)));
      float angle=atan(dot(N,east),dot(N,cross(east,axis)))/TAU;
      float h=asin(clamp(ny,-1.,1.));
      float t=uTime*.00073;
      vec2 q=vec2(angle*2.+t,h*.65);
      vec2 eye=vec2(.511,.121),size=vec2(.053,.044);
      float zone=length((q-eye)/size);
      q=vortex(q,eye,size,3.64);
      q=vortex(q,vec2(.371,-.106),vec2(.026,.021),-4.2);
      q=vortex(q,vec2(.39,.208),vec2(.041,.031),4.68);
      q.x+=.018*sin(33.*q.y)+.014*sin(107.*q.y+.71);
      vec2 cell=cloud(q*vec2(1.,3.21));
      vec2 bands=cloud(q*vec2(3.,7.)+.108*(cell-.5)+.016*t);
      vec2 swirl=cloud(q*vec2(5.,12.)+.121*(cell-.5)+.143*(bands-.5));
      float storm=.21+.28*cell.y+.37*bands.y+.43*swirl.x;
      float lat=q.y/.65+.029*(cell.y-.5)+.024*(swirl.x-.5)+.011*bands.y;
      float stripes=.5+.5*cos(lat*63.+1.1*cos(lat*26.)-.39*sin(lat*177.));
      float belt=.26*stripes+.25*bands.x+.34*swirl.y+.23*cell.x;
      vec3 tint=mix(vec3(.167,.128,.12),vec3(.88,.791,.65),sat(sq(belt)*1.69));
      tint=mix(tint,vec3(.82,.441,.169),.82*exp(-zone*1.93));
      tint=mix(tint,vec3(.93,.87,.71),.66*exp(-abs(zone-.87)*19.)*swirl.x);
      tint=mix(tint,vec3(.57,.68,.79),smoothstep(.46,.81,bands.x)*.35);
      tint=mix(tint,vec3(.52,.73,.93),smoothstep(.57,.96,abs(ny)));
      float mu=max(0.,dot(sun,N));
      float ndv=max(0.,dot(N,-rd));
      float ringHeight=-dot(axis,N)/dot(axis,sun);
      float projected=length(N+ringHeight*sun);
      float shadow=ringHeight>0.?smoothstep(1.14,1.19,projected)*(1.-smoothstep(1.96,2.08,projected)):0.;
      float light=pow(mu,.63)*(.47+.53*ndv)*(1.-.62*shadow);
      float terminator=exp(-abs(dot(sun,N))*9.);
      col=tint*light*storm*1.57;
      col+=vec3(.0037,.0072,.014)*(.29+.6*storm)*(1.+.4*ny);
      col+=vec3(.09,.047,.022)*terminator*storm;
      float oval=abs(abs(ny)+.017*bands.x+.01*swirl.x-.872);
      float curtains=(exp(-oval*379.)+.31*exp(-oval*72.))*pow(sat(.76*bands.y+.63*swirl.x),2.);
      col+=vec3(.014,.51,.76)*curtains*.27;
      col+=air*.081*(.2+mu)*pow(1.-ndv,3.);
      col+=vec3(.4,.62,1.3)*pow(1.-ndv,7.)*mu*.75;
    }
    col+=air*haze*(.08+.86*sat(limb+.17));
    col+=vec3(.67,.83,1.)*1.3*exp(-abs(b-1.)*286.)*sat(limb+.21);
  }
  float denominator=dot(axis,rd);
  float plane=dot(axis,co)/denominator;
  if(plane>0.&&(!hit||plane<disc)){
    vec3 H=rd*plane-co;
    float r=length(H);
    if(r>1.128&&r<2.51){
      float n=cloud(vec2(r*2.14,.714)).x;
      float g=cloud(vec2(r*6.31,.419)).y;
      float silk=sq(.42*n+.69*g+.23*cloud(vec2(r*.34,.684)).x);
      float sharp=1.-smoothstep(.003,.019,fwidth(r));
      float lines=.5+.5*cos(389.*r+1.27*sin(67.*r));
      float gaps=exp(-abs(r-1.472)*193.)+.81*exp(-abs(r-1.73)*228.);
      float spokes=texture2D(uNoise,vec2(1.16*r,atan(H.z,H.x)*3.1831+uTime*.006)).x;
      silk*=max(.071,1.+sharp*(.27*(lines-.5)+.23*(spokes-.5)-gaps*.58));
      float gap=1.-smoothstep(1.568,1.578,r)*(1.-smoothstep(1.648,1.66,r));
      gap*=1.-smoothstep(1.826,1.831,r)*(1.-smoothstep(1.84,1.845,r));
      float major=smoothstep(1.135,1.268,r)*(1.-smoothstep(1.953,1.98,r))*gap;
      float gap2=1.-smoothstep(2.036,2.05,r)*(1.-smoothstep(2.25,2.269,r));
      float outer=smoothstep(1.97,2.09,r)*(1.-smoothstep(2.27,2.5,r))*gap2;
      float edge=exp(-abs(r-1.994)*393.)+.35*exp(-abs(r-2.074)*129.);
      float op=sat((major+.21*outer)*silk+edge);
      float proj=max(0.,-dot(H,sun));
      float penumbra=smoothstep(.95,1.041,length(H+proj*sun));
      float cosBeta=abs(denominator);
      vec3 colour=mix(vec3(.68,.47,.347),vec3(.68,.666,.614),.57*g);
      vec3 ice=mix(vec3(.007,.012,.023),colour*(.29+.32*n+.12*spokes),penumbra);
      col=mix(col,ice,sat(op*(1.19-cosBeta*.38)));
    }
  }
  return col;
}
void main(){
  vec3 rd=normalize(uLook*vec3((vUV*2.-1.)*uFocal+uCenter,-1.));
  vec3 axis=normalize(uPulsar-uEye);
  float lod=max(0.,log2(length(dFdy(rd))*787.)-.61);
  vec3 sky=remnant(rd,lod)+neutron(rd,axis);
  vec3 col=primary(rd,axis,sky);
  gl_FragColor=vec4(max(vec3(0.),col),1.);
}
