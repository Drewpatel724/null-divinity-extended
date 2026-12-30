// Daylight at sea level on the home of the refugees. Same integrator on
// CPU and GPU. Distances in kilometres. Output is fourth-root linear RGB.
// g++ -O3 -fopenmp -ffast-math tools/voyager/air.cpp -o /tmp/air
// nvcc -x cu -O3 --use_fast_math -DGPU tools/voyager/air.cpp -o /tmp/air
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <chrono>
#ifdef GPU
#include <cuda_runtime.h>
#define DEV __device__ __forceinline__
#define OK(e) if((e)!=cudaSuccess){std::fprintf(stderr,"CUDA failure at %d\n",__LINE__);std::exit(1);}
#else
#define DEV inline
#endif

constexpr float R=6371.f,H=6481.f,pi=3.14159265359f,omega=.042f;
struct Depth{
  float air,dust,ozone;
};
DEV float sat(float x){return fminf(1.f,fmaxf(x,0.f));}
DEV Depth densities(float h){
  return {expf(-h/7.99f),expf(-h/1.37f),sat(1.f-fabsf(h-25.f)/15.f)};
}
DEV void advance(Depth &a,Depth q,float s){
  a.air+=q.air*s;a.dust+=q.dust*s;a.ozone+=q.ozone*s;
}
DEV float extent(float r2,float b){return sqrtf(b*b+(H*H-r2))-b;}
DEV float trans(Depth q,float ray,float ozone){
  return expf(-q.air*ray-q.dust*.00575f-q.ozone*ozone);
}
DEV void pixel(int idx,int w,int h,int m,int n,unsigned char* rgb){
  const int row=idx/(8*w),col=idx%(8*w);
  const int frame=col/w+8*(row/h);
  const float u=float(col%w)/(w-1),v=float(row%h)/(h-1);
  const float angle=pi*u*u;
  const float y=v*v;
  const float t=frame<=35?-.125f+float(frame)*(.305f/35.f):.18f+(frame-35)*(.33f/12.f);
  const float e=t/sqrtf(1+t*t);
  const float mu=y*e+sqrtf(fmaxf(0.f,1.f-y*y)*(1.f-e*e))*cosf(angle);
  const float g=.79f;
  const float phR=.0596831f*(1.f+mu*mu);
  const float phM=.1193662f*(1.f-g*g)*(1.f+mu*mu)/((2.f+g*g)*powf(1.f+g*g-2*g*mu,1.5f));
  const float r=R+.012f;
  const float dist=extent(r*r,r*y);
  const float beta[3]={.005802f,.013558f,.0331f},o3[3]={.00065f,.001881f,.000085f};
  float sums[3]={0,0,0};
  Depth view{0,0,0};
  float prev=0;
  for(int j=0;j<m;++j){
    // A quadratic sample schedule retains the near-ground aerosols.
    float a=float(j+1)/m,edge=dist*a*a,ds=edge-prev,d=(prev+edge)*.5f;
    prev=edge;
    float r2=r*r+2*r*d*y+d*d;
    float radius=sqrtf(r2);
    Depth q=densities(radius-R);
    advance(view,q,ds*.5f);
    float b=r*e+d*mu;
    float horizon=b/radius+sqrtf(fmaxf(0.f,1.f-(R*R)/r2));
    float cover=sat(.5f+.5f*horizon/omega);
    cover=cover*cover*(3.f-2.f*cover);
    if(cover>0.f){
      // Integrate towards the visible centroid of the extended stellar disc.
      b+=radius*omega*(1.f-cover);
      float len=extent(r2,b);
      Depth sun{0,0,0};
      float start=0;
      for(int k=0;k<n;++k){
        float x=float(k+1)/n;
        float end=len*x*x;
        float l=.5f*(end+start),s2=r2+l*(2.f*b+l);
        advance(sun,densities(fmaxf(0.f,sqrtf(s2)-R)),end-start);
        start=end;
      }
      Depth total=view;
      advance(total,sun,1.f);
      for(int c=0;c<3;++c){
        float scatter=phR*beta[c]*q.air+phM*.0049f*q.dust;
        sums[c]+=cover*scatter*trans(total,beta[c],o3[c])*ds;
      }
    }
    advance(view,q,ds*.5f);
  }
  const float solar[3]={28.f,25.8f,24.f};
  for(int c=0;c<3;++c){
    float intensity=sums[c]*solar[c];
    rgb[idx*3+c]=(unsigned char)(255.f*sat(sqrtf(sqrtf(fmaxf(0.f,intensity/12.f))))+.5f);
  }
}
#ifdef GPU
__global__ void scatter(int w,int h,int m,int n,unsigned char* out){
  int i=blockIdx.x*blockDim.x+threadIdx.x;
  if(i<48*w*h)pixel(i,w,h,m,n,out);
}
#endif
int main(int argc,char** argv){
  int w=argc>1?atoi(argv[1]):128,h=w/2,m=argc>2?atoi(argv[2]):38,n=argc>3?atoi(argv[3]):18;
  if(w<8||w>2048||m<1||n<1)return 1;
  auto begin=std::chrono::steady_clock::now();
  int count=48*w*h;
  auto rgb=new unsigned char[count*3];
#ifdef GPU
  unsigned char* device;
  OK(cudaMalloc(&device,count*3));
  scatter<<<(count+255)/256,256>>>(w,h,m,n,device);
  OK(cudaDeviceSynchronize());
  OK(cudaMemcpy(rgb,device,count*3,cudaMemcpyDeviceToHost));
  OK(cudaFree(device));
#else
  #pragma omp parallel for schedule(dynamic,128)
  for(int i=0;i<count;++i)pixel(i,w,h,m,n,rgb);
#endif
  auto elapsed=std::chrono::duration<double>(std::chrono::steady_clock::now()-begin);
  auto file=std::fopen(argc>4?argv[4]:"air.ppm","wb");
  if(!file)return 1;
  std::fprintf(file,"P6\n%d %d\n255\n",w*8,h*6);
  std::fwrite(rgb,3,count,file);
  std::fclose(file);delete[] rgb;
  std::printf("{\"directions\": %d, \"stellar_positions\":48, \"view_steps\":%d, \"light_steps\":%d, \"elapsed_s\": %.5f}\n",count,m,n,elapsed.count());
}
