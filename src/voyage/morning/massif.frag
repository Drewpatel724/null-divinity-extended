precision highp float;
uniform sampler2D uNoise,uCaustic;
uniform float uMorning,uTime;
uniform vec3 uEast,uEye;
varying vec3 vP,vN;
varying float vH;
void main(){
 if(vP.y< -19.592)discard;
 vec3 n=normalize(vN);
 if(n.y<0.)n=-n;
 vec3 d=vP-uEye;
 float len=length(d);d/=max(.01,len);
 vec2 st=vP.xz*.0087;
 st+=vec2(.0018,.0074)*vP.y;
 vec3 folds=texture2D(uNoise,st*.185).rgb;
 vec3 kelp=texture2D(uNoise,st*1.27+.097*folds.xy).rgb;
 vec3 crags=texture2D(uNoise,st*vec2(6.64,9.71)).rgb;
 n=normalize(n+vec3(.26,.18,.32)*(crags-.5)+vec3(.149,.03,.178)*(kelp-.5));
 float side=1.-n.y;
 float day=uEast.y/max(.1,length(uEast.xz));
 float shadow=smoothstep(-.029,.037,day-max(.0,vH));
 float fog=1.-exp(-len*.00133*exp(-.00251*max(vP.y,0.)));
 float forward=pow(max(0.,dot(d,uEast)),6.);
 vec3 tint=mix(vec3(.078,.143,.181),vec3(.184,.201,.26),side);
 // Mineral bands follow the fold. Attenuate frequencies finer than
 // one pixel across grazing slopes rather than ringing at the horizon.
 float layer=.81*vP.y+.053*vP.z+12.*kelp.x+1.73*crags.y+31.*folds.r;
 float slip=sin(layer)*(1.-smoothstep(.7,3.,fwidth(layer)));
 float mineral=.43+.196*slip+.32*crags.r+.114*kelp.g;
 tint*=.74+.51*mineral+.38*folds.x;
 float forest=smoothstep(.42,.878,n.y)*smoothstep(.31,.68,folds.r+.21*kelp.r);
 vec3 growth=mix(vec3(.039,.113,.104),vec3(.231,.266,.087),kelp.g);
 tint=mix(tint,growth*(.59+crags.g),forest);
 float snow=smoothstep(165.,209.,vP.y+folds.x*60.+17.*crags.r)*smoothstep(.41,.821,n.y);
 tint=mix(tint,vec3(.713,.756,.814),snow);
 vec3 ambient=mix(vec3(.034,.043,.116),vec3(.18,.29,.473),uMorning);
 vec3 sun=mix(vec3(1.8,.513,.201),vec3(2.04,1.21,.539),uMorning);
 float slope=clamp(dot(n,uEast),0.,1.);
 vec3 c=tint*(ambient*(.45+.55*n.y)+sun*shadow*(.067+slope));
 float rim=exp(-abs(vP.y+19.6)*1.7);
 c+=vec3(.144,.261,.302)*rim*texture2D(uCaustic,vP.xz*.0037-uTime*.002).r;
 float dawn=smoothstep(-.14,.036,day);
 float veil=exp(-max(vP.y+19.61,0.)*.033)*(.71+.287*folds.g);
 vec3 mist=mix(vec3(.041,.038,.091),vec3(.173,.149,.227),dawn);
 mist+=vec3(.688,.164,.033)*forward*(.118+.376*dawn)*(.52+.54*veil);
 mist+=vec3(.176,.084,.072)*veil*dawn;
 c=mix(c,mist,fog*.84);
 gl_FragColor=vec4(c,1.);
}
