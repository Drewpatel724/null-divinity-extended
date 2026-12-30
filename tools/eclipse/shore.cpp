// The Far Shore. One quarter turn of pressure hulls, induction foundries
// and service craft, viewed from inside their orbit. See shore.md.
// CPU: g++ -std=c++17 -O3 -fopenmp shore.cpp -o shore
// GPU: nvcc -std=c++17 -O3 -arch=native -DGPU -x cu shore.cpp -o shore
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cstdint>
#include <stdexcept>
#include <string>
#include <vector>
#ifdef GPU
#include <cuda_runtime.h>
#define HD __host__ __device__
#define CHECK(call) do{auto rc=call;if(rc!=cudaSuccess)throw std::runtime_error(cudaGetErrorString(rc));}while(0)
#else
#define HD
#include <omp.h>
#endif

namespace Shore {
constexpr float PI=3.14159265359f,turn=2*PI,R=8192.f/(PI*.5f);
struct V {
    float x,y,z;
    HD V():x(0),y(0),z(0){}
    HD explicit V(float a):x(a),y(a),z(a){}
    HD V(float a,float b,float c):x(a),y(b),z(c){}
    HD V operator-()const{return {-x,-y,-z};}
    HD V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
    HD V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    HD V operator*(float b)const{return {x*b,y*b,z*b};}
    HD V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
    HD V& operator+=(V b){return *this=*this+b;}
    HD float at(int i)const{return i==0?x:i==1?y:z;}
};
HD inline V operator*(float a,V b){return b*a;}
HD inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
HD inline V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
HD inline float len(V a){return sqrtf(dot(a,a));}
HD inline V norm(V a){return a*(1.f/sqrtf(fmaxf(1e-20f,dot(a,a))));}
HD inline V lerp(V a,V b,float t){return a+(b-a)*t;}
HD inline V lo(V a,V b){return {fminf(a.x,b.x),fminf(a.y,b.y),fminf(a.z,b.z)};}
HD inline V hi(V a,V b){return {fmaxf(a.x,b.x),fmaxf(a.y,b.y),fmaxf(a.z,b.z)};}
HD inline float min3(V a){return fminf(a.x,fminf(a.y,a.z));}
HD inline float max3(V a){return fmaxf(a.x,fmaxf(a.y,a.z));}
HD inline float sat(float f){return fminf(1.f,fmaxf(0.f,f));}
HD inline float frac(float f){return f-floorf(f);}
HD inline float sq(float f){return f*f;}
HD inline unsigned scramble(unsigned x){
    x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return x;
}
HD inline float rand01(unsigned k){return (scramble(k)>>8)*5.960464477539063e-8f;}
struct Random {
    unsigned key;
    HD float u(){key+=0x9e3779b9U;return rand01(key);}
    float span(float a,float b){return a+(b-a)*u();}
};
const V X(1,0,0),Y(0,1,0),Z(0,0,1);
struct Frame {
    V o,x=X,y=Y,z=Z;
    V p(float a=0,float b=0,float c=0)const{return o+x*a+y*b+z*c;}
    Frame shift(float a=0,float b=0,float c=0)const{return {p(a,b,c),x,y,z};}
    Frame roll(float a)const{return {o,x*cosf(a)+y*sinf(a),y*cosf(a)-x*sinf(a),z};}
    Frame pitch(float a)const{return {o,x,y*cosf(a)+z*sinf(a),z*cosf(a)-y*sinf(a)};}
    Frame yaw(float a)const{return {o,x*cosf(a)+z*sinf(a),y,z*cosf(a)-x*sinf(a)};}
    Frame flip()const{return {o,-x,y,z};}
    Frame down()const{return {o,-y,x,z};}
};
Frame site(float x,float y=0,float z=0){return {V(x-4096,y,z)};}
Frame along(V a,V b,V facing=Z){
    V u=norm(b-a),v=norm(cross(facing,u));
    if(dot(v,v)<.5f)v=norm(cross(Y,u));
    return {(a+b)*.5f,u,v,cross(u,v)};
}
V bend(V a){
    float r=R-a.z,phi=a.x/R;
    return {r*sinf(phi),a.y,R-r*cosf(phi)};
}

enum Material {Ink,Metal,Shell,Bronze,Gold,Glass,Bays,Seal,Ribbon,Work,Hearth,Beacon,Jet};
struct Triangle {
    V a,e,f;
    unsigned tag;
};
std::vector<Triangle> faces;
unsigned serial=0;
unsigned finish(Material m){return (scramble(++serial)&0xffffff00U)|unsigned(m);}
void tri(V a,V b,V c,unsigned code){
    V e=b-a,f=c-a;
    if(dot(cross(e,f),cross(e,f))>1e-12f)faces.push_back({a,e,f,code});
}
void quad(V a,V b,V c,V d,unsigned code){tri(a,b,c,code);tri(a,c,d,code);}
// All lengths in the drawing are arc units. One unit covers a pixel in
// azimuth at 8192 wide. Wrap vertices on a cylinder before BVH assembly.
void box(Frame b,float w,float h,float d,Material mat){
    unsigned tag=finish(mat);
    int sections=std::max(1,int(ceilf(fabsf(w*b.x.x)/64)));
    V p[2][4];
    for(int i=0;i<=sections;i++){
        V *curr=p[i&1],*prev=p[(i+1)&1];
        for(int j=0;j<4;j++)curr[j]=bend(b.p((float(i)/sections-.5f)*w,(j&1?.5f:-.5f)*h,(j&2?.5f:-.5f)*d));
        if(i)for(int j=0;j<4;j++){
            int k=j^(j==0||j==3?1:2);
            quad(prev[j],prev[k],curr[k],curr[j],tag);
        }
        if(i==0||i==sections)quad(curr[0],curr[1],curr[3],curr[2],tag);
    }
}
void beam(V a,V b,float r,Material m,float depth=0){
    box(along(a,b),len(b-a),r,depth?depth:r,m);
}
// Faceted taper aligned along local X.
void shaft(Frame b,float w,float a,float c,Material mat,int sides=12,float squeeze=1){
    unsigned tag=finish(mat);
    V l=bend(b.p(-.5f*w)),r=bend(b.p(.5f*w)),u,v;
    for(int i=0;i<=sides;i++){
        float t=(i+.5f)*turn/sides;
        V m=b.y*cosf(t)+b.z*(squeeze*sinf(t));
        V g=bend(b.p(-.5f*w)+m*a),h=bend(b.p(.5f*w)+m*c);
        if(i){quad(u,v,h,g,tag);tri(l,g,u,tag);tri(r,h,v,tag);}
        u=g;v=h;
    }
}
// Pressure hull. A mitred eight-sided section with a bevel on the two
// longitudinal shoulders. Independent fore/aft heights and shear.
void hull(Frame b,float w,float h0,float h1,float shear,float d,Material mat,float rim=.145f){
    unsigned tag=finish(mat);
    V rings[2][8];
    int sections=std::max(1,int(ceilf(fabsf(w*b.x.x)/64)));
    for(int i=0;i<=sections;i++){
        float t=float(i)/sections,h=h0+(h1-h0)*t;
        float e=fminf(h,d)*rim;
        V u=b.p((t-.5f)*w,(t-.5f)*shear);
        float ys[8]={h*.5f-e,h*.5f,h*.5f,h*.5f-e,-h*.5f+e,-h*.5f,-h*.5f,-h*.5f+e};
        float zs[8]={d*.5f,d*.5f-e,-d*.5f+e,-d*.5f,-d*.5f,-d*.5f+e,d*.5f-e,d*.5f};
        V *curr=rings[i&1],*prev=rings[(i+1)&1];
        for(int j=0;j<8;j++)curr[j]=bend(u+b.y*ys[j]+b.z*zs[j]);
        if(i)for(int j=0;j<8;j++){
            int k=(j+1)&7;
            quad(prev[j],curr[j],curr[k],prev[k],tag);
        }
        if(i==0||i==sections)for(int j=1;j<7;j++)tri(curr[0],curr[j],curr[j+1],tag);
    }
}
V radial(Frame b,float a,float r,float z=0){return b.p(r*cosf(a),r*sinf(a),z);}
void arc(Frame b,float r,float h,float d,float a,float c,Material m,int count=0){
    unsigned tag=finish(m);
    if(count<=0)count=std::max(1,int(ceilf(fabsf(c-a)*sqrtf(r*1.35f))));
    V old[4];
    for(int i=0;i<=count;i++){
        V cur[4];
        float phi=a+(c-a)*float(i)/count;
        for(int j=0;j<4;j++)cur[j]=bend(radial(b,phi,r+(j&1?.5f:-.5f)*h,(j&2?.5f:-.5f)*d));
        if(i)for(int j=0;j<4;j++){
            int k=j^(j==0||j==3?1:2);
            quad(old[j],old[k],cur[k],cur[j],tag);
        }
        if(i==0||i==count)quad(cur[0],cur[1],cur[3],cur[2],tag);
        std::copy(cur,cur+4,old);
    }
}
void ring(Frame b,float r,float w,float d,Material m){arc(b,r,w,d,0,turn,m);}
void cable(V a,V c,float sag,float z,float width,Material mat){
    V last=a;
    for(int i=1;i<=24;i++){
        float t=i/24.f;
        V p=lerp(a,c,t)+V(0,sag,z)*(4*t*(1-t));
        beam(last,p,width,mat);
        last=p;
    }
}

// Architectural vocabulary. Windows are individual cells in the Bays
// coating, set back behind these pressure ribs and ceramic shields.
Random dice{892915U};
void spine(V a,V c,float height,float width,int spans){
    auto b=along(a,c);
    float w=len(c-a),dx=w/spans,h=height*.5f,d=width*.5f;
    for(float y:{-h,h})for(float z:{-d,d}){
        V last=b.p(-w*.5f,y,z);
        for(int i=0;i<spans;i++){
            V curr=b.p(-w*.5f+(i+1)*dx,y,z);
            beam(last,curr,.078f*height,z<0?Metal:Bronze);
            last=curr;
        }
    }
    for(int i=0;i<spans;i++){
        float x=-w*.5f+dx*(i+.5f),sgn=(i%2?1.f:-1.f);
        Frame f=b.shift(x);
        for(float z:{-d,d}){
            beam(f.p(-dx*.5f,sgn*h,z),f.p(dx*.5f,-sgn*h,z),.049f*height,Metal);
            box(f.shift(-dx*.5f,0,z),.058f*height,height,.067f*height,Ink);
        }
        for(float y:{-h,h}){
            beam(f.p(-dx*.5f,y,sgn*d),f.p(dx*.5f,y,-sgn*d),.047f*height,Metal);
            box(f.shift(-dx*.5f,y),.074f*height,.077f*height,width,Metal);
        }
        box(f.shift(0,-h+.052f*height,d),dx*.982f,.023f*height,.059f*height,i%6?Work:Hearth);
        if(i%4==0){
            box(f.shift(-dx*.5f),dx*.165f,height*1.13f,width*1.14f,Ink);
            box(f.shift(-dx*.5f),dx*.045f,height*1.18f,width*1.18f,Gold);
            box(f.shift(-dx*.5f,-h,d),dx*.12f,.09f*height,.28f*height,Beacon);
        }
    }
}
// Wedge with inset glazing and a stepped lip. Additional decks sit
// above it. The mass is carried by the lower spar and exposed ribs.
void block(Frame b,float w,float h,float d,float taper,Material skin,bool decks=false){
    float h0=h*taper,y0=(h-h0)*.25f;
    hull(b,w,h0,h,y0*2,d,Ink);
    Frame lip=b.shift(0,0,.5f*d);
    V low=b.p(-.5f*w,-.5f*h0-y0),high=b.p(.5f*w,-.5f*h+y0);
    V rise=b.p(-.5f*w,.5f*h0-y0),back=b.p(.5f*w,.5f*h+y0);
    Frame cap=along(rise,back,b.z);
    if(dot(cap.y,b.y)<0)cap.y=-cap.y;
    Frame heel=along(low,high,b.z);
    if(dot(heel.y,b.y)>0)heel.y=-heel.y;
    hull(cap.shift(0,h*.018f),w*1.03f,h*.085f,h*.167f,.031f*h,d*1.14f,skin);
    hull(along(low,high,b.z),w*1.021f,h*.052f,h*.083f,0,d*1.08f,Metal);
    int n=std::max(3,int(w/dice.span(20,38)));
    for(int i=0;i<n;i++){
        float t=(i+.5f)/n,loH=h0+t*(h-h0),dy=y0*(2*t-1);
        Frame panel=lip.shift(w*(t-.5f),dy);
        float width=w/n;
        box(panel.shift(0,-loH*.053f,.017f*d),width*.976f,loH*.58f,.048f*d,Bays);
        if(i%5!=3){
            float size=dice.span(.17f,.52f)*loH;
            hull(panel.shift(0,loH*.28f-size*.5f,.065f*d),width*.93f,size*.91f,size,-.05f*size,d*.065f,
                 i%7==5?Bronze:i%3==2?Metal:skin);
        }
        if(i%6==0||i==n-1){
            box(panel.shift(width*.47f,0,.035f*d),width*.12f,loH*.88f,d*.145f,Bronze);
            box(panel.shift(width*.47f,0,.113f*d),width*.063f,loH*.75f,d*.042f,Metal);
        }else box(panel.shift(width*.47f),width*.058f,loH*.85f,d*.12f,Ink);
        if(i%3==0)box(panel.shift(0,-loH*.307f,.053f*d),width*.82f,.9f,.52f,Work);
        // Recesses in exposed deck plating double as radiator slots.
        for(int side=0;side<2;side++){
            float x=w*(t-.5f),r=side?.054f:.101f;
            Frame bay=(side?heel:cap).shift(x,r*h);
            if(decks&&!side)continue;
            float depth=d*(.531f+.234f*rand01(unsigned(i)));
            box(bay.shift(0,0,-.033f*d),.88f*width,.053f*h,depth,i%4?Ink:Bronze);
            box(bay.shift(0,.032f*h,-.033f*d),.74f*width,.019f*h,depth*.93f,i%5?Glass:Metal);
            for(int j=-1;j<=1;j++)
                box(bay.shift(width*j*.219f,.045f*h,d*.048f),.031f*width,.018f*h,d*.39f,Metal);
            box(bay.shift(width*.46f,-.013f*h,0),.089f*width,.105f*h,.97f*d,
                i%4?Metal:Gold);
            if(i%7==0)box(bay.shift(0,.037f*h,.359f*d),.671f*width,.029f*h,.052f*d,Beacon);
        }
        if(!decks)continue;
        for(int k=0;k<3;k++){
            float hh=dice.span(.09f,.53f)*h,ww=dice.span(.57f,.94f)*width;
            Frame boss=cap.shift(w*(t-.5f),.057f*h+hh*.5f,(k-1)*d*.323f);
            box(boss,ww,hh,d*.28f,k==1?Metal:Ink);
            box(boss.shift(0,.29f*hh),ww*1.07f,hh*.27f,d*.29f,k?Bays:Bronze);
            if(i%4==0&&k==2)box(boss.shift(0,.56f*hh),ww*.74f,hh*.21f,d*.22f,Shell);
        }
    }
    for(int k=0;k<3;k++){
        float y=-.24f+.121f*k;
        V a=lip.p(-w*.493f,y*h0-y0,.053f*d),c=lip.p(w*.493f,y*h+y0,.053f*d);
        beam(a,c,.029f*h,k==0?Bronze:Ink,.05f*d);
    }
    box(cap.shift(0,.04f*h,d*.573f),w*.983f,h*.021f,d*.018f,Gold);
    box(cap.shift(.1f*w,0,d*.576f),w*.778f,.97f,d*.018f,Ribbon);
    if(!decks){
        box(cap.shift(0,.149f*h,.446f*d),w*.982f,.084f*h,.123f*d,Bays);
        box(cap.shift(0,.198f*h,.467f*d),w*.998f,.027f*h,.089f*d,Bronze);
        box(cap.shift(0,.161f*h,-.321f*d),w,.036f*h,.047f*d,Metal);
        box(cap.shift(-.125f*w,.154f*h,-.287f*d),w*.743f,.029f*h,.024f*d,Work);
    }
}
void boom(Frame b,float size,float w,int count){
    // Open cantilever tapering toward an exposed instrument.
    for(int i=0;i<count;i++){
        float t=float(i)/count;
        float p=w*(1-t),q=w*(1-(i+1.f)/count);
        V a=b.p(size*t,-p),z=b.p(size*t,p),c=b.p(size*(i+1)/count,-q),d=b.p(size*(i+1)/count,q);
        beam(a,c,w*.093f,Bronze);beam(z,d,w*.093f,Metal);
        beam(i%2?z:a,i%2?c:d,w*.069f,Metal);
        if(i%3==0)beam(a,z,w*.081f,Ink);
    }
    box(b.shift(size),w*.43f,w*.28f,w*.45f,Hearth);
}
void spire(Frame b,float h,float w){
    shaft(b.shift(.24f*h),.54f*h,w*.46f,w*.25f,Ink,8);
    shaft(b.shift(.565f*h),.46f*h,w*.247f,w*.077f,Metal,8);
    shaft(b.shift(.81f*h),.42f*h,w*.058f,.55f,Metal,8);
    for(int i=0;i<22;i++){
        float t=i/26.f,r=(1.f-t)*w*dice.span(.31f,.63f);
        shaft(b.shift(t*h),.011f*h,r,r*(1.f-.015f*i),i%4?Bronze:Shell,8);
        if(i%5==0){
            shaft(b.shift((t+.018f)*h),.019f*h,r*.9f,r*.97f,Bays,8);
            shaft(b.shift((t+.028f)*h),.0038f*h,r*.93f,r*.98f,Work,8);
        }
    }
    for(int i=0;i<9;i++){
        float a=turn*i/9.f;
        V radial=b.y*cosf(a)+b.z*sinf(a);
        beam(b.p()+radial*w*.59f,b.p(h*.66f)+radial*w*.19f,w*.038f,Metal);
        beam(b.p(.09f*h)+radial*w*.594f,b.p(.41f*h)+radial*w*.401f,
             w*.073f,i%3?Ink:Bronze);
    }
    for(int i=0;i<7;i++){
        float a=i*turn/7.f;
        float q=(i%2?1.f:-1.f)*w*dice.span(.42f,.98f);
        Frame arm=b.shift(h*dice.span(.13f,.31f),q,w*.61f*sinf(a));
        float ht=h*dice.span(.19f,.55f);
        box(arm.shift(-ht*.22f),ht*.63f,.141f*w,.20f*w,Bays);
        shaft(arm.shift(.34f*ht),ht,w*.076f,.52f,i%2?Bronze:Metal,6);
        box(arm.shift(ht*.84f),.023f*w+1.3f,w*.041f+1.2f,2.1f,Hearth);
    }
    shaft(b.shift(1.019f*h),2,w*.026f+.54f,w*.026f+.54f,Beacon,7);
}
// Dry torus of a receiver. A clear optical throat is lined with eight
// sets of paired concentrators. Interrupted rims let light through.
void receiver(Frame b,float r,bool industrial=false){
    auto circle=[&](float x,float z,float w,float d,Material m){
        ring(b.shift(0,0,r*z),x*r,w*r,d*r,m);
    };
    circle(.93f,-.19f,.079f,.15f,Ink);
    circle(.99f,-.253f,.037f,.035f,Metal);
    circle(.97f,.04f,.13f,.26f,Ink);
    circle(1.04f,.145f,.022f,.082f,Bronze);
    circle(.916f,.191f,.023f,.046f,Metal);
    circle(.941f,.183f,.013f,.042f,Ribbon);
    circle(.752f,.028f,.037f,.056f,Gold);
    circle(.722f,.032f,.014f,.051f,Work);
    circle(.596f,-.22f,.016f,.032f,Metal);
    for(int i=0;i<128;i++){
        float a=turn*i/128.f;
        Frame t=b.roll(a);
        float p=(i%8?1.f:1.078f);
        box(t.shift(.98f*r,0,.147f*r),p*.079f*r,r*.031f,p*.131f*r,i%4?Bays:Bronze);
        if(i%2==0)box(t.shift(1.05f*r,0,-.032f*r),.022f*r,.016f*r,.43f*r,Metal);
        if(i%4==0){
            beam(t.p(.93f*r,0,.19f*r),t.p(.732f*r,.09f*r,.04f*r),.016f*r,Shell);
            beam(t.p(.93f*r,0,-.194f*r),t.p(.59f*r,.05f*r,-.22f*r),.011f*r,Bronze);
            beam(t.p(.751f*r,.07f*r,.02f*r),t.p(.59f*r,.05f*r,-.22f*r),.009f*r,Metal);
        }
        if(i%16==0){
            hull(t.shift(1.017f*r,0,.053f*r),.349f*r,.172f*r,.091f*r,-.023f*r,.49f*r,Metal);
            hull(t.shift(1.028f*r,0,.301f*r),.249f*r,.094f*r,.062f*r,-.012f*r,.037f*r,Ink);
            box(t.shift(1.04f*r,0,.331f*r),.149f*r,.014f*r,.018f*r,Beacon);
            for(int j=-2;j<=2;j++)box(t.shift((1.122f+j*.021f)*r,0,.253f*r),.009f*r,.116f*r,.094f*r,Bronze);
            arc(b.shift(0,0,r*.201f),.973f*r,.051f*r,.055f*r,a+.083f,a+.387f,industrial?Bronze:Shell);
            arc(b.shift(0,0,r*.231f),.983f*r,.013f*r,.017f*r,a+.101f,a+.335f,Hearth);
            arc(b.shift(0,0,r*.296f),1.197f*r,.022f*r,.07f*r,a-.422f,a+.102f,Bronze);
            beam(t.p(.901f*r,0,.136f*r),t.p(.772f*r,.125f*r,.062f*r),.035f*r,Gold);
            for(int j=0;j<6;j++){
                Frame vane=t.roll(.223f+j*.073f).yaw(.38f);
                hull(vane.shift(.695f*r,0,-.274f*r),r*.251f,r*.024f,r*.048f,r*.071f,.021f*r,j%2?Ink:Bronze);
            }
        }
    }
    if(industrial){
        // Secondary induction cage within the drydock.
        circle(.487f,-.026f,.062f,.17f,Bronze);
        circle(.419f,-.005f,.039f,.074f,Ink);
        circle(.438f,.063f,.012f,.01f,Beacon);
        for(int i=0;i<16;i++){
            Frame t=b.roll(i*turn/16.f);
            beam(t.p(.82f*r,0,.082f*r),t.p(.456f*r,-.148f*r,-.014f*r),r*.016f,Metal);
        }
    }
}
// Radiator blades. Slotted cold faces sit between conducting rails.
void fins(Frame b,int n,float w,float h){
    beam(b.p(-w*.03f),b.p(w*1.023f),7,Metal,11);
    beam(b.p(0,-2,6),b.p(w,-2,6),1.7f,Ribbon,2);
    for(int i=0;i<3;i++){
        Frame q=b.shift((.1f+.4f*i)*w);
        beam(q.p(),q.p(-18,47,-37),7,Bronze);
        beam(q.p(),q.p(26,47,-37),5,Metal);
    }
    for(int i=0;i<n;i++){
        float x=(i+.5f)/n;
        float q=h*(.31f+.69f*sinf(.106f+PI*x));
        Frame u=b.shift(w*x,0,0).down().roll(.355f).yaw(.18f);
        float r=w/n;
        shaft(u.shift(.48f*q),q,r*.057f,r*.044f,Metal,8);
        Frame t=u.shift(.58f*q,0,r*.02f).pitch(.66f);
        hull(t,.827f*q,r*.626f,r*.363f,r*.149f,.21f*r,Ink);
        hull(t.shift(0,0,r*.124f),.727f*q,r*.486f,r*.315f,r*.127f,.039f*r,Glass);
        for(float sign:{-1.f,1.f}){
            beam(t.p(-.43f*q,(-.07f+.31f*sign)*r,.132f*r),t.p(.433f*q,(.079f+.181f*sign)*r,.132f*r),
                 r*.048f,Bronze);
        }
        for(int j=0;j<12;j++){
            float v=j/11.f-.5f;
            box(t.shift(v*.728f*q,v*.13f*r,.16f*r),q*.009f,r*(.423f-v*.168f),.047f*r,j%4?Metal:Gold);
        }
        box(t.shift(.42f*q,.1f*r,.128f*r),r*.043f,r*.223f,r*.051f,Hearth);
    }
}
// Short-haul tug. Split lifting body, ceramic chine, underhung pressure
// vessel, aft radiator vanes and two engine bells. Never a flat sprite.
void ship(Frame b,float L,bool tow=false){
    auto s=[&](float x,float y=0,float z=0){return b.shift(x*L,y*L,z*L);};
    hull(s(.066f),.923f*L,.146f*L,.036f*L,-.016f*L,.147f*L,Ink);
    hull(s(.141f,.028f),.792f*L,.136f*L,.016f*L,-.101f*L,.132f*L,Shell);
    hull(s(.202f,.043f),.286f*L,.062f*L,.011f*L,-.061f*L,.131f*L,Glass);
    box(s(.186f,.04f,.068f).roll(-.18f),.142f*L,.014f*L,.017f*L,Work);
    hull(s(-.074f,-.065f),.467f*L,.076f*L,.044f*L,.023f*L,.111f*L,Metal);
    for(float sign:{-1.f,1.f}){
        Frame w=s(-.231f,.019f,.122f*sign).pitch(-.08f*sign);
        hull(w.yaw(-.53f*sign),L*.455f,L*.021f,L*.032f,.039f*L,.211f*L,Bronze);
        hull(w.shift(-.121f*L,.082f*L,.025f*L*sign),.184f*L,.152f*L,.021f*L,-.071f*L,.022f*L,Metal);
        Frame motor=w.shift(-.014f*L,0,.043f*L*sign);
        shaft(motor,.452f*L,.055f*L,.013f*L,Shell,8);
        shaft(motor.shift(-.214f*L),.075f*L,.051f*L,.058f*L,Ink,8);
        shaft(motor.shift(-.248f*L),.02f*L,.049f*L,.044f*L,Jet,8);
        shaft(motor.shift(-.271f*L),.045f*L,.016f*L,.043f*L,Work,8);
        box(motor.shift(.069f*L,0,.051f*L*sign),.198f*L,L*.013f,.008f*L,Ribbon);
    }
    for(int j=0;j<5;j++)box(s(.082f-j*.034f,-.019f,.083f),L*.021f,L*.016f,L*.01f,Hearth);
    box(s(.413f,-.026f),L*.046f,L*.013f,L*.093f,Beacon);
    for(int i=0;i<9;i++){
        Frame panel=s(-.337f+i*.051f,.024f,.09f);
        box(panel,.037f*L,.044f*L,.012f*L,i%3?Ink:Metal);
        box(panel.shift(0,.024f*L,0),.041f*L,.009f*L,.016f*L,i%3?Bronze:Work);
    }
    if(tow){
        shaft(s(-.06f,-.125f),.62f*L,.074f*L,.067f*L,Bronze,10);
        for(int i=0;i<6;i++){
            Frame t=s(-.312f+.104f*i,-.125f);
            shaft(t,.094f*L,.079f*L,.078f*L,i%3?Metal:Ink,10);
            shaft(t,.015f*L,.082f*L,.082f*L,Bronze,10);
        }
    }
}
void layout(){
    // Copper quay, left. The grounded end of its high wedge meets an
    // open space frame and a small, half-turned coupling.
    spine(site(247,23,-81).o,site(1022,35,-136).o,40,58,20);
    boom(site(342,20,-74).flip(),227,33,10);
    receiver(site(524,23,-84).yaw(-1.071f).pitch(-.22f),88,true);
    block(site(892,65,-119).roll(.074f).pitch(-.29f),566,47,79,.372f,Metal);
    block(site(1250,8,-80).pitch(-.22f).yaw(.106f),789,113,146,.432f,Metal,true);
    block(site(1220,83,-152).pitch(.26f).flip(),333,116,102,.286f,Shell,true);
    block(site(1443,132,-144).roll(-.091f).flip().pitch(.186f),427,83,82,.14f,Bronze);
    fins(site(628,-6,-66).roll(-.054f),10,359,174);
    hull(site(1398,-39,15).flip().roll(.032f),609,32,90,17,66,Ink);
    block(site(1497,-59,76).flip().roll(.05f).pitch(-.31f),656,57,82,.29f,Shell);
    spire(site(1187,-39,64).down().roll(-.032f),355,69);
    spire(site(1324,132,-122).down().flip(),171,41);
    spire(site(1127,64,-74).down().flip(),210,24);
    boom(site(1598,47,-34).roll(.253f),276,23,12);
    for(int i=0;i<3;i++)
        cable(site(1862,112-i*2,-37).o,site(1461,-22,74-i*25).o,-55.f-i*6,22,1.15f,i?Metal:Work);
    ship(site(243,-138,84).roll(.35f).yaw(-.57f).pitch(-.48f),116,true);
    ship(site(342,-149,129).roll(.17f).yaw(-.38f).pitch(.41f),55);
    ship(site(1912,-85,118).roll(-.16f).pitch(.26f),83,true);
    ship(site(2025,-73,56).roll(-.243f),54);
    ship(site(1859,-126,85).roll(-.178f),42);
    // Main furnace. The receiver throat is intentionally left clear.
    spine(site(2186,-64,-96).o,site(3158,39,-41).o,47,68,23);
    block(site(2618,1,-150).roll(.08f).pitch(-.261f),738,99,107,.36f,Metal,true);
    block(site(2811,61,-61).roll(.055f).pitch(.22f),504,66,135,.262f,Shell);
    boom(site(2589,35,-56).roll(.51f),381,35,14);
    for(int i=0;i<5;i++)
        cable(site(2918,218,-56).o,site(3019-i*94,33,-47-i*14).o,-32,3,1.24f,i==3?Ribbon:Metal);
    fins(site(2502,-38,-35).roll(.039f),13,524,211);
    block(site(2313,-70,29).roll(.172f).pitch(.317f),419,44,74,.31f,Bronze);
    spire(site(2731,7,27).down(),135,24);
    Frame eye=site(3388,10,0).yaw(.782f).pitch(.288f).roll(-.27f);
    receiver(eye,252);
    spine(site(2966,79,-64).o,radial(eye,PI,257),71,120,6);
    spine(site(3822,7,-110).o,radial(eye,0,258),78,143,6);
    for(int i=0;i<3;i++){
        cable(radial(eye,PI*.75f,264),site(2972,43-i*13,-95).o,-13-i*9,0,1.47f,Metal);
        cable(radial(eye,.25f*PI,264),site(3827,7+i*17,-131).o,-14-i*9,-18,1.67f,Metal);
    }
    ship(site(3561,-218,324).roll(-.214f).pitch(-.43f).yaw(-.62f),148);
    ship(site(3487,-239,272).roll(-.17f).yaw(-.51f),66);
    ship(site(3321,-339,73).roll(-.07f).yaw(-.58f),42);
    // Factory island, with two unequal waveguides, a dense pressure
    // stack on the upper edge and a needle hanging above the plunge.
    spine(site(3721,14,-154).o,site(5442,79,-174).o,89,133,28);
    block(site(4254,81,-131).roll(.08f).yaw(-.072f).pitch(.12f),973,148,219,.28f,Metal,true);
    block(site(4528,-5,-57).pitch(-.273f).yaw(-.094f).flip(),1162,167,205,.46f,Bronze);
    block(site(4848,133,-117).flip().pitch(-.24f),849,146,137,.247f,Ink,true);
    block(site(4631,231,-125).roll(-.12f).flip().pitch(.21f),541,64,126,.302f,Shell);
    block(site(3927,-35,47).roll(-.034f).pitch(-.22f),625,104,136,.282f,Shell,true);
    block(site(4472,-82,78).pitch(.14f),844,84,144,.59f,Metal);
    block(site(4697,-137,15).flip().pitch(-.156f),616,71,167,.173f,Ink);
    block(site(4884,49,97).flip().roll(.093f).pitch(.336f),1414,111,117,.114f,Metal);
    block(site(4641,12,165).flip().roll(.029f).pitch(-.19f),754,51,79,.209f,Bronze);
    spire(site(4421,-123,82).down(),314,102);
    spire(site(4069,-63,15).down(),173,33);
    spire(site(4597,-139,-41).down(),184,31);
    spire(site(4381,186,-128).down().flip(),227,61);
    spire(site(4517,234,-94).down().flip(),108,26);
    for(int i=0;i<6;i++)cable(site(4408,-279+i*9,71).o,site(4033+i*14,-61,56).o,-37-i*9,40,1.f,i?Metal:Ribbon);
    boom(site(4864,-68,35).roll(-.14f),478,33,15);
    fins(site(4806,-25,-105),10,349,143);
    receiver(site(5288,75,-172).yaw(1.21f).pitch(.142f),141,true);
    ship(site(5103,-223,87).flip().roll(-.097f).pitch(.33f),149,true);
    ship(site(5223,-196,10).flip().roll(.081f),61);
    ship(site(4085,266,52).flip().pitch(.323f).roll(-.114f),83,true);
    // Detached drydock. Service tugs approach an unfinished vessel.
    ship(site(5621,48,32).roll(.038f).yaw(-.41f),69);
    ship(site(5744,-12,78).roll(.13f).pitch(-.282f),113,true);
    ship(site(5856,29,101).roll(.23f),78,true);
    ship(site(5756,-56,32).roll(.125f),36);
    spine(site(6191,57,-94).o,site(7585,113,-175).o,47,72,29);
    block(site(6430,91,-65).roll(.068f).pitch(-.255f),785,73,110,.118f,Shell,true);
    block(site(6557,147,-102).roll(.018f).pitch(.125f),622,74,124,.272f,Metal);
    hull(site(6788,29,-149).roll(-.239f),267,136,107,-58,158,Ink);
    receiver(site(6811,6,-62).yaw(1.156f).pitch(-.161f),193);
    block(site(6594,-100,28).roll(-.121f).pitch(.22f),571,67,124,.219f,Bronze);
    block(site(7092,-66,14).flip().pitch(.193f),756,101,143,.204f,Metal);
    block(site(7392,2,-53).flip().pitch(-.283f),842,80,147,.231f,Shell);
    spire(site(7022,-75,-5).down(),248,43);
    spire(site(7146,77,-143).down().flip(),194,48);
    fins(site(7136,-71,-23),9,296,148);
    boom(site(7519,11,-64).roll(.084f),429,17,16);
    cable(site(7946,47,-68).o,site(7224,-62,14).o,-67,0,1.285f,Metal);
    ship(site(6312,-7,83).flip().pitch(-.359f).yaw(.139f),339,true);
    for(int i=0;i<3;i++){
        Frame u=site(6225+98*i,74,53);
        beam(u.p(0,0,-105),u.p(0,0,35),13,Metal);
        beam(u.p(0,0,35),u.p(0,-63,35),7,Shell);
        box(u.shift(0,-55,35),17,8,14,Ink);
        box(u.shift(0,-55,43),11,3.2f,2,Work);
    }
    ship(site(7477,183,23).flip().roll(-.177f).pitch(.47f),122);
    ship(site(7606,163,3).flip().roll(-.125f),49);
}

// The BVH is built once on the host. SAH partitioning is important for
// assemblies with thousands of very small parts around a slender rail.
struct Node { V m;int link;V M;int count; };
struct Box {
    V m=V(1e18f),M=V(-1e18f);
    void add(V a){m=lo(m,a);M=hi(M,a);}
    void add(const Box &b){m=lo(m,b.m);M=hi(M,b.M);}
    float area()const{V d=hi(V(),M-m);return d.x*d.y+(d.x+d.y)*d.z;}
};
struct Item {
    Triangle tri;
    Box box;
    V middle;
};
struct Tree {
    std::vector<Node> nodes;
    std::vector<Item> items;
    int maxDepth=0;
    void build(int where,int i,int j,int depth){
        maxDepth=std::max(maxDepth,depth);
        Box all,centres;
        for(int k=i;k<j;k++){all.add(items[k].box);centres.add(items[k].middle);}
        nodes[where]={all.m-V(.0015f),i,all.M+V(.0015f),j-i};
        if(j-i<=4||depth==42)return;
        constexpr int N=12;
        struct Bin {Box box;int n=0;};
        int axis=0,cut=0;
        float best=1e32f;
        V delta=centres.M-centres.m;
        for(int ax=0;ax<3;ax++){
            float w=delta.at(ax);
            if(w<1e-5f)continue;
            Bin bins[N];
            for(int k=i;k<j;k++){
                float t=(items[k].middle.at(ax)-centres.m.at(ax))/w;
                auto &b=bins[std::min(N-1,int(t*N))];
                b.box.add(items[k].box);b.n++;
            }
            Box left,right;
            float cost[N];
            for(int k=0,n=0;k<N;k++){
                left.add(bins[k].box);n+=bins[k].n;cost[k]=n*left.area();
            }
            for(int k=N-1,n=0;k>0;k--){
                right.add(bins[k].box);n+=bins[k].n;
                float c=n*right.area()+cost[k-1];
                if(c<best){best=c;axis=ax;cut=k;}
            }
        }
        if(best>(j-i-1)*all.area()&&j-i<=9)return;
        int mid=(i+j)/2;
        if(cut&&depth<34){
            float pos=centres.m.at(axis)+delta.at(axis)*(float(cut)/N);
            mid=int(std::partition(items.begin()+i,items.begin()+j,[=](const Item &x){
                return x.middle.at(axis)<pos;
            })-items.begin());
            if(mid==i||mid==j)mid=(i+j)/2;
        }
        int child=int(nodes.size());
        nodes[where].link=child;nodes[where].count=-axis;
        nodes.resize(child+2);
        build(child,i,mid,depth+1);build(child+1,mid,j,depth+1);
    }
    Tree(){
        items.reserve(faces.size());
        for(auto t:faces){
            Box box;box.add(t.a);box.add(t.a+t.e);box.add(t.a+t.f);
            items.push_back({t,box,(box.m+box.M)*.5f});
        }
        nodes.reserve(faces.size());nodes.resize(1);
        build(0,0,int(faces.size()),0);
        for(size_t i=0;i<items.size();i++)faces[i]=items[i].tri;
        std::vector<Item>().swap(items);
    }
};
struct Scene {const Triangle *tris; const Node *nodes;};
struct Ray { V p,d; };
struct Hit { float t;int id; };
HD inline float inv(float a){return 1.f/copysignf(fmaxf(1e-16f,fabsf(a)),a);}
template<bool shadow> HD inline Hit closest(Scene scene,Ray ray,float distance){
    Hit hit{distance,-1};
    V invD(inv(ray.d.x),inv(ray.d.y),inv(ray.d.z));
    int stack[44],n=0,idx=0;
    while(true){
        const Node &node=scene.nodes[idx];
        V a=(node.m-ray.p)*invD,b=(node.M-ray.p)*invD;
        float first=fmaxf(.003f,max3(lo(a,b))),last=fminf(hit.t,min3(hi(a,b)));
        if(first<=last){
            if(node.count<=0){
                int order=ray.d.at(-node.count)<0.f;
                stack[n++]=node.link+1-order;
                idx=node.link+order;continue;
            }
            for(int k=node.link;k<node.link+node.count;k++){
                const Triangle &t=scene.tris[k];
                V p=cross(ray.d,t.f),q=ray.p-t.a;
                float det=dot(t.e,p);
                if(fabsf(det)<1e-12f)continue;
                float d=1.f/det,u=dot(q,p)*d;
                if(u<0.f||u>1.f)continue;
                V r=cross(q,t.e);
                float v=dot(ray.d,r)*d;
                if(v<0.f||v+u>1.f)continue;
                float z=dot(t.f,r)*d;
                if(z>.003f&&z<hit.t){
                    hit={z,k};
                    if(shadow)return hit;
                }
            }
        }
        if(n==0)return hit;
        idx=stack[--n];
    }
}

// The RGB light basis travels along the same paths as the dormant
// radiance. Static navigation lights stay in the first image.
struct Surface { V color,lit,basis;float metal=.68f,rough=.39f; };
HD inline Surface surface(unsigned tag,V p,V n){
    Surface f;
    int id=tag&255U;
    V warm(1,.453f,.123f),ice(.171f,.715f,1.f);
    const float x=fabsf(n.x)>.72f?p.z:p.x;
    const float y=fabsf(n.y)>.72f?p.z:p.y;
    unsigned key=tag&0xffffff00U;
    float coat=.72f+.44f*rand01(key);
    switch(id){
      case Ink:f.color={.019f,.031f,.052f};f.rough=.296f;break;
      case Seal:f.color={.014f,.018f,.022f};f.rough=.68f;f.metal=.083f;break;
      case Metal:f.color={.213f,.275f,.315f};f.rough=.351f;break;
      case Shell:f.color={.548f,.587f,.607f};f.rough=.397f;f.metal=.437f;break;
      case Bronze:f.color={.486f,.218f,.068f};f.rough=.346f;f.metal=.852f;break;
      case Gold:f.color={.83f,.491f,.188f};f.rough=.24f;f.metal=.95f;break;
      case Glass:f.color={.012f,.044f,.088f};f.rough=.18f;f.metal=.337f;break;
      case Bays:{
        f.color={.012f,.023f,.036f};f.rough=.236f;f.metal=.317f;
        float v=y*.493f,u=(x+.8f*float(int(floorf(v))&1))*.459f;
        auto col=int(floorf(u)),row=int(floorf(v));
        unsigned cell=key^(unsigned(col)*0x7989727dU)^(unsigned(row)*0x84755663U);
        if(frac(u)>.218f&&frac(u)<.891f&&frac(v)>.31f&&frac(v)<.729f&&col%9!=0){
            float value=.241f+.975f*rand01(cell);
            bool gold=rand01(key+unsigned(row/3))>.282f;
            f.basis=gold?V(value,0,0):V(0,value,0);
            if(rand01(cell^0x64ca8U)>.737f)f.lit=(gold?warm:ice)*(.32f+1.76f*sq(value));
        }else if(frac(v)>.84f)f.color={.114f,.158f,.181f};
        break;
      }
      case Ribbon:f.lit=V(.574f,.251f,.065f);f.basis=V(.134f,0,.754f);break;
      case Work:f.lit=ice*(.374f+.196f*coat);f.basis=V(0,.824f,.084f);break;
      case Hearth:f.lit=warm*.913f;f.basis=V(.845f,0,.088f);break;
      case Beacon:f.lit=V(2.9f,1.818f,.63f);f.basis=V(.053f,.021f,1.391f);break;
      case Jet:f.lit=V(.776f,2.36f,4.39f);f.basis=V(0,1.36f,.065f);break;
    }
    if(id<Bays){
        // Pressure doors, fuse covers and alternating insulation panels
        // at metre scale. Use a world chart shared by both triangles.
        float a=x*.0681f,b=y*.1241f;
        unsigned cell=key^unsigned(int(floorf(a)))*0x51321891U^unsigned(int(floorf(b)))*0x63171115U;
        coat*=.824f+.376f*rand01(cell);
        if(frac(a)<.048f||frac(b)<.086f)coat*=.321f;
        if(frac(b*3)<.084f)coat*=.759f;
        if(id!=Glass&&rand01(cell-157)>.898f&&frac(b)>.24f&&frac(b)<.31f&&frac(a)>.12f&&frac(a)<.76f){
            f.lit=warm*.259f;
            f.basis=V(.572f,.066f,0);
        }
    }
    f.color=f.color*coat;
    return f;
}
struct Axis {
    V u,w;
    HD explicit Axis(V p){
        float x=p.x,c=R-p.z;
        float s=1.f/sqrtf(x*x+c*c);
        u={c*s,0,x*s};w={-x*s,0,c*s};
    }
    HD V local(V a)const{return {dot(a,u),a.y,dot(a,w)};}
    HD V dir(float x,float y,float z)const{return u*x+V(0,y,0)+w*z;}
};
HD inline V sky(V r){
    // Inward-facing surfaces see the accretion ribbon. There is no
    // primary background. This environment is only sampled on a bounce.
    float s=expf(-fabsf(r.y-.076f*r.x+.04f)*34.f);
    float west=sat(.41f-.59f*r.x);
    float face=sat(.44f+.56f*r.z);
    float blue=sat(.43f+.57f*r.x);
    V top(.148f,.227f,.359f),bottom(.026f,.054f,.091f);
    V ribbon(.907f,.478f,.167f);
    return lerp(bottom,top,sat(.41f+.59f*r.y))+
        ribbon*(s*(.124f+face*(.53f+2.72f*west)))+
        V(.283f,.52f,.885f)*(sq(blue)*expf(-fabsf(r.y+.275f)*12.f));
}
HD inline V around(V axis,float a,float s,float c){
    V u=norm(fabsf(axis.y)<.9f?V(axis.z,0,-axis.x):V(-axis.y,axis.x,0));
    return axis*c+(u*cosf(a)+cross(axis,u)*sinf(a))*s;
}
HD inline V disk(V axis,float size,Random &rng){
    float d=sqrtf(rng.u())*size;
    return around(norm(axis),turn*rng.u(),d,sqrtf(1-d*d));
}
HD inline V shine(V f,float cos){
    float w=1-sat(cos);
    return f+(V(1)-f)*(sq(sq(w))*w);
}
HD inline float smith(float cosine,float alpha2){
    return (2*cosine)/fmaxf(1e-6f,cosine+sqrtf(alpha2+(1-alpha2)*sq(cosine)));
}
struct Coat {
    V F,D;
    float alpha,nv;
    HD Coat(Surface s,float cosine): F(lerp(V(.044f),s.color,s.metal)),D(s.color*(1-s.metal)),
        alpha(sq(sq(s.rough))),nv(fmaxf(.04f,cosine)){}
};
HD inline V direct(Scene scene,V p,V n,V view,V L,V E,const Coat &c){
    float nl=dot(n,L);
    if(nl<.001f||closest<true>(scene,{p,L},6500).id>=0)return V();
    V h=norm(view+L);
    float nh=sat(dot(n,h));
    float d=c.alpha/(PI*sq(1+(c.alpha-1)*sq(nh)));
    float g=smith(c.nv,c.alpha)*smith(nl,c.alpha);
    V spec=shine(c.F,dot(view,h))*(g*d/(4*c.nv));
    return E*(c.D*(nl/PI)+lo(spec,V(2.7f)));
}
struct Sample {
    V rgb,lights;
    float coverage=0;
    HD void add(const Sample &x){rgb+=x.rgb;lights+=x.lights;coverage+=x.coverage;}
};
HD inline Sample primary(Scene scene,Ray ray,Random &rng){
    Sample result;
    V power(1);
    for(int bounce=0;bounce<4;bounce++){
        Hit hit=closest<false>(scene,ray,bounce?4600.f:7200.f);
        if(hit.id<0){
            if(bounce)result.rgb+=power*sky(Axis(ray.p).local(ray.d));
            break;
        }
        result.coverage=1;
        const auto &tri=scene.tris[hit.id];
        V n=norm(cross(tri.e,tri.f)),view=-ray.d;
        if(dot(n,view)<0)n=-n;
        V p=ray.p+ray.d*hit.t;
        Axis a(p);
        Surface s=surface(tri.tag,p,a.local(n));
        result.rgb+=power*s.lit;
        result.lights+=s.basis*((power.x+power.y+power.z)*(1.f/3));
        if((tri.tag&255U)>=Ribbon)break;
        Coat c(s,dot(view,n));
        p+=n*.0065f;
        // A low amber key grazes the left shoulders. A cooler return
        // from below and behind separates thin booms from dark hulls.
        V sun=disk(a.dir(-.803f,.352f,.481f),.067f,rng);
        V rim=disk(a.dir(.807f,-.429f,-.373f),.133f,rng);
        V warm=direct(scene,p,n,view,sun,V(6.29f,3.863f,1.77f),c);
        V cold=direct(scene,p,n,view,rim,V(1.36f,2.71f,4.68f),c);
        result.rgb+=power*(warm+cold);
        if(bounce==3)break;
        float u=rng.u(),v=turn*rng.u();
        float prob=.43f+.37f*s.metal;
        V next;
        if(rng.u()<prob){
            float h=sqrtf((1-u)/(1+(c.alpha-1)*u));
            V half=around(n,v,sqrtf(fmaxf(0.f,1-h*h)),h);
            float vh=dot(view,half);
            next=2*vh*half-view;
            float nl=dot(n,next);
            if(vh<=0||nl<=0)break;
            float g=smith(c.nv,c.alpha)*smith(nl,c.alpha);
            power=power*shine(c.F,vh)*fminf(2.68f,g*vh/(c.nv*h*prob));
        }else{
            next=around(n,v,sqrtf(u),sqrtf(1-u));
            power=power*c.D*(1/(1-prob));
        }
        float survive=fminf(1,max3(power)*4);
        if(survive<=rng.u())break;
        power=power*(1/survive);
        ray={p,next};
    }
    result.rgb=lo(result.rgb,V(5.f));
    result.lights=lo(result.lights,V(2.4f));
    return result;
}

// A progressive, randomly shifted 2-D Sobol net covers the pixel.
// Bounce sampling uses independent per-pixel, per-sample streams.
HD inline unsigned reverseBits(unsigned v){
#ifdef __CUDA_ARCH__
    return __brev(v);
#else
    v=(v>>16)|(v<<16);
    v=((v&0xff00ff00U)>>8)|((v&0x00ff00ffU)<<8);
    v=((v&0xf0f0f0f0U)>>4)|((v&0x0f0f0f0fU)<<4);
    v=((v&0xccccccccU)>>2)|((v&0x33333333U)<<2);
    return ((v&0xaaaaaaaaU)>>1)|((v&0x55555555U)<<1);
#endif
}
HD inline unsigned second(unsigned v){
    unsigned bit=0x80000000U,answer=0;
    while(v){
        if(v&1U)answer^=bit;
        v>>=1;bit^=bit>>1;
    }
    return answer;
}
struct Job {int w,h; unsigned seed;};
HD inline void pixel(Job job,Scene scene,Sample *buffer,int i,int first,int end){
    int x=i%job.w,y=i/job.w;
    unsigned a=scramble(unsigned(i)^job.seed),b=scramble(a+0x5525b703U);
    Sample sample=buffer[i];
    for(int j=first;j<end;j++){
        float u=((reverseBits(unsigned(j))^a)>>8)*5.960464477539063e-8f;
        float v=((second(unsigned(j))^b)>>8)*5.960464477539063e-8f;
        float az=((x+u)/job.w-.5f)*(.5f*PI);
        float lat=(.5f-(y+v)/job.h)*.19f;
        V d(sinf(az)*cosf(lat),sinf(lat),-cosf(az)*cosf(lat));
        Random rng{scramble(a^scramble(0xccad8449U+unsigned(j)))};
        sample.add(primary(scene,{V(0,0,R),d},rng));
    }
    buffer[i]=sample;
}
#ifdef GPU
__global__ void kernel(Job job,Scene scene,Sample *buffer,int offset,int limit,int first,int end){
    int i=offset+int(blockIdx.x*blockDim.x+threadIdx.x);
    if(i<limit)pixel(job,scene,buffer,i,first,end);
}
template<typename T>T *upload(const std::vector<T> &v){
    T *p=nullptr;
    CHECK(cudaMalloc(&p,v.size()*sizeof(T)));
    CHECK(cudaMemcpy(p,v.data(),v.size()*sizeof(T),cudaMemcpyHostToDevice));
    return p;
}
#endif
using Clock=std::chrono::steady_clock;
double seconds(Clock::time_point start){return std::chrono::duration<double>(Clock::now()-start).count();}
struct Header {unsigned version,w,h,seed,spp;};
static_assert(sizeof(Sample)==28 && sizeof(Header)==20,"Unexpected native packing");
void save(const std::string &name,Header h,const std::vector<Sample> &buffer){
    std::string path=name+".tmp";
    auto f=fopen(path.c_str(),"wb");
    if(!f)throw std::runtime_error("Cannot write "+path);
    bool ok=fwrite(&h,sizeof h,1,f)==1&&fwrite(buffer.data(),sizeof(Sample),buffer.size(),f)==buffer.size();
    if(fclose(f)||!ok||rename(path.c_str(),name.c_str()))throw std::runtime_error("Cannot save "+name);
}
void read(const std::string &path,Header &h,std::vector<Sample> &buffer){
    auto f=fopen(path.c_str(),"rb");
    Header q{};
    if(!f||fread(&q,sizeof q,1,f)!=1||q.version!=h.version||q.w!=h.w||q.h!=h.h||q.seed!=h.seed||
       fread(buffer.data(),sizeof(Sample),buffer.size(),f)!=buffer.size()||fgetc(f)!=EOF)
        throw std::runtime_error("Invalid checkpoint "+path);
    h=q;
    fclose(f);
}
void progress(const std::vector<Sample> &frame,const std::vector<Sample> &old,int n,int prev,double dt,double elapsed){
    double sum=0,coverage=0,mask=0,change=0,count=0;
    float a=1.f/n,b=prev?1.f/prev:0;
    for(size_t i=0;i<frame.size();i++){
        auto &f=frame[i];
        if(!f.coverage)continue;
        if(!std::isfinite(dot(f.rgb,f.lights))||min3(f.rgb)<0||min3(f.lights)<0||f.coverage>n)
            throw std::runtime_error("Invalid transport sample");
        coverage+=f.coverage*a;
        if(!prev)continue;
        auto &o=old[i];
        V rgb=f.rgb*a-o.rgb*b;
        V lights=f.lights*a-o.lights*b;
        sum+=dot(rgb,rgb);mask+=dot(lights,lights);
        change+=sq(f.coverage*a-o.coverage*b);count++;
    }
    printf("{\"samples\":%d,\"seconds\":%.3f,\"batch_seconds\":%.3f,\"coverage\":%.7f",
           n,elapsed,dt,coverage/frame.size());
    if(prev)printf(",\"previous\":%d,\"rgb_rms_change\":%.7g,\"light_rms_change\":%.7g,\"alpha_rms_change\":%.7g",
        prev,sqrt(sum/(3*count)),sqrt(mask/(3*count)),sqrt(change/count));
    puts("}");fflush(stdout);
}
int render(int argc,char **argv){
    if(argc!=10)throw std::runtime_error("shore atlas.raw width samples batch seconds seed resume chunk checkpoint_seconds");
    Job job{atoi(argv[2]),atoi(argv[2])/8,unsigned(strtoul(argv[6],nullptr,10))};
    int goal=atoi(argv[3]),batch=atoi(argv[4]),chunk=atoi(argv[8]);
    double budget=atof(argv[5]),interval=atof(argv[9]);
    if(job.w<256||job.w>16384||job.w%8||goal<=0||goal>1048576||batch<=0||chunk<4096||chunk>1<<27||
       budget<0||interval<0)throw std::runtime_error("Invalid sampling parameters");
    auto start=Clock::now();
    layout();
    Tree tree;
    printf("{\"triangles\":%zu,\"nodes\":%zu,\"depth\":%d,\"build_seconds\":%.3f}\n",
        faces.size(),tree.nodes.size(),tree.maxDepth,seconds(start));fflush(stdout);
    int size=job.w*job.h;
    std::vector<Sample> buffer(size),old;
    Header h{0x53485201U,unsigned(job.w),unsigned(job.h),job.seed,0};
    if(atoi(argv[7]))read(argv[1],h,buffer);
    int prev=h.spp;
    if(prev)old=buffer;
    if(goal<=prev)throw std::runtime_error("Sample goal already reached");
#ifdef GPU
    Scene scene{upload(faces),upload(tree.nodes)};
    auto dBuffer=upload(buffer);
#else
    Scene scene{faces.data(),tree.nodes.data()};
    omp_set_num_threads(std::min(2,omp_get_max_threads()));
#endif
    start=Clock::now();
    double last=0,lastSaved=0;
    int n=prev,round=0;
    while(n<goal){
        int end=std::min(goal,n+batch);
        for(int offset=0;offset<size;offset+=chunk){
            int limit=std::min(size,offset+chunk);
#ifdef GPU
            kernel<<<(limit-offset+127)/128,128>>>(job,scene,dBuffer,offset,limit,n,end);
            CHECK(cudaGetLastError());
#else
            #pragma omp parallel for schedule(dynamic,128)
            for(int i=offset;i<limit;i++)pixel(job,scene,buffer.data(),i,n,end);
#endif
        }
#ifdef GPU
        CHECK(cudaDeviceSynchronize());
#endif
        round++;
        double now=seconds(start),dt=now-last;
        bool final=end==goal||(budget>0&&now+dt*1.14>=budget);
        bool checkpoint=final||(interval>0&&now-lastSaved>=interval);
        if(checkpoint||!(round&(round-1))){
#ifdef GPU
            CHECK(cudaMemcpy(buffer.data(),dBuffer,size*sizeof(Sample),cudaMemcpyDeviceToHost));
#endif
            h.spp=end;
            progress(buffer,old,end,prev,dt,now);
            if(checkpoint){save(argv[1],h,buffer);lastSaved=seconds(start);}
            if(final)break;
            old=buffer;prev=end;
        }else if(dt>1.5){
            printf("{\"batch\":%d,\"samples\":%d,\"seconds\":%.3f}\n",round,end,now);fflush(stdout);
        }
        last=seconds(start);n=end;
    }
#ifdef GPU
    CHECK(cudaFree(dBuffer));CHECK(cudaFree(const_cast<Node*>(scene.nodes)));
    CHECK(cudaFree(const_cast<Triangle*>(scene.tris)));
#endif
    return 0;
}
}
int main(int argc,char **argv){
    try{return Shore::render(argc,argv);}
    catch(const std::exception &e){fprintf(stderr,"%s\n",e.what());return 1;}
}
