precision highp float;
varying vec3 vEye,vNormal,vLight;
varying vec2 vUv,vId;
varying vec4 vRing;
uniform vec3 uTint;
uniform float uTime;
uniform sampler2D uNoise;
const float TAU=6.2831853;

void main(){
  vec3 normal=normalize(vNormal),view=normalize(vEye),lamp=normalize(vLight);
  float dusk=dot(normal,lamp);
  float edge=pow(1.-clamp(dot(normal,view),0.,1.),3.);
  float kind=floor(vId.y+.5);
  vec3 light;
  if(kind==0.){
    // Brushed gold hoops with a wire of illuminated enamel let into one.
    float along=vUv.x*TAU;
    float notch=smoothstep(.69,.86,cos(72.*along));
    float highlight=pow(max(0.,dot(reflect(-view,normal),normalize(vec3(-.35,.52,.82)))),28.);
    float strip=abs(cos(vUv.y*TAU));
    float glow=pow(.5+.5*cos(3.*along-uTime*1.3),9.);
    light=vec3(1.,.57,.176)*(.024+.087*edge+.147*max(0.,dusk)+1.61*highlight);
    light+=vec3(1.,.69,.34)*(.14*notch+.68*glow)*(.27+.73*strip);
    if(vId.x<.5)light+=uTint*(.39+strip*1.04+glow);
  }else if(kind==6.){
    float x=vUv.y;
    float lane=.56+.25*cos(x*13.)+.15*sin(x*34.);
    light=vec3(.93,.56,.27)*lane+vec3(.056,.112,.194)*abs(dusk);
    float up=dot(vRing.xyz,lamp);
    if(up<0.)light*=.054+.946*smoothstep(.91,1.08,dot(vRing.xyz,vRing.xyz)-up*up);
  }else{
    float longitude=vUv.x*TAU-uTime*.57;
    float lat=vUv.y;
    vec2 uv=vec2(cos(longitude),sin(longitude))*sin(lat*TAU*.5);
    vec2 fog=texture2D(uNoise,uv*.62+lat*.8).rg;
    vec2 detail=texture2D(uNoise,uv*1.87+fog*.095).rg;
    vec3 paint;
    if(kind==1.){
      light=mix(vec3(3.52,2.12,1.18),vec3(.84,1.63,3.5),step(1.5,vId.x))*(.81+.54*fog.x);
      light+=vec3(1.32,.81,.49)*detail.y;
    }else{
      if(kind==2.){
        float y=lat+.039*(fog.x-.5)+.023*(detail.x-.5);
        float stripe=.38+.218*sin(y*43.)+.111*sin(y*91.)+.064*cos(y*274.)+.24*detail.y;
        paint=mix(vec3(.429,.106,.037),vec3(1.26,.87,.59),stripe);
      }else{
        float coast=smoothstep(.51,.61,.72*fog.x+.28*detail.x);
        paint=kind==3.?mix(vec3(.01,.099,.29),vec3(.063,.38,.29),coast)
          :kind==4.?mix(vec3(.267,.178,.27),vec3(.55,.85,.91),coast)
          :mix(vec3(.29,.061,.019),vec3(.74,.27,.09),coast);
        paint=mix(paint,vec3(.99,.96,.88),smoothstep(.51,.72,fog.y*.65+.46*detail.x));
      }
      float day=smoothstep(-.14,.41,dusk);
      vec3 atmo=kind==2.?vec3(1.12,.49,.12):vec3(.12,.61,1.25);
      float arc=pow(max(0.,dot(reflect(-view,normal),lamp)),16.);
      light=paint*(vec3(.057,.097,.139)+vec3(.98,.86,.76)*day*(.38+.66*max(0.,dusk)));
      light+=vec3(.81,.92,1.12)*arc*.61+atmo*edge*(.381+day);
      if(kind==2.){
        // The rings cast a shadow across the same ball that occludes them.
        float t=cos(TAU*.5*lat)/vRing.w;
        float r=length(normal+lamp*t);
        if(t>0.)light*=1.-.66*smoothstep(1.13,1.23,r)*(1.-smoothstep(1.86,1.97,r));
      }
      if(kind==3.)light+=(1.-day)*vec3(2.05,.79,.16)*smoothstep(.61,.75,detail.r)*fog.g;
    }
  }
  gl_FragColor=vec4(light,1.);
}
