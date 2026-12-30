uniform vec3 uEye;
uniform sampler2D uNoise;
uniform vec4 uManifest;
varying vec3 vLocal,vNormal,vWorld;
varying vec2 vUv,vPart;
varying float vOpen;
void main(){
  vec3 viewer=normalize(uEye-vWorld),n=normalize(vNormal);
  if(dot(viewer,n)<0.)n=-n;
  vec3 sun=normalize(vec3(.305,.109,-1.));
  vec3 c;
  float light=dot(n,sun);
  if(vPart.x<.5){
    vec2 bark=vec2(vUv.x*2.,vLocal.y*.111);
    vec3 grain=texture2D(uNoise,bark).rgb;
    vec3 detail=texture2D(uNoise,bark*vec2(2.5,.93)+grain.rg*.126).rgb;
    float striation=smoothstep(.491,.846,detail.g*.767+grain.r*.233);
    float polish=pow(max(0.,dot(reflect(-viewer,n),sun)),29.);
    float rim=pow(1.-max(0.,dot(viewer,n)),3.);
    c=mix(vec3(.082,.05,.028),vec3(.57,.431,.261),.46*grain.x+.16*grain.y+.211*striation);
    c*=.586+max(0.,light)*1.22;
    c+=vec3(.637,.433,.267)*(.441*rim+polish*.39+striation*.071);
  }else{
    float seed=fract(vPart.y*.61803399);
    float x=(vUv.x-.5)*2.,y=vUv.y;
    float span=sin(3.14159*y);
    float blade=span*(.964+.036*cos(y*71.+seed*6.283));
    if(y>vOpen||abs(x)>blade*vOpen)discard;
    vec2 veins=vec2(x,y*9.26-abs(x)*.69);
    float vein=1.-smoothstep(.013,.061,abs(x));
    vein+=.411*(1.-smoothstep(.018,.093,abs(fract(veins.y)-.5)));
    float slit=1.-smoothstep(.011,.069,blade-abs(x));
    float healthy=smoothstep(5.,19.,vLocal.y+2.11*seed);
    float canopy=texture2D(uNoise,vLocal.xz*.117+vLocal.y*.038).r;
    vec3 color=mix(vec3(.011,.074,.049),vec3(.28,.548,.073),.32*healthy+.58*seed);
    color=mix(color,vec3(.532,.717,.143),.108*vein+.133*slit);
    float backlight=max(-light,0.);
    c=color*(.473+.288*n.y+max(light,0.));
    c+=vec3(.315,.522,.062)*backlight*(.263+.798*healthy);
    c*=.41+canopy*.571+.278*healthy;
    c+=vec3(.037,.051,.011)*vein;
    float rescued=1.-step(uManifest.x,floor(vPart.y+.5));
    float bud=length(vec2(x,(y-.221)*2.3));
    c+=vec3(1.921,1.19,.346)*rescued*exp(-19.6*bud);
  }
  gl_FragColor=vec4(c,1.);
}
