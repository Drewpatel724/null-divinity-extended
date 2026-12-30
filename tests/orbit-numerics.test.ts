import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import {clock,roundTrip} from '../src/voyage/penumbra/circuit'
import {LIGHT,MASS,longitude} from '../src/voyage/penumbra/orbit'

// Independent 80-decimal-digit quadrature, rounded here to binary64.
// See tools/eclipse/circuit.md for the solver and units. p is the outer
// turning radius, b is L/E and t is coordinate time in GM/c³.
const a=.998,R=11.5,scale=300/395
const rays=[
  {sign:1,name:'prograde',p:2.049568371469377,b:3.051481196367148,t:42.97927440983581},
  {sign:-1,name:'retrograde',p:4.174290848604686,b:-7.010922921120801,t:56.05834484568473}
] as const

function near(label:string,actual:number,expected:number,tolerance:number){
  assert.ok(Math.abs(actual-expected)<tolerance,`${label} differed by ${actual-expected}`)
}
function metric(r:number){
  const f=2/r-1,g=-2*a/r,h=r*r+a*a*(1+2/r)
  return {f,g,h,D:g*g-f*h}
}

// Invert the equatorial t,φ block of the metric with k_t=-1, k_φ=b.
// Start with b and recover the outer root of r³+(a²-b²)r+2(b-a)².
// x from -1 to 1 covers both legs continuously. The factor r-p in
// the squared radial velocity cancels the zero in dr/dx at x=0.
function quadrature(b:number){
  const k=Math.sqrt((b*b-a*a)/3)
  const p=2*k*Math.cos(Math.acos(-((b-a)**2)/k**3)/3)
  function rates(x:number){
    const r=p+(R-p)*x*x,{f,g,h,D}=metric(r)
    const Q=r*r+r*p+p*p+a*a-b*b
    const w=2*Math.sqrt((R-p)*r**3/Q)/D
    return {r,u:x*Math.sqrt((R-p)*r*Q),dt:(h+g*b)*w,dphi:-(g+f*b)*w}
  }
  const intervals=4096,dx=2/intervals,points=[]
  let t=0,phi=0,lo=rates(-1)
  for(let i=0;i<=intervals;i+=2){
    if(i%(intervals/64)===0)points.push({t,phi,r:lo.r,u:lo.u})
    if(i===intervals)break
    const mid=rates((i+1)*dx-1),hi=rates((i+2)*dx-1)
    t+=(lo.dt+4*mid.dt+hi.dt)*dx/3
    phi+=(lo.dphi+4*mid.dphi+hi.dphi)*dx/3
    lo=hi
  }
  return points
}

for(const ref of rays){
  test(`The ${ref.name} circuit agrees with radial quadrature through its turning point`,()=>{
    const path=roundTrip(ref.sign),angle=ref.sign*2*Math.PI
    const points=quadrature(ref.b)
    near('outer root',points[32].r,ref.p,1e-12)
    near('integrated longitude',points.at(-1)!.phi,angle,2e-12)
    near('integrated flight time',points.at(-1)!.t,ref.t,2e-12)
    assert.equal(path.body.m,0)
    assert.equal(path.body.E,1)
    near('axial angular momentum',path.body.L,ref.b,5e-9)
    near('winding',path.end.phi-longitude,angle,2e-9)
    near('time at receiver',path.duration,ref.t*scale,1e-8)
    for(const {r,phi,t,u} of points){
      const state=path.sample(t*scale)
      near('radius',state.r,r,8e-9)
      near('Mino radial derivative',state.u,u,2e-7)
      near('azimuth',state.phi-longitude,phi,2e-9)
      assert.equal(state.proper,0)
    }
    // Reintegrate the game's actual launch. A solver can make its own
    // endpoint error vanish even when the initial direction is biased.
    const arrived=quadrature(path.body.L).at(-1)!
    near('independent landing error in map metres',(arrived.phi-angle)*R*MASS,0,.00008)
    near('independent shot time',arrived.t*scale,path.duration,5e-8)
  })

  test(`The displayed ${ref.name} tangent is future-null and preserves the impact parameter`,()=>{
    const path=roundTrip(ref.sign),p=new Vector3(),v=new Vector3()
    for(let i=0;i<=1024;i++){
      const t=path.duration*i/1024
      path.at(t,p)
      path.velocity(t,v)
      const d=p.length(),r=d/MASS
      const {f,g,h,D}=metric(r)
      const dr=p.dot(v)/(d*LIGHT),omega=(p.z*v.x-p.x*v.z)/(d*r*LIGHT)
      assert.equal(p.y,0)
      assert.equal(v.y,0)
      assert.ok(r>2&&-f-g*omega>0&&omega*ref.sign>0)
      near('null norm with dt=1',f+2*g*omega+h*omega*omega+r*r/D*dr*dr,0,6e-10)
      near('tangent L/E',(g+h*omega)/(-f-g*omega),path.body.L,1e-12)
    }
  })
}

test('One stationary receiver measures the two returns on the same clock',()=>{
  const difference=roundTrip(-1).duration-roundTrip(1).duration
  near('coordinate gap in M',difference/scale,13.079070435848918,2e-8)
  near('coordinate gap in playback seconds',difference,9.933471217100445,2e-8)
  near('receiver rate',clock,Math.sqrt(-metric(R).f),1e-14)
  near('receiver gap in proper seconds',difference*clock,9.028465029147238,2e-8)
})
