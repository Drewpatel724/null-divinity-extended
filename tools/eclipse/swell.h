// One stratified photon per incoming subcell. Same equations and launch
// sequence on the CPU and GPU. A receiving cell integrates a tent in X,Z.
// Heights and slopes occupy three periodic, row-major planes.
#if defined(__CUDACC__) || defined(__CUDACC_RTC__)
# define LOCAL __device__ __forceinline__
# define KERNEL extern "C" __global__
LOCAL void deposit(float *dst, float value) { atomicAdd(dst,value); }
#else
# include <cmath>
# define LOCAL inline
# define KERNEL extern "C"
LOCAL void deposit(float *dst, float value) { *dst += value; }
#endif

LOCAL unsigned scramble(unsigned v){
  v ^= v>>16; v *= 0x7feb352dU; v ^= v>>15; v *= 0x846ca68bU;
  return v ^ (v>>16);
}
LOCAL float sample01(unsigned v){
  return (float(scramble(v)>>9)+.5f)*1.1920928955078125e-7f;
}
LOCAL float plane(const float *field,int n,int i,int j,float x,float z){
  int k=(i+1)%n, l=(j+1)%n;
  float p=field[j*n+i],q=field[l*n+i];
  p+=x*(field[j*n+k]-p);
  q+=x*(field[l*n+k]-q);
  return p+z*(q-p);
}

LOCAL void photon(int id,const float *field,float *counts,int n,int m,int side,
                  float scale,float depth,float eta,float extinction,float radius,
                  float jitter,unsigned seed,float sx,float sy,float sz,float base){
  // Uniform area strata on the horizontal water plane. Projecting the
  // incident flux onto the actual surface supplies the cosine/Jacobian.
  const unsigned key=unsigned(id)^seed;
  const float u=(float(id%side)+.5f+jitter*(sample01(key)-.5f))/float(side);
  const float v=(float(id/side)+.5f+jitter*(sample01(key^0xfd826815u)-.5f))/float(side);
  int i=int(u*n)%n, j=int(v*n)%n;
  float a=u*n-floorf(u*n), b=v*n-floorf(v*n);
  float h=plane(field,n,i,j,a,b);
  float x=plane(field+n*n,n,i,j,a,b);
  float z=plane(field+2*n*n,n,i,j,a,b);

  // Uniform solid angle on the stellar disc. The two unit tangents
  // (sz,0,-sx)/l and (-sx*sy/l,l,-sz*sy/l) are perpendicular to S.
  float sX=sx,sY=sy,sZ=sz;
  if(radius>0.f){
    float az=6.283185307179586f*sample01(key^0x60b470afu);
    float t=2.f*radius*sample01(key^0x7ba5497du);
    float radial=sqrtf(t*(2.f-t)),sl=radial*sinf(az),cl=radial*cosf(az);
    float length=sqrtf(sx*sx+sz*sz);
    sX=sx*(1.f-t)+(sz*cl-sx*sy*sl)/length;
    sY=sy*(1.f-t)+length*sl;
    sZ=sz*(1.f-t)-(sx*cl+sz*sy*sl)/length;
  }
  const float projected=sY-sX*x-sZ*z;
  if(projected<=0.f)return;
  // Normal into the air N = (-x,1,-z)/norm, incident ray -S.
  const float norm=1.f/sqrtf(1.f+x*x+z*z);
  const float ci=projected*norm,ct=sqrtf(1.f-eta*eta*(1.f-ci*ci));
  const float bend=(eta*ci-ct)*norm;
  const float distance=(depth+h)/(eta*sY-bend);
  const float rs=(eta*ci-ct)/(eta*ci+ct);
  const float rp=(ci-eta*ct)/(ci+eta*ct);
  const float transmission=1.f-.5f*(rs*rs+rp*rp);
  // base is flat, central-ray flux per unit horizontal area.
  const float energy=(projected/base)*transmission*expf(-extinction*distance);
  const float X=(u+(-eta*sX-bend*x)*(distance/scale))*m-.5f;
  const float Z=(v+(-eta*sZ-bend*z)*(distance/scale))*m-.5f;
  int ix=int(floorf(X)), iz=int(floorf(Z));
  const float fx=X-ix, fz=Z-iz;
  ix=(ix%m+m)%m; iz=(iz%m+m)%m;
  int r=(ix+1)%m, s=(iz+1)%m;
  deposit(counts+iz*m+ix,energy*(1.f-fx)*(1.f-fz));
  deposit(counts+iz*m+r,energy*fx*(1.f-fz));
  deposit(counts+s*m+ix,energy*(1.f-fx)*fz);
  deposit(counts+s*m+r,energy*fx*fz);
}
KERNEL void illuminate(const float *field,float *counts,int n,int m,int side,
                       float scale,float depth,float eta,float extinction,float radius,
                       float jitter,unsigned seed,float sx,float sy,float sz,float base,
                       int start,int count){
#if defined(__CUDACC__) || defined(__CUDACC_RTC__)
  int k=blockIdx.x*blockDim.x+threadIdx.x;
  if(k>=count)return;
#else
  for(int k=0;k<count;++k)
#endif
  photon(start+k,field,counts,n,m,side,scale,depth,eta,extinction,radius,
         jitter,seed,sx,sy,sz,base);
}
