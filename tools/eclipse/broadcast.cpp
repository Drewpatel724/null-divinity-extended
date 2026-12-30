// First arrival at the Far Shore from two equatorial emissions.
// c++ -O3 -std=c++17 -fopenmp broadcast.cpp -o broadcast
// nvcc -O3 -DGPU -arch=native -x cu -std=c++17 broadcast.cpp -o broadcast
// broadcast file.raw inverse_angle_step pitch [splat_radius] [batch]
// Output is in units M, sampled at cell centres. Mirror about the equator.
#include <cstdio>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <chrono>
#include <stdexcept>
#include <vector>
#include <cstring>
#ifdef GPU
#include <cuda_runtime.h>
#define F __host__ __device__
#define TEST(expr) do { auto e=(expr);if(e!=cudaSuccess)throw std::runtime_error(cudaGetErrorString(e)); }while(0)
#else
#define F
#endif

constexpr int W=320,H=48,N=11;
constexpr double tau=6.283185307179586,half=tau*.5,a=.998,aa=a*a;
constexpr double horizon=1.0632139225171164,landing=1./25.6,tilt=.53;
constexpr double failed=160.;
struct Arc{double dx,dy,dz;};
struct Parameters{int size,reach;double pitch;};
struct V{double x,y,z,u;};
F inline double sq(double x){return x*x;}
F inline V madd(V q,V p,double h){return {q.x+h*p.x,q.y+h*p.y,q.z+h*p.z,q.u+h*p.u};}
F inline V quad(V p,V q,V k,double h){return madd(madd(p,q,h),k,.5*h*h);}
F inline V blend(V p,V q,double u){return {p.x+u*(q.x-p.x),p.y+u*(q.y-p.y),p.z+u*(q.z-p.z),p.u+u*(q.u-p.u)};}
F inline V accel(V p,double K,double ae,double B,double C){
  double s=K+2*ae*sq(p.y);
  return {-p.x*s,(ae-s)*p.y,-p.z*s,p.u*(ae-K+p.u*(3*B-C*p.u))};
}
F inline V position(V p,V v,V F1,V F2,double h){
  return madd(madd(madd(p,v,h),F1,h*h/6.),F2,h*h/3.);
}
F inline V velocity(V v,V F1,V F2,V F3,double h){
  return madd(madd(madd(v,F1,h/6.),F2,2.*h/3.),F3,h/6.);
}
F inline V sample(V p,V n,V v,V w,double h,double t){
  double l=t*t*(3.-2.*t);
  return madd(madd(blend(p,n,l),v,h*t*sq(1.-t)),w,-h*t*t*(1.-t));
}
F inline double slope(double y,double z,double v,double w,double h,double t){
  return 6.*t*(1.-t)*(z-y)/h+v*(1.-t)*(1.-3.*t)+w*t*(3.*t-2.);
}
F inline void arc(V p,double E,double J,double &T,double &P,double weight){
  double u=p.u,d=1.-2.*u+aa*u*u;
  P+=weight*a*(2.*u*E-a*J*u*u)/d;
  T+=weight*((sq(1.+aa*u*u)-aa*d*sq(u)*(1.-sq(p.y)))*E-2.*a*J*u*u*u)/(d*u*u);
}
F inline void lower(float *dst,double t){
#ifdef __CUDA_ARCH__
  atomicMin(reinterpret_cast<unsigned int*>(dst),__float_as_uint(float(t)));
#else
  *dst=std::min(*dst,float(t));
#endif
}
F inline double source(int n){
  return n<3?1.54+.011*n:1.77+(n-3)*(.17/7.);
}
F inline void trace(Parameters cfg,float *out,int n,int i,int k){
  // Local orthonormal sky of a nonrotating observer at the emission event.
  // Uniform in azimuth and polar angle about the outward radial direction.
  double r=source(n),D=r*r-2.*r+aa,H0=sq(r*r+aa)-aa*D;
  double rho=sqrt(H0)/r,lapse=sqrt(D)/rho,drag=2.*a*r/H0;
  double cone=half*(i+.5)/cfg.size,angle=half*(k+.5)/cfg.size;
  double J=rho*sin(cone)*cos(angle),E=lapse+drag*J;
  if(E<=0.)return;
  double polar=r*sin(cone)*sin(angle),Q=sq(polar),K=Q+sq(J),ae=aa*E*E;
  double B=sq(J-a*E)+Q,C=2.*aa*Q;
  V p={0.,0.,1.,1./r},v={J,polar,0.,-sqrt(D)*cos(cone)/r};
  double cap=cfg.pitch/sqrt(K+ae+.4),T=0.,P=0.;
  for(int step=0;step<6144;step++){
    // Bound the last interval in radius before integrating time-of-flight.
    double h=fmin(cap,.061*p.u/fmax(.0001,-v.u));
    V k1=accel(p,K,ae,B,C),mid=quad(p,v,k1,.5*h);
    V k2=accel(mid,K,ae,B,C),next=position(p,v,k1,k2,h);
    if(next.u>=1./horizon||T>80.)break;
    V k3=accel(quad(p,v,k2,h),K,ae,B,C),vn=velocity(v,k1,k2,k3,h);
    if(next.u<=landing){
      double t=(landing-p.u)/(next.u-p.u);
      for(int j=0;j<2;j++)t-=(sample(p,next,v,vn,h,t).u-landing)/
        (h*slope(p.u,next.u,v.u,vn.u,h,t));
      V hit=sample(p,next,v,vn,h,t);
      double y=fabs(hit.y);
      if(y>tilt+.01)return;
      arc(p,E,J,T,P,h*t/6.);
      arc(sample(p,next,v,vn,h,.5*t),E,J,T,P,h*t*2./3.);
      arc(hit,E,J,T,P,h*t/6.);
      if(!(T>25.&&T<75.))return;
      // Tangent of the arrival surface at this sample equals the spatial
      // covector p_i / E. Interpolate on a narrow footprint in phi and
      // sin(latitude) before minimizing across competing lens branches.
      double phi=atan2(hit.x,hit.z)+P;
      double fx=(phi/tau-floor(phi/tau))*W-.5,fy=y*H/tilt-.5;
      double wx=J/E*tau/W;
      double wy=copysign(1.,hit.y)*slope(p.y,next.y,v.y,vn.y,h,t)/(E*(1.-y*y))*tilt/H;
      int x=int(floor(fx+.5)),j=int(floor(fy+.5));
      for(int b=j-cfg.reach;b<=j+cfg.reach;b++)if(b>=0&&b<H)
        for(int c=x-cfg.reach;c<=x+cfg.reach;c++){
          double u=c-fx,w=b-fy;
          double update=T+u*wx+w*wy;
          if(update>25.&&update<75.)lower(out+b*W+(c+W)%W,update);
        }
      return;
    }
    arc(p,E,J,T,P,h/6.);
    arc(mid,E,J,T,P,h*2./3.);
    arc(next,E,J,T,P,h/6.);
    v=vn;p=next;
  }
}
#ifdef GPU
__global__ void run(Parameters cfg,float *table,int n,int begin,int count){
  int ix=blockIdx.x*blockDim.x+threadIdx.x;
  if(ix<count*cfg.size)trace(cfg,table,n,ix/cfg.size+begin,ix%cfg.size);
}
#endif
int main(int argc,char **argv){
  if(argc<4)throw std::runtime_error("broadcast file.raw size pitch [reach=0] [batch=128]");
  Parameters p={atoi(argv[2]),argc<5?0:atoi(argv[4]),atof(argv[3])};
  int stride=argc<6?128:atoi(argv[5]);
  if(p.size<32||p.size>65536||p.pitch<.005||p.pitch>.15||p.reach<0||p.reach>10||stride<1||stride>2048)
    throw std::runtime_error("invalid dimensions");
  setvbuf(stdout,NULL,_IOLBF,0);
  auto start=std::chrono::steady_clock::now();
  auto elapsed=[&](){return std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();};
  std::vector<float> out(W*H*N,float(failed));
#ifdef GPU
  float *data=nullptr;TEST(cudaMalloc(&data,W*H*sizeof(float)));
#endif
  for(int n=0;n<N;n++){
    float *table=out.data()+W*H*n;
#ifdef GPU
    TEST(cudaMemcpy(data,table,W*H*sizeof(float),cudaMemcpyHostToDevice));
    for(int i=0;i<p.size;i+=stride){
      int batch=std::min(stride,p.size-i);
      run<<<(batch*p.size+255)/256,256>>>(p,data,n,i,batch);
      TEST(cudaGetLastError());TEST(cudaDeviceSynchronize());
    }
    TEST(cudaMemcpy(table,data,W*H*sizeof(float),cudaMemcpyDeviceToHost));
#else
    // Private minima per worker ensure race-free reference runs.
#pragma omp parallel
    {
      std::vector<float> privateMap(W*H,float(failed));
#pragma omp for schedule(dynamic,4)
      for(int i=0;i<p.size;i++)for(int k=0;k<p.size;k++)trace(p,privateMap.data(),n,i,k);
#pragma omp critical
      {for(int i=0;i<W*H;i++)table[i]=std::min(table[i],privateMap[i]);}
    }
#endif
    auto span=std::minmax_element(table,table+W*H);
    printf("Radius %.6f, delay %.5f to %.5f M, empty %zu, %.3fs\n",source(n),*span.first,*span.second,
       size_t(std::count(table,table+W*H,float(failed))),elapsed());
  }
#ifdef GPU
  TEST(cudaFree(data));
#endif
  FILE *f=fopen(argv[1],"wb");
  if(!f)throw std::runtime_error("cannot open output");
  int meta[]={W,H,N,p.size,p.reach};
  fwrite(meta,sizeof(int),5,f);fwrite(&p.pitch,sizeof(double),1,f);
  fwrite(out.data(),sizeof(float),out.size(),f);
  if(fclose(f))throw std::runtime_error("failed to close output");
  printf("rays %.0f in %.3fs\n",double(N)*p.size*p.size,elapsed());
}
