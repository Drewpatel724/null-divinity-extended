varying vec3 vWorld,vNormal,vObject,vPaint;
varying vec2 vTex;
void main(){
  vec3 p=vWorld,n=normalize(vNormal),ray=uEye-p;
  float range=length(ray);
  vec3 v=ray/max(range,.001);
  float id=floor(vPaint.x+.5);
  float variation=vPaint.y,e=vPaint.z;
  float outside=occlusion(p);
  vec3 col;
  if((id>=5.&&id<=10.)||id==16.||id==17.){
    vec3 bulb=vec3(1.1,.44,.13);
    if(id==5.)bulb=tide;
    if(id==7.)bulb=vec3(1.,.92,.71);
    if(id==8.)bulb=vec3(1.8,.133,.029);
    if(id==9.)bulb=silk;
    if(id==10.)bulb=vec3(2.8,.09,.044);
    if(id==16.)bulb=mix(tide,lamp,glow);
    if(id==17.)e*=.009+awake*(.43+.28*sin(uTime*1.3+variation*12.));
    col=bulb*e*(.69+.47*variation);
  }else{
    vec3 plate=texture2D(uAtlas,vTex*.016).rgb;
    vec4 alloy=texture2D(uAlloy,vTex*.089);
    vec2 grime=gas(vTex*.0163+variation*.64);
    float close=fade(120.,491.,range);
    if(uCoarse<.5){
      vec3 tangent=normalize(cross(n,abs(n.y)>.77?vec3(1.,0.,0.):vec3(0.,1.,0.)));
      vec2 bump=(2.*alloy.rg-1.)*(.021+.28*close);
      n=normalize(n+tangent*bump.x+cross(n,tangent)*bump.y);
    }
    vec3 m=vec3(.31,.332,.362);
    if(id==0.)m=vec3(.029,.034,.048);
    if(id==2.)m=vec3(.791,.454,.165);
    if(id==3.)m=vec3(.107,.132,.143)*(.72+.24*cos(vTex.y*3.71));
    if(id==11.)m=vec3(.39,.35,.325);
    if(id==12.)m=vec3(.49,.181,.077);
    if(id==13.)m=vec3(.797,.713,.58);
    if(id==14.)m=vec3(.114,.105,.106);
    if(id==15.)m=vec3(.109,.127,.123);
    if(id==18.)m=vec3(.28,.267,.219);
    if(id==19.)m=vec3(.226,.098,.072);
    if(id==20.)m=vec3(.021,.045,.067);
    if(id==21.)m=vec3(.577,.755,.85);
    m=mix(m,vec3(.279,.128,.071),.79*smoothstep(.62,.96,grime.x));
    float cavity=(.41+.71*plate.r)*mix(1.,.21+alloy.b,close);
    m*=cavity*(.69+.37*variation)*(.67+.43*grime.y);
    vec3 r=reflect(-v,n);
    float grazing=1.-sat(dot(v,n));
    float fresnel=.071+.66*grazing*grazing*grazing;
    float rough=.16+.31*alloy.a+.13*plate.r;
    if(id==11.||id==20.)rough=.14;
    if(id==21.)rough=.23;
    vec3 radial=normalize(p);
    float above=smoothstep(-.13,.37,dot(radial,sun)+sqrt(max(0.,(length(p)-1700.)*.001)));
    float key=above*max(0.,dot(n,sun));
    vec3 high=lamp*pow(max(0.,dot(r,sun)),5./(rough*rough))*above*5.;
    vec3 cool=normalize(vec3(.18,.8,.57));
    high+=tide*pow(max(0.,dot(r,cool)),14.)*.29;
    vec3 from=normalize(iris-p);
    float pulse=radiance(p);
    float bounce=dot(n,cool)*.5+.5;
    vec3 solar=(vec3(.033,.057,.094)*(.15+bounce)+copper*key*1.97);
    vec3 blue=vec3(.028,.045,.087)*(.21+bounce);
    blue+=lamp*(pulse*.83+.065*awake)*(.48+.52*dot(n,from));
    blue+=vec3(.24,.35,.61)*tremor*(.56+.44*dot(n,normalize(vec3(-.67,.28,-1.))));
    blue+=tide*lampLight(p)*1.46+callLight(p)*1.2;
    float thermal=cone(length(p)-1628.,.024)*smoothstep(1120.,1520.,p.z);
    vec3 light=mix(blue,solar,outside)+copper*thermal*.68;
    col=m*light;
    col+=vec3(.061,.113,.187)*fresnel*(.58+.68*sq(dot(r,cool)));
    if(id==2.||id==11.||id==13.)col+=lamp*fresnel*sat(r.y)*.23;
    col+=mix(lamp*pow(max(dot(r,from),0.),15.)*pulse,high,outside)*fresnel;
    if(id==21.)col+=vec3(.034,.107,.193)*(.3+.7*fresnel);
  }
  gl_FragColor=vec4(haze(col,p),1.);
}
