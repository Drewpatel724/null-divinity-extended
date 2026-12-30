uniform sampler2D uNoise;
varying vec3 vNormal,vEye,vTint;
varying vec2 vUv;
varying float vPhase;
void main(){
 float f=clamp(dot(normalize(vNormal),normalize(vEye)),0.,1.);
 vec2 flow=vec2(vUv.x*3.+vPhase*.18-vUv.y,vUv.y-vPhase*.37);
 vec2 n=texture2D(uNoise,flow*vec2(1.,.55)).rg;
 float crack=texture2D(uNoise,flow*vec2(2.,.8)+.18*n.y).r;
 float jet=smoothstep(.32,.99,vUv.y);
 float ring=1.-smoothstep(.001,.022,abs(.63-vUv.y+.023*n.x));
 float lat=sin(vUv.x*62.831853+vPhase-12.*vUv.y+n.x*3.);
 float heat=n.y*.63+crack*.61+.046*lat;
 float mid=smoothstep(.54,.84,heat);
 float high=smoothstep(.748,.915,heat);
 float arc=pow(1.-smoothstep(.0,.12,abs(.53-heat)),1.85);
 vec3 body=vTint*mix(.015,.88,mid)*(.34+jet);
 body+=mix(vTint,vec3(1.),.19)*ring*(.84+1.66*high);
 body+=mix(vTint,vec3(1.),.27)*high*(.52+jet*2.6);
 body+=vTint*arc*.31;
 body+=pow(1.-f,3.24)*(.19+vTint*2.3);
 gl_FragColor=vec4(body,1.);
}
