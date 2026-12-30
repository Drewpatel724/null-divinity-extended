// Visibility transfer, one cosine-weighted hemisphere per chamber vertex.
// Compile as either C++17/OpenMP or CUDA. There is no ray caster in the game.
// g++ -std=c++17 -O3 -fopenmp tools/voyager/cavity.cpp -o cavity
// nvcc -x cu -O3 -std=c++17 --use_fast_math -DGPU tools/voyager/cavity.cpp -o cavity
// cavity <directory containing Blender raw geometry> <file.mesh> [samples]
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <algorithm>
#include <array>
#include <vector>
#include <numeric>
#include <stdexcept>
#include <string>
#include <chrono>
#include <cstdint>
#ifdef GPU
#include <cuda_runtime.h>
#define HD __host__ __device__
#define OK(x) do{auto code=(x);if(code!=cudaSuccess)throw std::runtime_error(cudaGetErrorString(code));}while(0)
#else
#define HD
#endif

struct V{
  float x,y,z;
  HD float at(int k) const{return k==0?x:k==1?y:z;}
  HD V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  HD V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  HD V operator*(float b)const{return {x*b,y*b,z*b};}
  HD V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
  HD float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
  HD V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  HD V unit()const{return *this*(1.f/sqrtf(fmaxf(.0000001f,dot(*this))));}
  HD V lo(V p)const{return {fminf(x,p.x),fminf(y,p.y),fminf(z,p.z)};}
  HD V hi(V p)const{return {fmaxf(x,p.x),fmaxf(y,p.y),fmaxf(z,p.z)};}
  HD float min()const{return fminf(x,fminf(y,z));}
  HD float max()const{return fmaxf(x,fmaxf(y,z));}
  HD static float reciprocal(float v){return 1.f/(copysignf(fmaxf(fabsf(v),1e-9f),v));}
  HD V inv()const{return {reciprocal(x),reciprocal(y),reciprocal(z)};}
};
struct Vertex{V p,n;uint32_t finish;};
struct Triangle{
  V p,b,c;
  V centroid()const{return p+(b+c)*(1.f/3.f);}
  HD float distance(V o,V dir,float closest)const{
    V h=dir.cross(c);
    float det=b.dot(h);
    if(fabsf(det)<1.e-10f)return closest;
    V s=o-p;
    float inv=1.f/det, u=inv*s.dot(h);
    if(u<0.f||u>1.f)return closest;
    V q=s.cross(b);
    float v=inv*dir.dot(q);
    if(v<0.f||v+u>1.f)return closest;
    float t=inv*c.dot(q);
    return t>.00035f&&t<closest?t:closest;
  }
};
struct Bounds{
  V lo={512,512,512},hi={-512,-512,-512};
  void include(V p){lo=lo.lo(p);hi=hi.hi(p);}
  void include(Triangle t){include(t.p);include(t.p+t.b);include(t.p+t.c);}
  HD bool intersects(V o,V invDir,float maxLength)const{
    V a=(lo-o)*invDir,b=(hi-o)*invDir;
    return fmaxf(0.f,a.lo(b).max())<=fminf(maxLength,a.hi(b).min());
  }
};
// Pre-order, stackless binary BVH with escape links. No per-ray stack
// allocation, important at high sample counts on small graphics cards.
struct Node{Bounds box;int first,count,next;};
struct Scene{
  std::vector<Vertex> vertices;
  std::vector<Triangle> tris;
  std::vector<uint32_t> indices;
  std::vector<Node> tree;
  int partition(int a,int b){
    int i=tree.size();
    Node h{{},a,b-a,0};
    tree.push_back(h);
    for(int k=a;k<b;k++)h.box.include(tris[k]);
    if(b-a>5){
      V span=h.box.hi-h.box.lo;
      int j=span.max()==span.x?0:span.max()==span.y?1:2;
      int mid=(a+b)/2;
      std::nth_element(tris.begin()+a,tris.begin()+mid,tris.begin()+b,
        [j](auto t,auto q){return t.centroid().at(j)<q.centroid().at(j);});
      h.count=0;
      partition(a,mid);partition(mid,b);
    }
    h.next=tree.size();tree[i]=h;
    return i;
  }
  explicit Scene(std::string filename){
    auto f=fopen(filename.c_str(),"rb");
    uint32_t n,t;
    if(!f||fread(&n,4,1,f)!=1||fread(&t,4,1,f)!=1||n>65535||t>200000||!n||!t)
      throw std::runtime_error("Bad input");
    vertices.resize(n);indices.resize(t*3);
    if(fread(vertices.data(),sizeof(Vertex),n,f)!=n||fread(indices.data(),4,t*3,f)!=t*3)
      throw std::runtime_error("Truncated mesh");
    fclose(f);
    for(unsigned j=0;j<t*3;j+=3){
      V p=vertices.at(indices[j]).p;
      tris.push_back({p,vertices.at(indices[j+1]).p-p,vertices.at(indices[j+2]).p-p});
    }
    partition(0,t);
  }
};
HD unsigned scramble(unsigned n){
  n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;
  return n;
}
HD float compute(Vertex p,const Node* tree,const Triangle* triangles,int samples,unsigned k){
  V ref=fabsf(p.n.z)<.84f?V{0,0,1}:V{1,0,0};
  V x=ref.cross(p.n).unit(),y=p.n.cross(x);
  float total=0.f;
  float phase=float(scramble(k)&0xFFFF)*.000095873799f;
  V o=p.p+p.n*.00117f;
  const float reach=.418f;
  for(int r=0;r<samples;r++){
    float a=phase+2.39996323f*r;
    float rad=(r+.5f)/samples;
    V dir=(x*cosf(a)+y*sinf(a))*sqrtf(rad)+p.n*sqrtf(1.f-rad);
    V inv=dir.inv();
    float t=reach;
    for(int j=0;j<tree[0].next;){
      const Node& node=tree[j];
      if(!node.box.intersects(o,inv,t)){j=node.next;continue;}
      for(int i=0;i<node.count;i++)t=triangles[node.first+i].distance(o,dir,t);
      j++;
    }
    float q=t/reach;
    total+=q*(2.f-q);
  }
  return total/samples;
}

#ifdef GPU
__global__ void trace(const Vertex* v,const Node* nodes,const Triangle* tris,int samples,int n,float *out){
  int k=int(blockIdx.x*blockDim.x+threadIdx.x);
  if(k<n)out[k]=compute(v[k],nodes,tris,samples,k);
}
template<typename T> T* upload(const std::vector<T>& array){
  T* buf;auto bytes=sizeof(T)*array.size();
  OK(cudaMalloc(&buf,bytes));
  OK(cudaMemcpy(buf,array.data(),bytes,cudaMemcpyHostToDevice));
  return buf;
}
#endif
std::vector<float> bake(const Scene&s,int samples){
  const int n=int(s.vertices.size());
  std::vector<float> out(n);
#ifdef GPU
  Vertex* v=upload(s.vertices);
  Triangle* t=upload(s.tris);
  Node* nodes=upload(s.tree);
  float* visibility=upload(out);
  trace<<<(n+127)/128,128>>>(v,nodes,t,samples,n,visibility);
  OK(cudaDeviceSynchronize());
  OK(cudaMemcpy(out.data(),visibility,n*sizeof(float),cudaMemcpyDeviceToHost));
  OK(cudaFree(v));OK(cudaFree(nodes));OK(cudaFree(t));OK(cudaFree(visibility));
#else
  #pragma omp parallel for schedule(dynamic,64)
  for(int i=0;i<n;i++)out[i]=compute(s.vertices[i],s.tree.data(),s.tris.data(),samples,i);
#endif
  return out;
}
void save(FILE* f,const Scene&s,const std::vector<float>& shade){
  const uint32_t count[2]={uint32_t(s.vertices.size()),uint32_t(s.tris.size())};
  fwrite(count,4,2,f);
  for(unsigned j=0;j<count[0];j++){
    const auto& v=s.vertices[j];
    if(v.p.max()>1.5f||v.p.min()<-1.5f||v.finish>7||!std::isfinite(shade[j]))
      throw std::runtime_error("Out of range");
    for(float p : {v.p.x,v.p.y,v.p.z}){
      int16_t x=int16_t(std::round(p*21844.f));
      fwrite(&x,2,1,f);
    }
    // Octahedral normal, handedness-preserving at the folds.
    const auto a=v.n*(1.f/(fabsf(v.n.x)+fabsf(v.n.y)+fabsf(v.n.z)));
    float u=a.x,vv=a.y;
    if(a.z<0.f){
      u=copysignf(1.f-fabsf(a.y),a.x);
      vv=copysignf(1.f-fabsf(a.x),a.y);
    }
    const uint8_t opt[4]={uint8_t(std::round(127.f*u+127.f)),uint8_t(std::round(127.f*vv+127.f)),
                          uint8_t(v.finish),uint8_t(std::round(std::clamp(shade[j],0.f,1.f)*255.f))};
    fwrite(opt,1,sizeof(opt),f);
  }
  for(auto i : s.indices){uint16_t idx=uint16_t(i);fwrite(&idx,2,1,f);}
}
int main(int argc,char**argv){
  if(argc<3)return 1;
  auto begin=std::chrono::steady_clock::now();
  int samples=argc>3?std::max(1,std::atoi(argv[3])):64;
  FILE* f=fopen(argv[2],"wb");
  if(!f)return 2;
  const char *backend="cpu";
#ifdef GPU
  backend="cuda";
#endif
  fputs("ND01",f);
  for(const char* name : {"master","far"}){
    Scene s(std::string(argv[1])+"/"+name+".raw");
    auto vis=bake(s,samples);
    double elapsed=std::chrono::duration<double>(std::chrono::steady_clock::now()-begin).count();
    printf("{\"backend\":\"%s\",\"part\":\"%s\",\"samples\":%d,\"rays\":%lld,\"visibility\":%.6f,\"seconds\":%.4f}\n",
           backend,name,samples,static_cast<long long>(vis.size())*samples,
           std::accumulate(vis.begin(),vis.end(),0.0)/vis.size(),elapsed);
    save(f,s,vis);
  }
  if(fclose(f))return 3;
}
