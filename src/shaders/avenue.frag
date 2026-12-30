vec3 motorway(vec2 p,Surface s,float aa,bool tram){
  float x=abs(p.x);
  float center=band(x,tram?.36:3.21,aa);
  float lines=band(x-(tram?1.72:5.05),.028,aa)+band(x-(tram?.54:3.345),.022,aa);
  float tactile=band(fract(p.y*3.7)-.5,.217,aa*4.);
  float boundary=tram?1.08:4.18;
  float dash=band(x-boundary,.019,aa)*smoothstep(.17,.25,fract(p.y*.63));
  float flanks=band(x-(tram?1.92:5.29),.094,aa);
  float tie=band(fract(p.y*2.47)-.5,.145,aa*2.);
  float track=band(abs(x-1.08)-.22,.016,aa);
  float lamps=band(x-(tram?1.93:5.42),.059,aa)*band(fract(p.y*.172)-.5,.069,aa*.28);
  vec3 color=s.base*.65+s.glass*.14;
  color=mix(color,s.base*1.15+.056*warm,center);
  color+=vec3(.56,.51,.36)*(lines+.7*dash)*(.89+.16*tactile);
  color+=warm*.44*flanks*(.17+.83*tactile);
  color+=vec3(1.31,1.82,2.56)*lamps;
  if(tram){
    color=mix(color,s.base*.41+s.glass*.29+vec3(.066,.079,.116)*tie,band(x-1.08,.365,aa));
    color+=vec3(.82,.94,1.12)*track;
    color+=warm*1.58*(band(x-2.63,.227,aa)+band(x,.277,aa));
    color+=warm*.16*(.38+.62*cos(p.y*3.21))*flanks;
  }else{
    color+=warm*.32*band(x-3.037,.045,aa);
    float hatch=band(fract(p.y*.112)-.5,.21,aa*.13);
    float grove=band(x-2.43,.131,aa);
    float tread=band(fract(p.y*6.7)-.5,.29,aa*6.);
    color=mix(color,s.base*(.27+.73*tread),grove);
    color+=vec3(.83,.634,.44)*band(x-2.79,.018,aa);
    color*=1.-.68*hatch*band(x,1.69,aa);
    float runway=band(fract(p.y*.112)-.5,.17,aa*.15);
    float vents=band(fract(p.x*3.67)-.5,.33,aa*4.);
    color+=s.glass*vents*runway*band(x,1.41,aa);
    float arc=length(vec2(p.x,mod(p.y,8.92857)-4.46429));
    color+=vec3(.45,.35,.18)*(band(arc-1.29,.039,aa)+.52*band(arc-1.18,.019,aa));
    float mark=band(x-4.18,.617,aa)*band(fract(p.y*.077)-.5,.037,aa*.11);
    color+=vec3(.37,.33,.201)*mark*step(.51,fract(p.y*5.46));
  }
  return color;
}
vec3 landing(vec2 p,Surface s,float aa){
  vec2 grid=vec2(7.31,11.75);
  vec2 a=mod(p+.5*grid,grid)-.5*grid;
  float x=abs(a.x),y=abs(a.y),road=min(x,y);
  float junction=band(max(x,y),1.83,aa);
  float street=band(road,1.13,aa);
  float dash=band(road,.023,aa)*(1.-junction)*step(.46,fract((p.x+p.y)*1.21));
  float zebra=band(max(x,y)-1.41,.169,aa)*band(road,1.02,aa)*step(.51,fract(road*6.4));
  vec3 color=mix(s.base,s.base*.18+s.glass*.145,street);
  color+=vec3(.372,.328,.22)*(dash+.68*zebra);
  color+=lineColor()*(.37*band(road-1.14,.037,aa)+1.67*band(road-1.3,.044,aa)*step(.91,fract((x+y)*.47)));
  float sidewalk=band(road-1.375,.192,aa);
  color+=vec3(.041,.062,.095)*sidewalk*step(.14,fract(road*8.64));
  float clock=.281*uTime*vAge.x+.211*vAge.y+.414*uTime*vAge.z;
  // Resolve the marker lights beyond the physical car's pixel footprint.
  for(int i=0;i<2;i++){
    bool east=i==1;
    float lane=east?a.y:a.x;
    float span=east?grid.x:grid.y;
    float axis=east?p.x:p.y;
    float at=mod(axis-sign(lane)*(clock+.5*float(i))*span+span*.5,span)-span*.5;
    float oil=band(abs(lane)-.54,.181,aa)*step(.31,road);
    float head=band(abs(lane)-.54,.133,aa);
    float flare=head*band(at*sign(lane)-.334,.055,aa);
    float tail=head*band(at*sign(lane)+.296,.055,aa);
    color+=.007*oil*street;
    color+=(vec3(.92,.963,1.19)*flare+safety*tail)*(vAge.x+vAge.z);
    color+=lineColor()*1.23*head*band(at*sign(lane)-.45,.14,aa)*.19;
  }
  float h=fract(clock+.25);
  float phase=step(.5,h);
  float signal=rect(vec2(x,y)-1.38,vec2(.06,.083),aa);
  color+=mix(safety,cold,phase)*signal*1.72;
  return color;
}
void main(){
  vec2 p=vChart.xy;
  float kind=vAddress.x;
  float aa=max(.001,.54*max(length(dFdx(p)),length(dFdy(p))));
  Surface s=housing(p);
  vec2 q=abs(vec2(p.x/vChart.z,2.*p.y/vChart.w-1.));
  if(kind>3.5&&kind<4.5&&max(max(q.x,q.y),.707107*(q.x+q.y))>.92384)discard;
  if(kind>4.5&&kind<5.5||kind>8.5){
    float a=mod(atan(q.x,q.y+.0001),.261799)-.1309;
    if(length(q)*cos(a)>.9913)discard;
  }
  vec3 color;
  if(kind<5.5){
    vec2 t=p-vec2(0.,vChart.w*.5);
    if(kind<3.5&&vChart.w>18.&&vChart.z>9.)color=landing(t,s,aa);
    else {
      vec2 q=abs(t);
      float bay=min(vChart.z-q.x,.5*vChart.w-q.y);
      float guides=band(bay-.22,.026,aa)+band(bay-.34,.013,aa);
      float grid=band(fract(q.x*4.83)-.5,.267,aa*5.);
      float lamps=band(q.y-.71,.043,aa)*band(q.x,.628,aa);
      color=s.base*(.78+.22*grid);
      color+=vec3(.66,.408,.156)*guides*.48;
      color+=lineColor()*(1.-grid*.64)*lamps*.91;
    }
    if(kind>3.5){
      float ring=length(q);
      float stripes=band(fract(atan(q.x,q.y+.0001)*17.)-.5,.26,aa*2.);
      color=mix(color,s.base*.78+.162*stripes*lineColor(),smoothstep(.757,.84,ring));
      color+=lineColor()*.61*band(ring-.835,.008,aa*.16);
    }
  }else if(kind<7.5){
    color=motorway(p+vec2(0.,vAddress.z),s,aa,kind>6.5);
  }else if(kind>8.5){
    // Concentric radiator banks on the underside of the signal collars.
    vec2 t=vec2(p.x/vChart.z,2.*p.y/vChart.w-1.);
    float r=length(t),a=atan(t.y,t.x+.0001)*.159155+.5;
    float stalk=band(fract(a*24.)-.5,.052,aa*.84);
    float fan=band(fract(a*144.)-.5,.127,aa*2.);
    float slot=band(fract(r*13.)-.5,.24,aa*1.4);
    float rim=band(r-.946,.019,aa*.109)+band(r-.823,.012,aa*.109);
    float chamber=band(r-.886,.043,aa*.109);
    float lamp=band(r-.875,.024,aa*.109)*band(fract(a*24.)-.5,.163,aa);
    float current=.84+.16*cos(37.699*a-uTime*1.17);
    vec3 bronze=vec3(.31,.092,.016)*(.42+slot*.46);
    color=s.base*.73+bronze;
    color+=vec3(1.65,.731,.116)*(rim+slot*.28)*(1.-.87*stalk);
    color+=vec3(1.83,.827,.113)*chamber*current*(1.-.73*fan)*(1.-stalk);
    color+=vec3(2.32,1.71,.873)*lamp;
    color+=vec3(.63,.29,.087)*band(r-.496,.037,aa*.109)*(.61+.39*fan);
  }else{
    // Conductors on the upper collars remain warm across all three ages.
    float h=p.y/vChart.w;
    float slat=band(fract(p.x*3.73)-.5,.065,aa*2.);
    float core=band(h-.5,.312,aa)-band(h-.5,.191,aa);
    float chase=exp(-4.41*fract(.1*p.x+vAddress.z/6.-uTime*.47));
    color=s.base+warm*(.13+.30*band(h-.5,.39,aa));
    color=mix(color,.24*s.base+lineColor()*.141*slat,band(h-.5,.226,aa));
    color+=vec3(.47,.52,.58)*band(abs(h-.5)-.178,.018,aa);
    color+=vec3(1.83,.689,.068)*(core*(1.-.68*slat)+band(h-.12,.031,aa));
    color+=vec3(1.17,.92,.35)*chase*band(h-.876,.042,aa);
    color=mix(s.base,color,smoothstep(0.,.055,vChart.z-abs(p.x)));
  }
  finish(color,s);
}
