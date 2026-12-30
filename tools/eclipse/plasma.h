// Local operations between cuFFT / pocketfft batches. Compile as C++ for
// the CPU reference and pass this file unmodified to CuPy RawModule on CUDA.
#if defined(__CUDACC__) || defined(__CUDACC_RTC__)
#define DEVICE __device__ __forceinline__
#define KERNEL extern "C" __global__ void
#define EACH(count) for (int i=blockIdx.x*blockDim.x+threadIdx.x; i<count; i+=gridDim.x*blockDim.x)
#else
#include <cmath>
#define DEVICE inline
#define KERNEL extern "C" void
#define EACH(count) _Pragma("omp parallel for schedule(static)") for(int i=0; i<count; ++i)
#endif

// NumPy and CuPy complex64 storage order, real component first.
struct Mode { float x,y; };
DEVICE Mode operator+(Mode a,Mode b){ return {a.x+b.x,a.y+b.y}; }
DEVICE Mode operator-(Mode a,Mode b){ return {a.x-b.x,a.y-b.y}; }
DEVICE Mode operator*(float k,Mode a){ return {k*a.x,k*a.y}; }
DEVICE Mode times_i(Mode a){ return {-a.y,a.x}; }

// Real FFT layout: x non-negative, y signed, input is [omega,A,q,H].
// psi solves -laplacian psi = omega. Velocity is (psi_y,-psi_x);
// the magnetic field has the same representation plus the mean guide.
KERNEL expand(const Mode *state, Mode *m, int n){
    int w=n/2+1, s=n*w;
    EACH(s){
        int x=i%w, y=i/w;
        if(y>=n/2)y-=n;
        float k2=float(x*x+y*y);
        Mode omega=state[i], a=state[i+s], q=state[i+2*s], heat=state[i+3*s];
        Mode psi=(i==0 ? 0.f:1.f/k2)*omega;
        Mode ip=times_i(psi), ia=times_i(a);
        m[i]=y*ip;
        m[i+s]=(-x)*ip;
        m[i+2*s]=y*ia;
        m[i+3*s]=(-x)*ia;
        m[i+4*s]=omega;
        m[i+5*s]=k2*a;
        m[i+6*s]=x*times_i(q);
        m[i+7*s]=y*times_i(q);
        m[i+8*s]=x*times_i(heat);
        m[i+9*s]=y*times_i(heat);
        // 2 S_xx, 2 S_xy for the local viscous power.
        m[i+10*s]=(-2*x*y)*psi;
        m[i+11*s]=(x*x-y*y)*psi;
    }
}

// Overwrite the first five planes in place. Momentum curl in conservation
// form, ideal EMF, an advected loading tracer and a cooling heat reservoir.
KERNEL products(float *v, int s, float guide, float nu, float eta, int measure){
    EACH(s){
        float ux=v[i],uy=v[i+s],bx=v[i+2*s]+guide,by=v[i+3*s];
        float omega=v[i+4*s], j=v[i+5*s];
        float a=v[i+10*s], b=v[i+11*s];
        v[i]=ux*omega-bx*j;
        v[i+s]=uy*omega-by*j;
        v[i+2*s]=ux*by-uy*bx;
        v[i+3*s]=-ux*v[i+6*s]-uy*v[i+7*s];
        v[i+4*s]=eta*j*j+nu*(a*a+b*b)-ux*v[i+8*s]-uy*v[i+9*s];
        if(measure){
            // max(|u+B|^2, |u-B|^2) without a per-cell square root.
            v[i+5*s]=ux*ux+uy*uy+bx*bx+by*by+2.f*fabsf(ux*bx+uy*by);
        }
    }
}

// Kutta RK3 on exp(-Lt) y, L the diagonal diffusion and cooling operator.
// Both non-autonomous half-step and full-step factors decay. Store the
// partial sum to avoid materializing three full derivative arrays.
KERNEL advance(Mode *state, Mode *stage, Mode *sum, const Mode *rhs,
        int n, int pass, float dt, float nu, float eta, float kappa, float chi, float cooling){
    int w=n/2+1,s=n*w;
    EACH(s){
        int x=i%w,y=i/w;
        if(y>=n/2)y-=n;
        int k2=x*x+y*y;
        // Strict radial 2/3 truncation. Neither inputs nor stage outputs
        // retain a mode at the quadratic aliasing boundary.
        bool retained=9*k2<n*n;
        Mode curl=times_i((-x)*rhs[i]-y*rhs[i+s]);
        // A vanishing spectral viscosity absorbs trailing waves in
        // unresolved sheets. Relative to nu it falls as (k/K)^12,
        // below 0.25 percent at half the cutoff. This numerical sink
        // is excluded from the resolved heat production above.
        float q=9.f*k2/float(n*n), q3=q*q*q;
        float sponge=10.f*nu*q3*q3;
        for(int j=0;j<4;j++){
            int p=i+j*s;
            if(!retained || (i==0 && j!=3)){
                (pass==2 ? state:stage)[p]={0.f,0.f};
                continue;
            }
            Mode h=dt*(j==0?curl:rhs[p+s]);
            if(pass==2){
                state[p]=sum[p]+(1.f/6.f)*h;
                continue;
            }
            float rate=k2*(sponge+(j==0?nu:j==1?eta:j==2?kappa:chi))+(j==3?cooling:0.f);
            float e=expf(-.5f*dt*rate);
            Mode q=state[p];
            if(pass==0){
                stage[p]=e*(q+.5f*h);
                sum[p]=(e*e)*(q+(1.f/6.f)*h);
            }else{
                stage[p]=(3.f*e*e)*q+(2.f*e)*(h-stage[p]);
                sum[p]=sum[p]+((2.f/3.f)*e)*h;
            }
        }
    }
}
