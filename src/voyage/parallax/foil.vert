attribute vec4 placement;
void main(){
  float signX=placement.x>.5?1.:-1.;
  float phase=placement.w*852.13;
  float t=uTime*(.16+.24*placement.y);
  float a=t+phase;
  float b=t*.31+placement.x*134.19;
  vec3 anchor=vec3(signX*(145.+abs(placement.x-.5)*462.),
    (placement.y-.5)*651.,placement.z*1520.-984.);
  anchor+=vec3(12.*cos(a),8.*sin(a+phase),10.*cos(b));
  anchor+=vec3(signX*67.,placement.y*46.-23.,-135.)*uOpen;
  vec3 x=vec3(cos(a),sin(a),0.);
  vec3 y=vec3(-sin(a)*cos(b),cos(a)*cos(b),sin(b));
  mat3 frame=mat3(x,y,cross(x,y));
  float d=length(anchor-uEye);
  float scale=(.49+6.49*pow(placement.w,2.1))*smoothstep(19.,65.,d);
  vec3 axes=vec3(.13+.24*placement.y,1.,.107);
  vec3 w=anchor+frame*(position*axes)*scale;
  vec3 n=frame*normalize(normal/axes);
  vec3 ray=normalize(w-uEye);
  vec3 sun=normalize(uSyzygy-uEye);
  vec3 r=reflect(ray,n);
  float sunlit=visibility(anchor);
  float rim=pow(1.-abs(dot(n,ray)),3.);
  float sky=pow(max(0.,dot(r,sun)),41.);
  float flare=pow(max(0.,dot(r,vec3(-.43535,.79273,-.42612))),128.);
  float key=.073+.51*max(0.,dot(n,sun))+.16*max(n.y,0.);
  vec3 color=mix(vec3(.17,.36,.51),vec3(.74,.47,.22),step(.51,placement.z));
  vColor=color*key*(.54+.46*sunlit)+vec3(1.21,.84,.43)*(sky*3.+rim*.13);
  vColor+=vec3(.79,.97,1.16)*(.024+3.6*flare*sunlit);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}
