import assert from 'node:assert/strict'
import {test} from 'node:test'
import {V,tau,rng} from '../src/math'
import {SPIN as a,horizon,second,MASS} from '../src/voyage/penumbra/orbit'
import {PhotonPath,photonCapture,photonLifetime,photonPoint,photonShore,tracePhoton} from '../src/voyage/penumbra/photon'

function near(actual:number,expected:number,tolerance:number){
  assert.ok(Math.abs(actual-expected)<tolerance,`${actual} differs from ${expected}`)
}

// Launch from r/M, cos θ, local radial, north, east and longitude.
type Launch=[number,number,number,number,number,number?]
function input(r:number,y:number,vr:number,vn:number,ve:number,phi=0){
  const s=Math.sqrt((1-y)*(1+y)),x=Math.sin(phi),z=Math.cos(phi)
  const radial=V(x*s,y,z*s),north=V(-x*y,s,-z*y),east=V(z,0,-x)
  const d=V().addScaledVector(radial,vr).addScaledVector(north,vn).addScaledVector(east,ve)
  return [radial.multiplyScalar(r*MASS),d.normalize()] as const
}

// Independent geodesic. Use covariant momenta and derivatives of the
// Boyer–Lindquist metric in coordinate time. No inverse-radius variable,
// Carter separation, Taylor coefficients or split azimuth.
function metric(r:number,theta:number){
  const s=Math.sin(theta),S=r*r+a*a*Math.cos(theta)**2,D=r*r+a*a-2*r,F=2*r/S
  const G=-a*F*s*s,H=(r*r+a*a*(1+F*s*s))*s*s
  return {s,S,D,F,G,H,lapse:Math.sqrt(G*G/H+1-F)}
}
function reference(v:Launch){
  const [r0,y0,vr,vn,ve,phi=0]=v,theta0=Math.acos(y0)
  const {s,S,D,F,G,H,lapse}=metric(r0,theta0)
  const abs=Math.hypot(vr,vn,ve)
  const T=1/lapse,W=ve/(abs*Math.sqrt(H))-G*T/H
  const E=-((F-1)*T+G*W),L=G*T+H*W
  const state=[r0,theta0,phi,Math.sqrt(S/D)*vr/abs,-Math.sqrt(S)*vn/abs]
  const Q=state[4]**2+y0**2*(L*L/(s*s)-a*a*E*E)
  function rates([r,theta,,pr,pt]:number[]){
    const {s,S,D,F,G,H}=metric(r,theta),det=(F-1)*H-G*G
    const dt=(-E*H-G*L)/det,wp=(E*G+(F-1)*L)/det
    const dr=pr*D/S,dtheta=pt/S
    function force(fr:number,deltaS:number,deltaD:number,ds2:number){
      const df=(2*fr-F*deltaS)/S
      const dg=-a*(df*s*s+F*ds2)
      const dh=(2*r*fr+a*a*df*s*s)*s*s+(r*r+a*a*(1+2*F*s*s))*ds2
      const drr=(deltaS-S*deltaD/D)/D
      return .5*(df*dt*dt+2*dg*dt*wp+dh*wp*wp+drr*dr*dr+deltaS*dtheta*dtheta)
    }
    const ds2=2*s*Math.cos(theta)
    return [dr/dt,dtheta/dt,wp/dt,force(1,2*r,2*r-2,0)/dt,force(0,-a*a*ds2,0,ds2)/dt]
  }
  let time=0
  function at(t:number,step=.004){
    const n=Math.ceil((t/second-time)/step),h=(t/second-time)/n
    const add=(k:number[],f:number)=>state.map((v,i)=>v+h*f*k[i])
    for(let i=0;i<n;i++){
      const k1=rates(state),k2=rates(add(k1,.5)),k3=rates(add(k2,.5)),k4=rates(add(k3,1))
      for(let j=0;j<5;j++)state[j]+=h*(k1[j]+2*k2[j]+2*k3[j]+k4[j])/6
    }
    time=t/second
    const [r,theta,q]=state,{s,G,H,lapse}=metric(r,theta)
    const p=V(Math.sin(q)*s,Math.cos(theta),Math.cos(q)*s).multiplyScalar(r*MASS)
    return {p,r,turns:(q-phi)/tau,shift:(E+G*L/H)/lapse}
  }
  return {E,L,Q,at}
}
const r0=1.42,ve=-r0*Math.sqrt(r0*r0-2*r0+a*a)/(2*a)
const rays:Launch[]=[
  [11.5,.53,-1,-.4,.6,-2.78],
  [6,-.32,-1,.3,-1.39,-.65],
  [2,.1,-1,-.2,1,.54],
  [1.15,.68,0,0,-1,3.1],
  [r0,0,-Math.sqrt(1-ve*ve-.35**2),.35,ve,-1.7],
  [1.68,-.52,.51,-.56,.04,1.449],
  [4.3,-.62,-1,-.53,.41,.15],
  [3.94,.44,-1,.52,.57,-.95],
  [3.22,.66,-.88,.7,-.6,.27],
  [22.5,-.07,-.98,.07,-.38,.89]
]

test('Forward 3D rays agree with an independent metric Hamiltonian including zero and negative energy',()=>{
  const sample=photonPoint()
  for(const launch of rays){
    const ref=reference(launch),path=tracePhoton(...input(...launch))
    near(path.E,ref.E,2e-12)
    near(path.L,ref.L,2e-12)
    near(path.Q,ref.Q,2e-12)
    if(launch===rays[3])assert.ok(path.E<0)
    if(launch===rays[4])near(path.E,0,1e-14)
    for(let i=1;i<=65;i++){
      const t=path.duration*i/65,p=path.read(t,sample),q=ref.at(t)
      near(p.p.distanceTo(q.p),0,i<65?.001:.000004)
      near(p.turns,q.turns,2e-7)
      near(p.shift/q.shift,1,2e-7)
      near(p.r*MASS,p.p.length(),1e-9)
    }
  }
  // Close to the axis the independent θ chart needs a smaller step.
  const v=rays[5],path=tracePhoton(...input(...v))
  const error=(h:number)=>reference(v).at(path.duration,h).p.distanceTo(path.points.at(-1)!.p)
  assert.ok(error(.008)>10*error(.004)&&error(.004)>10*error(.002))
})

function east(r:number,y:number,b:number){
  const {G,H,lapse}=metric(r,Math.acos(y))
  return b*lapse/((1+G*b/H)*Math.sqrt(H))
}

test('Principal null rays keep their latitude and integrate to the closed logarithmic flight times',()=>{
  const R=7.34,inner=2-horizon,step=horizon-inner
  for(const sign of [-1,1])for(const y of [-.98,-.53,0,.42,.91]){
    const b=a*(1-y*y),v=east(R,y,b)
    const path=tracePhoton(...input(R,y,sign*Math.sqrt(1-v*v),0,v,2.8))
    const end=sign>0?photonShore:photonCapture
    const outerLog=Math.log((end-horizon)/(R-horizon)),innerLog=Math.log((end-inner)/(R-inner))
    assert.equal(path.outcome,sign>0?'escaped':'captured')
    near(path.L/path.E,b,1e-12)
    near(path.Q/(path.E*path.E),-a*a*y**4,1e-12)
    near(path.duration/second,sign*(end-R+2*(horizon*outerLog-inner*innerLog)/step),1e-8)
    near(path.turns,sign*a*(outerLog-innerLog)/(step*tau),1e-10)
    for(const k of path.points)near(k.p.y/(k.r*MASS),y,2e-12)
  }
})

test('Both signs of winding and periapsis agree with 50-digit radial quadrature near capture',()=>{
  // See tools/eclipse/photon.md. The retrograde impact parameter
  // exceeds its critical magnitude by one part per million.
  for(const [b,peri,t,turns] of [
    [2.159438213827546,1.1446520279448955,117.04602046532416,4.984125474872692],
    [-6.996673268066233,4.001964634799595,114.32952653774854,-1.990395509160930]
  ]){
    const r=11.5,v=east(r,0,b)
    const path=tracePhoton(...input(r,0,-Math.sqrt(1-v*v),0,v))
    assert.equal(path.outcome,'escaped')
    near(path.periapsis,peri,1e-10)
    near(path.duration/second,t,2e-8)
    near(path.turns,turns,1e-9)
    const i=path.points.findIndex(p=>p.r===path.periapsis)
    assert.ok(i>0&&path.points[i-1].r>peri&&path.points[i+1].r>peri)
  }
  // A ray with negative Killing energy can first turn *outward*
  // before falling back across the stretched horizon.
  const trapped=tracePhoton(...input(1.38,0,.8,.15,-1))
  assert.ok(trapped.E<0&&trapped.points.some(k=>k.r>1.42))
  assert.equal(trapped.outcome,'captured')
})

test('On the analytic spherical photon family, radial motion stays bounded for the full lifetime',()=>{
  for(const sign of [-1,1]){
    const r=2*(1+Math.cos(2*Math.acos(-sign*a)/3))
    const path=tracePhoton(...input(r,0,0,0,sign))
    assert.equal(path.outcome,'limit')
    near(path.duration,photonLifetime,1e-12)
    near(path.turns,path.duration/(second*tau*(a+sign*r**1.5)),1e-8)
    for(const p of path.points)near(p.r,r,1e-8)
  }
  for(const r of [1.15,1.8,2.2,2.7,3.9]){
    const b=(r*r+a*a-2*r*(r*r-2*r+a*a)/(r-1))/a
    const v=east(r,0,b)
    const path=tracePhoton(...input(r,0,0,Math.sqrt(1-v*v),v))
    assert.equal(path.outcome,'limit')
    assert.ok(path.points.some(p=>p.p.y>50)&&path.points.some(p=>p.p.y< -50))
    for(const p of path.points)near(p.r,r,2e-6)
  }
})

test('Meridians cross the polar axis continuously and agree with either limiting ray',()=>{
  for(const sign of [-1,1]){
    const axis=tracePhoton(...input(8,sign,-1,0,0))
    assert.equal(axis.outcome,'captured')
    for(const k of axis.points)near(k.p.y,sign*k.r*MASS,1e-8)
    const shot=(v:number)=>tracePhoton(...input(9,0,-.4,sign,v))
    const mid=shot(0),a=shot(-1e-9),b=shot(1e-9),p=V(),q=V()
    assert.ok(mid.points.some(k=>sign*k.p.y>k.r*MASS*.999999))
    near(b.turns-a.turns,1,2e-8)
    // The interpolated longitude must include the continuous axial
    // rotation as well as the half-turn at an exact pole crossing.
    const out=photonPoint()
    for(const path of [mid,a,b]){
      const i=path.points.findIndex((k,j)=>j&&Math.abs(k.turns-path.points[j-1].turns)>.4)
      const A=path.points[i-1],B=path.points[i]
      for(let j=1;j<32;j++){
        path.read(A.t+j*(B.t-A.t)/32,out)
        const diff=out.turns-Math.atan2(out.p.x,out.p.z)/tau
        near(diff,Math.round(diff),1e-12)
        assert.ok(Math.abs(out.turns-.5*(A.turns+B.turns))<.26)
      }
    }
    for(let i=0;i<=100;i++){
      const t=mid.duration*i/100
      mid.at(t,p)
      near(a.at(t,q).distanceTo(p),0,.00003)
      near(b.at(t,q).distanceTo(p),0,.00003)
    }
  }
})

test('The drawing path reuses slots and handles mixed orientations, boundaries and short shots',()=>{
  const random=rng(82145),path=new PhotonPath(),out=photonPoint(),p=V()
  const first=tracePhoton(...input(5,0,-1,0,0),path).points[0]
  for(let i=0;i<140;i++){
    const [origin,d]=input(random(1.065,25.6),random(-1,1),random(-1,1),random(-1,1),random(-1,1),random(-3,3))
    const original=origin.clone(),aim=d.clone()
    assert.equal(tracePhoton(origin,d,path),path)
    assert.ok(original.equals(origin)&&d.equals(aim))
    assert.equal(first,path.points[0])
    assert.ok(path.points.length<=2048&&path.points.length>1)
    let time=-1
    for(const k of path.points){
      assert.ok(k.t>time&&k.shift>0&&Number.isFinite(k.shift+k.t+k.turns+k.p.length()))
      time=k.t
    }
    const last=path.points.at(-1)!
    if(path.outcome==='limit')near(path.duration,photonLifetime,1e-12)
    else near(last.r,path.outcome==='escaped'?photonShore:photonCapture,1e-12)
    assert.ok(path.at(-1,p).equals(original)&&path.at(Infinity,p).equals(last.p))
    const t=random(0,path.duration)
    assert.equal(path.read(t,out),out)
    assert.equal(path.at(t,p),p)
    assert.ok(p.equals(out.p))
  }
  tracePhoton(V(0,0,photonShore*MASS),V(0,0,1),path)
  assert.equal(path.points.length,1)
  assert.equal(path.read(1,out).t,0)
  assert.throws(()=>tracePhoton(V(),V(1,0,0)),RangeError)
  assert.throws(()=>tracePhoton(V(1000),V()),RangeError)
})
