// Individual flight paths of atomised spray inside the inverted sea.
// One path per thread, 32 states over a life of 1/.248 s. The surface
// solver in the game adds the evolving local discharge and crest height.
// g++ -std=c++17 -O3 -fopenmp drops.cpp -o drops
// nvcc -x cu -DGPU -std=c++17 -O3 --use_fast_math drops.cpp -o drops
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <cstdint>
#ifdef GPU
#include <cuda_runtime.h>
#define RUN __device__
#define OK(e) do{auto q=(e);if(q!=cudaSuccess){fprintf(stderr,"%s (%d)\n",cudaGetErrorString(q),__LINE__);exit(1);}}while(0)
#else
#define RUN
#endif
constexpr int N=4096,W=1024,H=128,K=32;
struct V{
 float x,y,z;
 RUN V operator+(V v) const{return {x+v.x,y+v.y,z+v.z};}
 RUN V operator-(V v) const{return {x-v.x,y-v.y,z-v.z};}
 RUN V operator*(float k) const{return {x*k,y*k,z*k};}
 RUN float norm()const{return sqrtf(x*x+y*y+z*z);}
};
RUN float rnd(unsigned &seed){
 seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;
 return float(seed&0xffffffu)*(1.f/8388608.f)-1.f;
}
RUN unsigned char store(float n){
 return (unsigned char)floorf(.5f+255.f*fminf(1.f,fmaxf(0.f,n)));
}
RUN V force(V p,V v,float time,V offset,float mass){
 // Three advecting, mutually perpendicular counter-rotating eddies.
 // Each wind component is independent of its own axis, hence div U = 0.
 V at=(p+offset)*.066f;
 V U={5.3f+7.74f*sinf(at.z+time*.57f)+4.f*cosf(at.y*1.51f-time),
      5.1f*sinf(at.x-1.36f*time)+7.1f*cosf(at.z*.87f+.67f*time),
      11.f+4.7f*cosf(at.x+time)+8.32f*sinf(at.y*1.47f+time*.44f)};
 V r=U-v;
 return r*(mass*r.norm())+V{0,-8.24f,0};
}
RUN void motion(int k,int subdiv,unsigned char* pixels){
 unsigned seed=(k+1u)*0x9E3779B1u;
 const V domain={174.f*rnd(seed),57.f*rnd(seed),91.f*rnd(seed)};
 const float fine=.5f+.5f*rnd(seed);
 V p={0,0,0},v={13.2f*rnd(seed),7.26f+14.87f*rnd(seed),16.14f+8.f*rnd(seed)};
 const float drag=.004f+.057f*fine*fine;
 const float step=1.f/(.248f*(K-1)*subdiv);
 for(int i=0;i<K;i++){
   unsigned char* out=pixels+3*(k*K+i);
   out[0]=store(.5f+p.x/156.f);
   out[1]=store(.59f+p.y/202.f);
   out[2]=store(.13f+p.z/119.f);
   if(i==K-1)break;
   for(int j=0;j<subdiv;j++){
     float t=(i*subdiv+j)*step;
     V mid=v+force(p,v,t,domain,drag)*(.5f*step);
     v=v+force(p+v*(.5f*step),mid,t+.5f*step,domain,drag)*step;
     p=p+mid*step;
   }
 }
}
#ifdef GPU
__global__ void solve(int s,unsigned char* rgb){
 int i=blockIdx.x*blockDim.x+threadIdx.x;
 if(i<N)motion(i,s,rgb);
}
#endif
int main(int argc,char** argv){
 auto begin=std::chrono::steady_clock::now();
 const int subdiv=argc>1?std::max(1,std::atoi(argv[1])):6;
 constexpr int bytes=W*H*3;
 unsigned char* rgb=new unsigned char[bytes];
#ifdef GPU
 unsigned char* dev;
 OK(cudaMalloc(&dev,bytes));
 solve<<<(N+127)/128,128>>>(subdiv,dev);
 OK(cudaDeviceSynchronize());
 OK(cudaMemcpy(rgb,dev,bytes,cudaMemcpyDeviceToHost));
 OK(cudaFree(dev));
#else
 #pragma omp parallel for
 for(int i=0;i<N;i++)motion(i,subdiv,rgb);
#endif
 int saturated=0;
 for(int i=0;i<bytes;i++)saturated+=rgb[i]==0||rgb[i]==255;
 FILE* fp=fopen(argc>2?argv[2]:"drops.ppm","wb");
 if(!fp)return 1;
 std::fprintf(fp,"P6\n%d %d\n255\n",W,H);
 size_t wrote=std::fwrite(rgb,1,bytes,fp);
 std::fclose(fp);delete[] rgb;
 auto t=std::chrono::duration<double>(std::chrono::steady_clock::now()-begin);
 std::printf("{\"spray_paths\":%d,\"nodes\":%d,\"steps\":%d,\"clipped_components\":%d,\"elapsed_s\":%.5f}\n",N,K,N*(K-1)*subdiv,saturated,t.count());
 return wrote==bytes&&saturated<16?0:2;
}
