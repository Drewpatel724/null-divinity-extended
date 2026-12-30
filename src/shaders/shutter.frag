void main(){
 vec4 centre=texture2D(source,vUV);
 if(aperture<=0.){gl_FragColor=vec4(centre.rgb,1.);return;}
 float z=texture2D(depth,vUV).r;
 vec4 past=mapPoint(z);
 vec2 path=(past.xy-vUV-travel)*aperture;
 float distance=length(path/pixel);
 if(distance<.61||past.w<.001){gl_FragColor=vec4(centre.rgb,1.);return;}
 path*=min(1.,12./distance);
 float sum=1.;
 vec3 c=centre.rgb;
 // A compact symmetric shutter. Do not drag objects across silhouettes.
 for(int i=0;i<6;i++){
   float f=(float(i/2)+.91)/6.*(i%2==0?-1.:1.);
   vec4 tap=texture2D(source,vUV+f*path);
   float factor=(1.-smoothstep(.002,.024,abs(tap.a-centre.a)))*(1.-.55*abs(f));
   sum+=factor;
   c+=factor*tap.rgb;
 }
 gl_FragColor=vec4(c/sum,1.);
}
