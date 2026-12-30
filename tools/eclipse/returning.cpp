// Transfer of returning radiation onto a prograde Kerr disk.
// c++ -O3 -std=c++17 -fopenmp returning.cpp -o returning
// nvcc -O3 -std=c++17 -arch=native -DGPU -x cu returning.cpp -o returning
// returning out.raw nr n_mu n_phi pitch [batch_mu] [scramble]
// Each receiver row covers the upper hemisphere. The lower one is its
// reflection. Only the first equatorial disk intersection from each
// direction is visible. Solve subsequent reflections as a matrix series.
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cmath>
#include <algorithm>
#include <chrono>
#include <stdexcept>
#include <vector>
#ifdef GPU
#include <cuda_runtime.h>
#define F __host__ __device__
#define TEST(x) do{auto status=x;if(status!=cudaSuccess)throw std::runtime_error(cudaGetErrorString(status));}while(0)
#else
#define F
#endif
constexpr double a=.998,a2=a*a,isco=1.2369706551751847,span=2.96;
constexpr double rh=1.0632139225171164,tau=6.283185307179586;
constexpr int nt=512;
constexpr double window=96.;
struct Bin { double I,K,W; };
struct Counts { double arrived,lost,escaped,timeout,peak,steps; };
struct Sky {
  Bin *matrix;
  double *delay;
  Counts *counts;
};
struct Parameters {
  int n,m,k;
  unsigned seed;
  double pitch;
};
F inline double sq(double x){return x*x;}
F inline unsigned mix32(unsigned v){
  v^=v>>16; v*=0x7feb352dU; v^=v>>15; v*=0x846ca68bU; v^=v>>16;
  return v;
}
F inline double rnd(unsigned v){return (mix32(v)+.5)*2.3283064365386962890625e-10;}
F inline void add(double *where,double x){
#ifdef __CUDA_ARCH__
  atomicAdd(where,x);
#else
  *where+=x; // One thread per receiving ring on CPU.
#endif
}
F inline double fall(double x,double A,double B,double C){return x*(A+x*(3*B-x*C));}
F inline double lat(double y,double A,double ae){return y*(A-2*ae*y*y);}
F inline double dilation(double u,double y,double E,double j){
  double s=u*u,d=1.-2.*u+a2*s;
  return ((sq(1.+a2*s)-a2*d*s*(1.-y*y))*E+2.*a*j*s*u)/(d*s);
}
F inline void contribute(Bin &b,double weight,double mu2,double shift){
  add(&b.I,weight);add(&b.K,weight*mu2);add(&b.W,weight*shift);
}
F inline void trace(const Parameters &p,Sky data,int i,int s,int t){
  // Comoving frame of a circular prograde receiver to locally non-rotating
  // orthonormal frame. Unit frequency at arrival. Past-directed tangent,
  // j=p_phi, E=p_t. No singular division at the static limit.
  const unsigned id=mix32((i*0x9e3779b9u)^(unsigned(s)*p.k+t)^p.seed);
  double r=isco*exp((i+.5)*span/p.n),x=1./r;
  double D=r*r-2*r+a2,H=sq(r*r+a2)-a2*D;
  double rho=sqrt(H)/r,om=2.*a*r/H,alpha=sqrt(D)/rho;
  double v=(1./(r*sqrt(r)+a)-om)*rho/alpha,g=1./sqrt(1.-v*v);
  double mu2=(s+rnd(id))/p.m,phi=tau*(t+rnd(id^0x9325c567u))/p.k;
  double q=sqrt(1.-mu2),w=q*sin(phi);
  double j=rho*g*(w-v),E=alpha*g*(1.-v*w)-om*j;
  double ae=a2*E*E,Q=r*r*mu2,K=Q+j*j,A=ae-K,B=sq(a*E+j)+Q,C=2.*a2*Q;
  double y=0.,dy=sqrt(Q),dx=-sqrt(D)*x*q*cos(phi);
  double h=p.pitch/sqrt(K+ae+.4),age=0.;
  auto &count=data.counts[i];
  int type=3,n=0;
  for(;n<8192;n++){
    // 4th order RKN step in Mino time. Simpson quadrature for t.
    double h2=h*h,f0=fall(x,A,B,C),b0=lat(y,A,ae);
    double xm=x+.5*h*dx+.125*h2*f0,ym=y+.5*h*dy+.125*h2*b0;
    double f1=fall(xm,A,B,C),b1=lat(ym,A,ae);
    double xn=x+h*dx+h2*(f0+2.*f1)/6.,yn=y+h*dy+h2*(b0+2.*b1)/6.;
    double f2=fall(x+h*dx+.5*h2*f1,A,B,C),b2=lat(y+h*dy+.5*h2*b1,A,ae);
    double dnx=dx+h*(f0+4*f1+f2)/6.,dny=dy+h*(b0+4*b1+b2)/6.;
    if(y*yn<=0. && n){
      // Cubic Hermite zero on the final interval before any horizon test.
      double u=y/(y-yn),e=u*(1.-u);
      u+=e*((1.-2.*u)*(y-yn)+h*((1.-u)*dy-u*dny))/(y-yn);
      u=fmin(1.,fmax(0.,u)); e=u*(1.-u);
      double z=x+(xn-x)*u+e*((1.-2.*u)*(x-xn)+h*((1.-u)*dx-u*dnx));
      if(z<=1./isco&&z>0.&&z>=exp(-span)/isco){
        if(z<1e-8)break;
        double f=z*sqrt(z),rest=sqrt(1.-3.*z+2.*a*f)/(1.+a*f);
        double shift=rest/(E+j*f/(1.+a*f));
        if(!(shift>0.&&shift<80.))break;
        double weight=sq(shift*shift);
        double uv=log(1./(z*isco))*p.n/span-.5;
        int cell=int(floor(uv)),left=cell<0?0:cell,right=cell+1>=p.n?p.n-1:cell+1;
        double part=uv-cell;
        auto row=data.matrix+size_t(i)*p.n;
        contribute(row[left],weight*(1.-part),mu2,shift);
        contribute(row[right],weight*part,mu2,shift);
        double half=.5*h*u;
        double ct=age+(h*u/6.)*(dilation(x,y,E,j)+
          4.*dilation(x+half*(dx+.5*half*f0),y+half*(dy+.5*half*b0),E,j)+dilation(z,0.,E,j));
        double bounce=ct*nt/window;
        // Response to an impulsive flash at the engine's extraction ring.
        if(bounce>0.&&bounce<nt){
          int k=int(bounce);auto table=data.delay+size_t(i)*nt;
          double val=weight*exp(-.5*sq((1./z-1.55)/.19));
          add(table+k,val*(1.-(bounce-k)));
          if(k+1<nt)add(table+k+1,val*(bounce-k));
        }
        type=0;break;
      }
    }
    if(xn>=1./rh){type=1;break;}
    if(xn<=exp(-span)/isco && dnx<=0.){type=2;break;}
    age+=(h/6.)*(dilation(x,y,E,j)+4.*dilation(xm,ym,E,j)+dilation(xn,yn,E,j));
    x=xn;y=yn;dx=dnx;dy=dny;
  }
  if(type==0)add(&count.arrived,1.);
  if(type==1)add(&count.lost,1.);
  if(type==2)add(&count.escaped,1.);
  if(type==3)add(&count.timeout,1.);
  add(&count.steps,n+1.);
}
#ifdef GPU
__global__ void receive(Parameters p,Sky data,int begin,int end){
  int i=blockIdx.y;
  int k=blockIdx.x*blockDim.x+threadIdx.x;
  int s=k/p.k+begin,t=k%p.k;
  if(s<end)trace(p,data,i,s,t);
}
template<typename T>T* allocate(size_t n){
  T *where=nullptr;TEST(cudaMalloc(&where,n*sizeof(T)));TEST(cudaMemset(where,0,n*sizeof(T)));return where;
}
template<typename T>void fetch(std::vector<T>& host,T* device){
  TEST(cudaMemcpy(host.data(),device,host.size()*sizeof(T),cudaMemcpyDeviceToHost));TEST(cudaFree(device));
}
#endif
int main(int argc,char **argv){
  if(argc<6)throw std::runtime_error("returning out.raw radial mu phi pitch [batch_mu] [seed]");
  Parameters p={atoi(argv[2]),atoi(argv[3]),atoi(argv[4]),argc>7?unsigned(atoi(argv[7])):278012u,atof(argv[5])};
  int batch=argc>6?atoi(argv[6]):64;
  if(p.n<4||p.m<1||p.k<2||batch<1||p.pitch<.003||p.pitch>.25)throw std::runtime_error("invalid bake dimensions");
  setvbuf(stdout,NULL,_IOLBF,0);
  auto start=std::chrono::steady_clock::now();
  auto clock=[&](){return std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();};
  std::vector<Bin>matrix(size_t(p.n)*p.n);
  std::vector<double>delay(size_t(p.n)*nt);
  std::vector<Counts>counts(p.n);
  double rays=double(p.n)*p.m*p.k;
#ifdef GPU
  Sky data{allocate<Bin>(matrix.size()),allocate<double>(delay.size()),allocate<Counts>(p.n)};
  cudaDeviceProp info;TEST(cudaGetDeviceProperties(&info,0));printf("%s double precision\n",info.name);
#else
  Sky data{matrix.data(),delay.data(),counts.data()};
#endif
  for(int i=0;i<p.m;i+=batch){
    int end=std::min(p.m,i+batch);
#ifdef GPU
    receive<<<dim3(((end-i)*p.k+255)/256,p.n),256>>>(p,data,i,end);
    TEST(cudaGetLastError());TEST(cudaDeviceSynchronize());
#else
#pragma omp parallel for schedule(dynamic)
    for(int r=0;r<p.n;r++)for(int s=i;s<end;s++)for(int t=0;t<p.k;t++)trace(p,data,r,s,t);
#endif
    printf("returning %i/%i: %.0f rays in %.2fs\n",end,p.m,rays*end/p.m,clock());
  }
#ifdef GPU
  fetch(matrix,data.matrix);fetch(delay,data.delay);fetch(counts,data.counts);
#endif
  FILE *fp=fopen(argv[1],"wb");
  if(!fp)throw std::runtime_error("cannot write transfer");
  int dims[]={p.n,nt,p.m,p.k};double meta[]={window,span,isco,p.pitch};
  fwrite(dims,sizeof(int),4,fp);fwrite(meta,sizeof(double),4,fp);
  fwrite(matrix.data(),sizeof(Bin),matrix.size(),fp);
  fwrite(delay.data(),sizeof(double),delay.size(),fp);
  fwrite(counts.data(),sizeof(Counts),counts.size(),fp);
  if(fclose(fp))throw std::runtime_error("cannot finish transfer");
  double hit=0,lost=0,escape=0,bad=0,steps=0;
  for(auto s:counts){hit+=s.arrived;lost+=s.lost;escape+=s.escaped;bad+=s.timeout;steps+=s.steps;}
  printf("rays %.0f, returned %.0f, captured %.0f, escaped %.0f, invalid %.0f, steps %.0f (%.1f per ray), %.3fs\n",
         rays,hit,lost,escape,bad,steps,steps/rays,clock());
  return hit+lost+bad+escape!=rays||bad>1.e-6*rays;
}
