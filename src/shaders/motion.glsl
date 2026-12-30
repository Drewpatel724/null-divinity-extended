precision highp float;
varying vec2 vUV;
uniform sampler2D source, previous;
uniform highp sampler2D depth;
uniform mat4 clipToHistory;
uniform vec2 clipRange, pixel, travel;
uniform float reuse, aperture;
float metres(float z){
 return clipRange.x*clipRange.y/max(.00003,clipRange.y+(clipRange.x-clipRange.y)*z);
}
// The velocity is the actual projection of this pixel's surface point
// into the last rendered view, including rotations, bank and changes of FOV.
vec4 mapPoint(float z){
 vec4 p=clipToHistory*vec4(vUV*2.-1.,z*2.-1.,1.);
 return vec4(p.xyz/max(.00001,p.w)*.5+.5,p.w);
}
vec3 clean(vec3 c){return clamp(c,vec3(0.),vec3(48.));}
float packDepth(float z){return .0625*log2(1.+metres(z));}
