// Preintegrate a distant turbulent emission field on the unit sphere.
// The runtime advects and lenses this radiance and adds nearer moving dust.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>
using namespace std;
using u32=unsigned;
constexpr float tau=6.28318530718;
struct V{
 float x,y,z;
 V operator*(float s)const{return {x*s,y*s,z*s};}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
};
inline float sat(float x){return clamp(x,0.f,1.f);}
inline float sq(float x){return x*x;}
inline float mix(float a,float b,float f){return a+f*(b-a);}
inline float curve(float x){return x*x*(3-2*x);}
inline float hashFloat(u32 h){
 h^=h>>16; h*=0x7feb352du; h^=h>>15; h*=0x846ca68bu; h^=h>>16;
 return (h>>8)*(1.f/8388608)-1;
}
inline float noise(V p){
 int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);
 float u=curve(p.x-x),v=curve(p.y-y),w=curve(p.z-z);
 constexpr u32 dx=0x73827f11,dy=0x9e3779b9,dz=0x7f4a7c15;
 u32 a=x*dx+y*dy+z*dz,b=a+dz;
 return mix(mix(mix(hashFloat(a),hashFloat(a+dx),u),mix(hashFloat(a+dy),hashFloat(a+dy+dx),u),v),
            mix(mix(hashFloat(b),hashFloat(b+dx),u),mix(hashFloat(b+dy),hashFloat(b+dy+dx),u),v),w);
}
inline V rot(V v){
 return {v.y*.8f+v.z*.6f,-.8f*v.x+.36f*v.y-.48f*v.z, -.6f*v.x-.48f*v.y+.64f*v.z};
}
float fbm(V p,int n,float r=.53){
 float f=0,a=1;
 for(int i=0;i<n;i++){f+=a*noise(p); a*=r;p=rot(p)*2.048f+V{3.5f,20.1f,19.8f};}
 return f;
}
V warp(V p,int n){
 return {fbm(p,n),fbm(p+V{116,3,24},n),fbm(p+V{23.6,3.6,2},n)};
}
V field(V d,float &stars){
 float y=d.y+d.z*.04f-.18f*d.x;
 V p={d.x*3.2f+5,y*6+.67f,d.z*3.f+33.f};
 p=p+warp(p*.54f,5)*.49f;
 p=p+warp(p*1.8f,6)*.16f;
 float dust=fbm(p*3.1f,9,.61f);
 float f1=fbm(p,8,.56f);
 float veil=fbm(p*.78f+V{89,34,17},10,.62f);
 float edge=fabs(f1+.25f*dust);
 float band=exp(-sq((y+.015f+.066f*f1+.04f*veil)*2.1f));
 float filament=exp(-edge*5.2f)*.65f+exp(-edge*19)*.35f;
 float neb=powf(sat(.50f+.26f*veil+.2f*dust+.17f*f1),2);
 float gas=(.25f+.75f*band)*neb*(.32f+.85f*filament);
 float silt=sat(.63f+f1*.52f+veil*.28f+dust*.1f);
 float milk=exp(-sq((y+.071f+.08f*f1)*6.7f))*silt;
 float blue=sat(.4f+fbm(d*2.7f+V{44,12,6},4)*.58f+.15f*d.x);
 V color=V{.016,.025,.049}+V{.035,.069,.122}*(band*(.65f+silt*.4f));
 V ink=V{.34,.23,.50}*(1-blue)+V{.087,.43,.64}*blue;
 color=color+ink*(gas*1.05f)+V{.25,.30,.39}*(milk*(.55f+gas));
 color=color+V{.46,.62,.78}*(gas*gas*.72f);
 color=color*(.52f+.46f*sat(f1+1.01f)+dust*.055f);
 stars=sat(milk+.27f+gas*.7f);
 return color;
}
int main(int argc,char** argv){
 int w=argc>1?atoi(argv[1]):4096,h=w/2;
 vector<V> im(w*h); vector<float> bright(w*h);
 #pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<h;j++){
  float l=(.5f-(j+.5f)/h)*tau*.5f;
  for(int i=0;i<w;i++){
   float a=((i+.5f)/w-.5f)*tau;
   V d{cosf(l)*sinf(a),sinf(l),-cosf(l)*cosf(a)};
   im[j*w+i]=field(d,bright[j*w+i]);
  }
 }
 mt19937 gen(7429);uniform_real_distribution<float> U;
 for(int i=0;i<390000;i++){
  float x=w*U(gen),y=h*(.5f+asinf(U(gen)*2-1)/tau*.5f);
  if(y<1||y>h-2) continue;
  float br=bright[int(y)*w+int(x)], k=U(gen);
  if(U(gen)>br*.88f) continue;
  V col=U(gen)>.7?V{1,.85,.64}:V{.78,.89,1};
  float power=powf(k,15),r=(.24f+.34f*power+.75f*powf(k,230))*w/4096;
  float e=.04f+.21f*k+.53f*power+1.1f*powf(k,180);
  int rr=ceilf(r*(k>.99f?9:3));
  for(int dy=-rr;dy<=rr;dy++)for(int dx=-rr;dx<=rr;dx++){
   int u=int(x)+dx,v=int(y)+dy;
   if(v<0||v>=h)continue;
   float d2=(sq(float(u)-x)+sq(float(v)-y))/(r*r);
   auto &c=im[v*w+(u+w)%w];
   c=c+col*(e*(exp(-d2*1.5f)+.089f*power*exp(-.065f*d2)));
  }
 }
 printf("P6\n%d %d\n255\n",w,h);
 for(auto& v:im)for(float x:{v.x,v.y,v.z}) putchar(int(sat(x+(U(gen)-.5f)*.005f)*255+.5f));
}
