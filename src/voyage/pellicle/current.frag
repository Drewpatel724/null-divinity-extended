varying vec3 vWorld,vNormal;
varying vec2 vUv;
uniform float farSide;

float shellLine(float x,float width){
  return fade(width,width+max(.001,fwidth(x)),abs(fract(x+.5)-.5));
}

// The memory behind the Iris has its own sky. A shoulder of mixed dust
// and ionised helium wraps the small shadow of the original star.
vec3 remembered(vec2 uv,vec3 ray){
  float t=uTime;
  vec2 clouds=gas(uv*.32+vec2(.71,.003*t));
  vec2 gaslane=gas(uv*.64+clouds*.24);
  vec2 dust=gas(uv*2.3+gaslane*.36);
  vec2 fine=gas(uv*7.89+dust*.24);
  float r=length(uv);
  vec3 warp=normalize(ray+vec3(uv*(.61+.066/(.004+r*r)+.09*gaslane.y),.0));
  vec2 disk=uv;
  disk.y+=.363*disk.x+(gaslane.y-.5)*.11+.217*cone(r-.24,3.4);
  float veil=cone(disk.y,9.);
  float limb=cone(r-.234,16.);
  vec3 c=stars(warp)*1.74;
  float bright=.18+sq(gaslane.x)+.37*dust.x;
  c+=mix(vec3(.03,.067,.246),vec3(.391,.217,.677),clouds.y)*veil*bright;
  c+=vec3(.713,.421,.19)*limb*bright*(.17+.47*dust.x+.29*fine.y);
  c+=mix(vec3(.081,.129,.469),vec3(.391,.213,.373),gaslane.x)*cone(r-.239,5.)*bright;
  c+=vec3(.073,.139,.44)*.021/(.009+r*r);
  c+=vec3(.31,.24,.439)*cone(r-.867+.094*dust.y,36.)*(.21+.46*gaslane.y);
  c+=lamp*cone(r-.981,67.)*.64;
  c+=vec3(.21,.54,.741)*cone(disk.y,64.)*sq(.19+.88*fine.x);
  c+=lamp*cone(r-.124,131.)*(.57+.63*dust.y);
  c*=.026+.974*smoothstep(.103,.123,r);
  vec2 star=uv-vec2(.256,.129);
  float scale=.005+length(star);
  c+=lamp*.011/scale;
  c+=lamp*exp2(-abs(star.x)*8.-abs(star.y+star.x*.13)*289.)*.27;
  return c*(.84+.49*smoothstep(.89,1.,progress));
}
void main(){
  vec3 p=vWorld;
  vec3 dir=p-uEye;
  float d=length(dir);
  vec3 ray=dir/max(.01,d);
  vec3 n=normalize(vNormal);
  float a=vUv.x,z=vUv.y;
  vec3 c;
  if(farSide>.5){
    c=remembered((p.xy-vec2(.0,-83.))/158.,ray);
  }else{
    // The depth of the reflected sky is independent of the caustic film
    // that forms the wall. The pressure ribs refract it as the pilot turns.
    float t=uTime;
    float lane=a+.112*z+.039*sin(z*9.3+t*.21);
    vec2 cells=gas(vec2(lane*4.,z*2.9-t*.013));
    vec2 noise=gas(vec2(lane*13.,z*5.7)+cells*.29);
    vec2 foam=gas(vec2(lane*42.,z*17.3-t*.091)+noise*.27);
    vec2 ripple=gas(vec2(lane*21.,z*23.-t*.013)+cells*.19+foam*.08);
    float f=lane*18.+.53*cells.x+.143*noise.y+.083*sin(z*57.);
    float groove=cos(f*tau);
    vec3 R=reflect(ray,n);
    vec3 warp=normalize(R+vec3(cells-.5,noise.x-.5)*.139);
    vec3 st=stars(warp);
    float middle=sin(z*3.141593);
    vec3 cold=mix(vec3(.031,.145,.173),vec3(.046,.051,.172),smoothstep(.12,.73,z));
    cold=mix(cold,vec3(.207,.071,.246),smoothstep(.71,1.,z));
    float wet=sq(.34+.73*noise.y)*(.31+.68*ripple.x);
    float rim=sq(1.-abs(dot(n,ray)));
    float arc=shellLine(z*9.-.098*cos(a*tau*8.+z*11.)+.32*cells.x+.09*foam.y,.019);
    float gate=cone(z-.254,87.)+cone(z-.755,87.);
    float bevel=shellLine(f,.035);
    float caustic=pow(sat(.27+cells.x*.71+noise.y*.18+foam.y*.18),7.);
    float flow=fract(z*3.4-t*.43+lane*.067);
    float streak=shellLine(lane*84.+cells.x*1.39+noise.y*.281,.019);
    float nacre=cone(.5-foam.x*.51-cells.y*.41,39.);
    c=cold*(.33+.44*middle+.19*groove+.38*rim)*wet;
    c+=st*(.76+.48*rim);
    c+=mix(copper,tide,sat(.87+groove*.16))*caustic*(.13+.23*bevel);
    c+=mix(tide,silk,sat(z))*arc*(.083+.13*wet)*sq(foam.x);
    c+=mix(lamp,tide,z)*bevel*(.028+.14*rim)*(.11+wet);
    c+=mix(tide,lamp,noise.y)*streak*cone(flow-.57,6.)*(.12+.38*ripple.x);
    c+=mix(tide,silk,z)*nacre*sq(wet)*.19;
    c+=lamp*gate*(.33+wet*.63);
    c+=lamp*cone(z-.052,69.)*.63;
    c+=vec3(.243,.251,.491)*smoothstep(.63,.99,z)*(.11+.29*wet);
    c=mix(c,vec3(.113,.149,.267),.28*(1.-exp2(-d*.0017)));
    c*=.17+.83*gaze;
  }
  gl_FragColor=vec4(c,1.);
}
