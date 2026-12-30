varying vec3 w;
varying vec2 st;
varying float organ,pattern;
uniform float uBreath;
// The annulus is a colony of optical fibres around a common pupil.
// Breathing, iridescence and the aperture use the body's own clock.
vec3 ocellus(vec2 q,vec3 v,vec3 n,vec3 skin,float light){
  float r=length(q);
  float aa=clamp(fwidth(r),.0006,.3);
  if(r>1.96)return skin;
  float surface=sqrt(max(0.,1.-r*r));
  float theta=atan(q.y,q.x+1.e-7);
  // Eyelid folds and chevrons are continuous around the seam.
  vec2 folds=textureLod(uNoise,q*vec2(.128,.079),1.23).rg;
  float vein=sin(64.*r-3.8*folds.y+2.*sin(7.*theta));
  float rim=1.-smoothstep(1.013,1.91,r);
  skin*=1.+rim*(.137*vein-.063);
  skin+=vec3(.072,.318,.397)*rim*positive(vein,6.)*(.51+light*.61);
  float clock=uBreath*.61;
  float muscle=sin(clock)+.23*cos(3.17*clock);
  float pupil=.47+.068*muscle+.028*sin(theta*3.+clock*.37);
  vec2 a=q*(1.-.12*surface)+vec2(.041*sin(clock),-.042)*surface;
  float d=length(a),bearing=atan(a.y,a.x+1.e-7);
  // A second layer just below the clear dome comes into view at a grazing
  // angle. Use periodic angular coordinates. Suppress subpixel filaments.
  vec2 z=vec2(bearing/TAU,d);
  float visible=1.-smoothstep(.014,.075,aa);
  float wide=.5+.5*cos(17.*bearing+5.9*d+.72*folds.x);
  vec2 cell=textureLod(uNoise,z*vec2(3.,.065)+.018*folds,1.08).rg;
  float teeth=.5+.5*cos(79.*bearing+1.97*d+folds.x*5.1+cell.y);
  float fine=.5+.5*cos(176.*bearing+2.17*cell.x-6.32*d);
  float depth=1.-smoothstep(.0,.183,abs(d-.704));
  float strand=visible*(.37*teeth+.43*fine+.75*cell.y)+(1.-visible)*.83;
  vec3 stream=mix(vec3(.015,.098,.157),vec3(.014,.84,1.27),strand*strand*(.26+.72*depth));
  stream+=vec3(.625,.287,.113)*pow(wide,3.)*(.51+cell.g)*(.43+strand);
  float lines=exp(-abs(d-(pupil+.052))*(78./(1.+53.*aa)));
  vec3 abyss=vec3(.00025,.0018,.0061)+vec3(.0012,.017,.029)*smoothstep(.13,pupil,d);
  vec3 c=mix(abyss,stream,smoothstep(pupil-aa,pupil+aa,d));
  c+=vec3(.162,.69,1.1)*lines*(.61+.54*teeth);
  c*=.85+.21*light;
  c+=vec3(.11,.47,.59)*exp(-31.*abs(r-.925));
  c=mix(skin,c,1.-smoothstep(.873,1.079+aa,r));
  c+=vec3(1.31,.648,.17)*exp(-abs(r-1.06)*18.)*(.91+.17*wide);
  // Underwater reflections of the star and the suspended banks.
  vec2 glint=(q-vec2(-.31,-.17))*vec2(1.,1.7);
  float k=dot(glint,glint);
  c+=vec3(1.18,1.48,1.37)*(.89*exp(-173.*k)+.12*exp(-14.*k));
  c+=vec3(.265,.786,.87)*.57*exp(-294.*dot(q-vec2(-.212,-.25),q-vec2(-.212,-.25)));
  float fres=positive(1.-abs(dot(n,v))*surface,4.);
  c+=vec3(.062,.19,.258)*(.2+fres)*rim*positive(-q.y,2.);
  return c;
}
void main(){
  vec3 n=normalize(cross(dFdx(w),dFdy(w)));
  vec3 v=normalize(uEye-w);
  if(dot(n,v)<0.)n=-n;
  float age=uBreath;
  float d=length(w-uEye);
  float s=st.x,t=st.y;
  float pulse=.5+.5*sin(s*19.-age*2.3+abs(pattern)*.282);
  float back=positive(1.-sat(dot(n,v)),2.9);
  float key=abs(dot(n,SUN));
  float shine=positive(dot(reflect(-v,n),SUN),64.);
  vec2 fine=cloud(st*vec2(11.,4.));
  vec2 folded=cloud(st*vec2(5.1,2.6)+.11*fine);
  float grain=.51*folded.r+.31*fine.g+.24*fine.r;
  float glisten=lightMap(plane(w));
  // Pigment on both faces of the thin mantle scatters the transmitted
  // beam. Keep the mean intensity of the existing enamel and bound glints.
  #ifdef OCEAN_SWELL
  float facing=abs(dot(n,TRANSMITTED));
  vec3 membrane=vec3(.028,.081,.080)*(.26+.74*facing)*clamp(glisten-.75,-.57,2.83);
  #else
  vec3 membrane=vec3(0.);
  #endif
  vec3 gold=vec3(1.42,.583,.18);
  vec3 ice=vec3(.21,.96,1.12);
  vec3 green=vec3(.031,.415,.389);
  vec3 plum=vec3(.156,.034,.127);
  float opacity=1.;
  vec3 c=vec3(0.);
  if(organ<.5){
    float seam=.5+.5*cos(23.*t*TAU+s*6.);
    float rib=positive(seam,12.);
    float scale=.5+.5*cos(59.*s+2.3*sin(t*TAU*7.)+.9*grain);
    float pores=positive(scale*seam,5.);
    float lining=smoothstep(.17,.83,grain);
    vec3 enamel=mix(plum,vec3(.023,.253,.292),lining);
    c=enamel*(.41+.72*key+.24*glisten)*(.48+.52*scale);
    c=max(vec3(0.),c+membrane);
    c+=ice*(.63*back+.18*pores+.22*shine);
    c+=gold*(.23*pores+.31*rib*(.29+pulse));
    vec2 q=vec2((.104-s)*1.31,(.207-abs(t-.25))*.96)/.029;
    float eye=length(q);
    if(eye<2.||d<341.){
      vec2 scales=st*vec2(175.,91.)+.36*(fine-.5)+.74*(folded-.5);
      scales.x+=.49*floor(scales.y)+.26*sin(scales.y*.39);
      vec2 petal=fract(scales)-.5;
      float nacre=length(petal*vec2(1.32-.83*petal.y,.92));
      float scute=exp(-31.*abs(nacre-.42))*(1.-smoothstep(96.,293.,d));
      float rake=positive(.61-petal.x,3.)*(.34+grain+.4*pulse);
      float colour=sat(.37+.72*folded.y-.31*fine.x);
      c+=mix(vec3(.146,.073,.037),vec3(.055,.147,.17),colour)*scute*(.131+rake)*smoothstep(1.064,1.79,eye);
    }
    vec3 distanceEye=mix(c,vec3(.002,.017,.024),1.-smoothstep(.68,1.15,eye));
    distanceEye+=gold*exp(-9.*abs(eye-1.06))*.97;
    distanceEye+=ice*exp(-7.*abs(eye-.71))*.73;
    if(uCoarse<.5&&d<503.)c=mix(ocellus(q,v,n,c,glisten),distanceEye,smoothstep(356.,503.,d));
    else c=distanceEye;
  }else if(organ<2.5){
    float cells=64.*s+t*3.14+.37*folded.r;
    float rib=1.-smoothstep(.0,.176+fwidth(cells)*.43,abs(fract(cells)-.5));
    float threads=.51+.49*cos(317.*s+t*4.23);
    float margin=smoothstep(.864,1.,t);
    float mark=positive(sin(39.*s+t*3.),8.)*smoothstep(.62,.91,t);
    c=mix(vec3(.092,.049,.157),green,grain)*(.41+.61*key+.14*glisten);
    c=max(vec3(0.),c+.67*membrane);
    c+=ice*(.087*threads+.33*back+.29*rib*pulse+.11*shine);
    c+=gold*(.44*mark+.31*margin+.13*rib);
    opacity=.42+.25*grain+.17*rib+.162*margin;
  }else if(organ<3.5){
    float nodes=positive(sin(s*97.-pattern*.14),12.);
    c=mix(ice,gold,.52+.43*cos(pattern*.46))*(.19+.47*pulse+.83*nodes);
    opacity=(.63+.33*pulse)*(1.-smoothstep(.81,1.,s))*smoothstep(7.,63.,d);
  }else{
    float edge=positive(1.-t,3.2);
    c=mix(vec3(.026,.064,.101),gold,.087+edge*.51);
    c+=ice*(.126*pulse+.27*back+.14*shine);
  }
  gl_FragColor=vec4(atmosphere(c,w),opacity);
}
