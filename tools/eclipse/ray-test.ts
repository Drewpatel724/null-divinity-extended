// Independent reference for the Penumbra sky. Run with
// node_modules/.bin/tsx tools/eclipse/ray-test.ts
// Lengths are in GM/c², times in GM/c³ and angles in radians.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {Vector3} from 'three'

const a=.998,a2=a*a,rh=1+Math.sqrt(1-a2),isco=1.236970655
const delta=(r:number)=>r*r-2*r+a2
const tau=2*Math.PI
// Symmetry lets us put the observer at φ=0. The three direction cosines
// refer to the local nonrotating orthonormal frame, looking into the past.
export interface Ray {r:number,y:number,radial:number,north:number,east:number}
export function ray(r:number,y:number,radial:number,north:number,east:number):Ray{
  const norm=Math.hypot(radial,north,east)
  if(!(r>rh&&Math.abs(y)<1&&norm>0))throw Error('Invalid observer or direction')
  return {r,y,radial:radial/norm,north:north/norm,east:east/norm}
}

// Build the null tangent and lower its indices with the BL metric. This
// verifies the signs in the shader without reusing its separated formulas.
export function launchRay(d:Ray){
  const {r,y}=d,s2=1-y*y,S=r*r+a2*y*y,D=delta(r)
  const tt=2*r/S-1,tp=-2*a*r*s2/S,pp=s2*(r*r+a2+2*r*a2*s2/S)
  const t=-1/Math.sqrt(tp*tp/pp-tt)
  const phi=d.east/Math.sqrt(pp)-tp*t/pp
  const theta=-d.north/Math.sqrt(S),radial=d.radial*Math.sqrt(D/S)
  const E=tt*t+tp*phi,j=tp*t+pp*phi
  const Q=(S*theta)**2+y*y*(j*j/s2-a2*E*E)
  const nullError=Math.abs(E*t+j*phi+S*(theta*theta+radial*radial/D))
  return {E,j,Q,nullError,dr:S*radial,pTheta:S*theta}
}
export type Crossing={r:number,phi:number,travel:number,side:number,leaving:boolean}
type State={r:number,dr:number,theta:number,p:number,phi:number,t:number}
const state=():State=>({r:0,dr:0,theta:0,p:0,phi:0,t:0})
function add(o:State,x:State,s:State,h:number){
  o.r=x.r+h*s.r;o.dr=x.dr+h*s.dr;o.theta=x.theta+h*s.theta
  o.p=x.p+h*s.p;o.phi=x.phi+h*s.phi;o.t=x.t+h*s.t
}
function surface(r:number){
  const x=Math.max(0,Math.min(1,(1/r-.18)/.44))
  return .032+.015*x*x*(3-2*x)
}
const keys=['r','dr','theta','p','phi','t'] as const

// E=p_t, j=p_phi. E is allowed to vanish. Integrate r and θ themselves
// in Mino time, without 1/r, unit-sphere evolution, or energy division.
export function reference(d:Ray,resolution=.004){
  if(!(resolution>0))throw Error('Invalid step size')
  const {E,Q,nullError,dr,pTheta,j:angular}=launchRay(d)
  const j=d.east===0?0:angular
  const B=Q+(j+a*E)**2,ae=a2*E*E,norm=Math.sqrt(Q+j*j+ae+.4)
  const x:State={r:d.r,dr,theta:Math.acos(d.y),p:pTheta,phi:0,t:0}
  const s=state(),k1=state(),k2=state(),k3=state(),k4=state(),end=state()
  function derivative(p:State,o:State){
    const {r,theta}=p,D=delta(r),P=E*(r*r+a2)+a*j
    const sin=Math.sin(theta),q=j===0?0:j/sin
    o.r=p.dr
    o.dr=2*r*E*P-(r-1)*B
    o.theta=p.p
    o.p=Math.cos(theta)*((q===0?0:q*q/sin)-ae*sin)
    o.phi=(q===0?0:q/sin)+a*(E-P/D)
    o.t=(r*r+a2)*P/D-a*(j+a*E*sin*sin)
  }
  function advance(h:number,to:State){
    derivative(x,k1)
    add(s,x,k1,h*.5);derivative(s,k2)
    add(s,x,k2,h*.5);derivative(s,k3)
    add(s,x,k3,h);derivative(s,k4)
    for(const key of keys)to[key]=x[key]+h*(k1[key]+2*(k2[key]+k3[key])+k4[key])/6
  }
  let radialError=0,polarError=0,minR=d.r,steps=0
  const contacts:Crossing[]=[]
  const result=(escape?:Vector3)=>({escape,E,j,Q,minR,steps,contacts,nullError,radialError,polarError})
  while(++steps<200000){
    const {r,theta,dr,p}=x,D=delta(r),P=E*(r*r+a2)+a*j
    const sin=Math.sin(theta),y=Math.cos(theta),q=j===0?0:j/sin
    const radial=dr*dr-P*P+D*B,polar=p*p+y*y*(q*q-ae)-Q
    radialError=Math.max(radialError,Math.abs(radial)/(1+dr*dr+P*P+D*Math.abs(B)))
    polarError=Math.max(polarError,Math.abs(polar)/(1+Math.abs(Q)+j*j+ae))
    // Far from a turning point enforce the *first* integral after
    // measuring the local defect. Otherwise a tiny fractional error in
    // r⁴ at the observer seeds a finite false acceleration near the
    // unstable orbit. Stay on the smooth second-order system at a turn.
    if(Math.abs(dr)>.015*Math.abs(P)&&P*P>D*B)
      x.dr=Math.sign(dr)*Math.sqrt(P*P-D*B)
    minR=Math.min(minR,r)
    if(r<rh+.00001)return result()
    if(dr>0&&Math.abs(E)*r>norm*1e5){
      // Asymptotically dr/dλ=|E|r²+O(1). Complete the remaining angle
      // with the tangent on the unit sphere. Error is O(1/r²).
      const tail=r/x.dr,u=Math.sin(x.phi),v=Math.cos(x.phi)
      const escape=new Vector3(sin*u,y,sin*v)
      escape.x+=tail*(y*p*u+q*v)
      escape.y-=tail*sin*p
      escape.z+=tail*(y*p*v-q*u)
      return result(escape.normalize())
    }
    // Resolve the axes and both radial asymptotes without a pole cutoff.
    const axis=j===0?0:Math.hypot(p,q)/Math.abs(sin)
    const h=resolution/Math.max(norm,axis,Math.abs(dr)/(r-rh))
    advance(h,end)
    const y1=Math.cos(end.theta),f0=surface(r),f1=surface(end.r)
    for(const side of [1,-1]){
      const outside=y*side>f0
      if(outside===(y1*side>f1))continue
      let lo=0,hi=h
      for(let i=0;i<28;i++){
        const t=.5*(lo+hi)
        advance(t,s)
        if((side*Math.cos(s.theta)>surface(s.r))===outside)lo=t
        else hi=t
      }
      // At zero axial momentum theta can continue straight through a
      // pole. Report the longitude of the point on the opposite meridian.
      const phi=s.phi+(Math.sin(s.theta)<0?Math.PI:0)
      if(s.r>isco&&s.r<22)contacts.push({r:s.r,phi,travel:s.t,side,leaving:!outside})
    }
    Object.assign(x,end)
  }
  throw Error('Reference did not terminate near r='+x.r)
}

type Level='coarse'|'regular'|'deep'
const levels:Level[]=['coarse','regular','deep']

// Instrument the real shader *in memory* immediately before compiling it.
// Shading and opacity are disabled so texture content cannot terminate a
// path. An exhausted iteration budget is distinct from physical capture.
function instrument(source:string){
  function insert(at:RegExp,replacement:string){
    if(!at.test(source))throw Error('Kerr diagnostic hook missing '+at)
    source=source.replace(at,replacement)
  }
  insert(/varying vec2 vUV;/,`in vec2 vUV;
    uniform highp sampler2D rays;
    layout(location=0) out vec4 route;
    layout(location=1) out vec4 constants;
    layout(location=2) out vec4 first;
    layout(location=3) out vec4 stats;`)
  insert(/vec4 annulus\([^{}]+\)\s*\{/,`$&
    if(x>1./22.&&x<1./isco&&ell>.035){
      if(first.x==0.)first=vec4(1./x,longitude*tau,travel,ell);
      stats.z+=1.;
    }
    return vec4(0.);`)
  insert(/vec3 v=normalize\(uLook[^;]+;/,`
    ivec2 pixel=ivec2(gl_FragCoord.xy);
    vec3 observer=texelFetch(rays,pixel,0).xyz;
    vec3 v=normalize(texelFetch(rays,pixel+ivec2(0,1),0).xyz);
    route=first=stats=vec4(0.);`)
  source=source.replaceAll('normalize(uEye)','normalize(observer)').replaceAll('length(uEye)','length(observer)')
  insert(/if\(i>=count\)break;/,`$& constants=vec4(E,j,Q,float(i+1));`)
  insert(/if\(nextX<=0\.\)\s*\{/,`
    float xx=nextX*nextX;
    float R=E*E+xx*(A+2.*B*nextX-.5*C*xx);
    stats.x=max(stats.x,abs(dx*dx-R)/(1.+E*E));
    float polarR=abs(dot(dn,dn)-K-ae*nextN.y*nextN.y)/(1.+K+ae);
    float momentumR=abs(cross(nextN,dn).y-j)/(1.+abs(j));
    stats.y=max(stats.y,max(polarR,momentumR));
    if(nextX>1./rh)route.w=-1.;
    $&`)
  insert(/gl_FragColor\s*=[\s\S]*$/,`
    if(sky)route=vec4(escape,1.);
  }`)
  return '#version 300 es\n'+source
}

// WebGL requires no network or retail build. The shared test launcher
// sets LIBGL_ALWAYS_SOFTWARE. Each pixel traces one supplied ray.
async function probe(rays:Ray[],files:string[]){
  const launcher=new URL('../browser.mjs',import.meta.url)
  const browser:import('playwright-core').Browser=await (await import(launcher.href)).launch()
  try{
    const page=await browser.newPage()
    await page.context().setOffline(true)
    // tsx emits a function-name helper for nested page callbacks.
    await page.evaluate('globalThis.__name=f=>f')
    const inputs=rays.map(d=>{
      const z=Math.sqrt(1-d.y*d.y)
      return [0,300*d.r*d.y,300*d.r*z,1,d.east,d.y*d.radial+z*d.north,z*d.radial-d.y*d.north,0]
    })
    const variants=files.map(file=>instrument(readFileSync(file,'utf8')))
    return await page.evaluate(({inputs,variants,levels})=>{
      const gl=document.createElement('canvas').getContext('webgl2')!
      if(!gl?.getExtension('EXT_color_buffer_float'))throw Error('WebGL2 float target unavailable')
      const n=inputs.length
      function texture(height:number,data:Float32Array|null){
        const tex=gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D,tex)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,n,height,0,gl.RGBA,gl.FLOAT,data)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
        return tex
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer())
      const planes=[0,1,2,3].map(i=>gl.COLOR_ATTACHMENT0+i)
      for(const channel of planes)
        gl.framebufferTexture2D(gl.FRAMEBUFFER,channel,gl.TEXTURE_2D,texture(1,null),0)
      gl.drawBuffers(planes)
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete target')
      gl.viewport(0,0,n,1)
      texture(2,new Float32Array([...inputs.flatMap(p=>p.slice(0,4)),...inputs.flatMap(p=>p.slice(4))]))
      function compile(type:number,text:string){
        const shader=gl.createShader(type)!
        gl.shaderSource(shader,text);gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)!)
        return shader
      }
      const vertex=compile(gl.VERTEX_SHADER,`#version 300 es
        out vec2 vUV;
        void main(){
          vUV=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
          gl_Position=vec4(vUV*2.-1.,0.,1.);
        }`)
      return variants.map(source=>{
        const program=gl.createProgram()!
        gl.attachShader(program,vertex)
        gl.attachShader(program,compile(gl.FRAGMENT_SHADER,source))
        gl.linkProgram(program)
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)!)
        gl.useProgram(program)
        return levels.map(level=>{
          gl.uniform1f(gl.getUniformLocation(program,'uCoarse'),level==='coarse'?1:0)
          gl.uniform1f(gl.getUniformLocation(program,'uDeep'),level==='deep'?1:0)
          gl.drawArrays(gl.TRIANGLES,0,3)
          const outputs=planes.map(channel=>{
            const values=new Float32Array(4*n)
            gl.readBuffer(channel)
            gl.readPixels(0,0,n,1,gl.RGBA,gl.FLOAT,values)
            if(gl.getError()||gl.isContextLost()||!values.every(Number.isFinite))throw Error('Bad ray readback')
            return values
          })
          return inputs.map((_,i)=>outputs.flatMap(values=>Array.from(values.subarray(i*4,i*4+4))))
        })
      })
    },{inputs,variants,levels})
  }finally{await browser.close()}
}

// Impact parameters of the unstable equatorial circular photon orbits.
// Physical arriving angular momentum is -j. Aim just inside and outside
// both critical curves to resolve long-lived co- and counter-rotating rays.
export function critical(prograde:boolean,offset:number,r=12){
  const sign=prograde?1:-1
  const radius=2*(1+Math.cos(2/3*Math.acos(-a*sign)))
  const b=(a+sign*radius**1.5)*(1+offset)
  const g=r*r+a*a+2*a*a/r,w=2*a/(g*r)
  const east=-b*Math.sqrt(delta(r))/(g*(1-b*w))
  return ray(r,0,-Math.sqrt(1-east*east),0,east)
}

function sample(highLatitude:boolean){
  const list:Ray[]=[]
  const observers=highLatitude?
    [[1.15,.68],[1.15,-.68],[1.24,.636],[1.42,-.55],[1.98,.68],[3.4,.675],[8.5,-.68],[12,.68],[20.999,-.68],[20.999,.68]]:
    [[1.15,0],[1.33,.18],[1.54,.016],[2,.57],[3,-.02],[6,.21],[11.5,.013],[19,.31],[26.5,-.61]]
  for(const [r,y] of observers){
    for(let i=0;i<89;i++){
      const t=2*(i+.5)/89-1,w=Math.sqrt(1-t*t),phi=i*2.3999632297
      list.push(ray(r,y,t,w*Math.cos(phi),w*Math.sin(phi)))
    }
    for(let i=-12;i<=12;i++){
      list.push(ray(r,y,-1,.006*i,.42))
      list.push(ray(r,y,-1,-y*1.18,(i+.23)*.038))
    }
  }
  return list
}
function summary(rays:Ray[],truth:ReturnType<typeof reference>[],output:number[][]){
  let exhausted=0,wrong=0,missing=0,extra=0,fewer=0,more=0
  const angle:number[]=[],radius:number[]=[],time:number[]=[],longitude:number[]=[],initial:number[]=[]
  const radial:number[]=[],polar:number[]=[],loops:number[]=[]
  for(let i=0;i<rays.length;i++){
    const [x,y,z,flag,E,j,Q,steps,r,phi,t,,er,ep,count]=output[i]
    const p=truth[i],hit=p.contacts[0]
    initial.push(Math.max(Math.abs(E-p.E),Math.abs(j-p.j)/(1+Math.abs(p.j)),Math.abs(Q-p.Q)/(1+Math.abs(p.Q))))
    radial.push(er);polar.push(ep);loops.push(steps)
    if(!flag)exhausted++
    else if(!!p.escape!==(flag>0))wrong++
    if(flag>0&&p.escape)angle.push(p.escape.angleTo(new Vector3(x,y,z))*1000)
    if(hit&&!r)missing++
    if(!hit&&r)extra++
    if(count<p.contacts.length)fewer++
    if(count>p.contacts.length)more++
    if(hit&&r){
      radius.push(Math.abs(r-hit.r)/hit.r)
      longitude.push(Math.abs(Math.atan2(Math.sin(phi-hit.phi),Math.cos(phi-hit.phi))))
      time.push(Math.abs(t-Math.min(240,hit.travel)))
    }
  }
  function quantiles(a:number[]){
    a.sort((a,b)=>a-b)
    return [.5,.95,1].map(q=>a.length?Number(a[Math.ceil(q*a.length)-1].toPrecision(4)):null)
  }
  return {n:rays.length,escaped:angle.length,exhausted,wrong,missing,extra,fewer,more,
    steps:quantiles(loops),constants:quantiles(initial),radial:quantiles(radial),polar:quantiles(polar),
    skyMrad:quantiles(angle),relativeRadius:quantiles(radius),longitudeRad:quantiles(longitude),delay:quantiles(time)}
}
async function main(){
  const files=process.argv.slice(2).filter(p=>p!=='--high-latitude')
  if(!files.length)files.push('src/voyage/penumbra/kerr.frag')
  const field=sample(process.argv.includes('--high-latitude')),grazing:Ray[]=[]
  for(const pro of [false,true])for(const sign of [-1,1])for(const t of [1e-2,1e-3,1e-4,1e-5])
    grazing.push(critical(pro,sign*t))
  const rays=[...field,...grazing]
  const truth=rays.map(d=>reference(d,.004))
  // Halve the step on a fixed subsample, all near-critical rays and
  // every latitude in the field. Count the signed energy branches too.
  let checked=0,maxAngularRad=0,maxTravel=0,maxRadius=0
  const maxima={radial:0,polar:0,null:0}
  truth.forEach((p,i)=>{
    maxima.radial=Math.max(maxima.radial,p.radialError)
    maxima.polar=Math.max(maxima.polar,p.polarError)
    maxima.null=Math.max(maxima.null,p.nullError)
    if(i<field.length&&i%19!==0)return
    const q=reference(rays[i],.002)
    assert.equal(!!p.escape,!!q.escape,'Reference classification changed at ray '+i)
    assert.equal(p.contacts.length,q.contacts.length,'Reference contact count changed at ray '+i)
    if(p.escape&&q.escape)maxAngularRad=Math.max(maxAngularRad,2*Math.asin(.5*p.escape.distanceTo(q.escape)))
    for(const [n,hit] of p.contacts.entries()){
      maxTravel=Math.max(maxTravel,Math.abs(hit.travel-q.contacts[n].travel))
      maxRadius=Math.max(maxRadius,Math.abs(hit.r-q.contacts[n].r))
    }
    checked++
  })
  const convergence={maxima,checked,maxAngularRad,maxTravel,maxRadius,
    negativeEnergy:truth.filter(t=>t.E<0).length,
    escapes:truth.slice(0,field.length).filter(t=>t.escape).length,
    firstHits:truth.slice(0,field.length).filter(t=>t.contacts.length).length}
  assert.ok(maxAngularRad<1e-5&&maxRadius<1e-4&&maxTravel<1e-4,
    'Reference convergence out of tolerance '+JSON.stringify(convergence))
  const output=await probe(rays,files)
  const reports=files.map((file,i)=>({file,levels:levels.map((level,j)=>({
    level,field:summary(field,truth,output[i][j]),
    edge:summary(grazing,truth.slice(field.length),output[i][j].slice(field.length))
  }))}))
  console.log(JSON.stringify({quantiles:['median','p95','max'],convergence,reports},null,2))
  for(const {levels} of reports)for(const {level,field} of levels){
    assert.ok((field.constants[2]??1)<5e-5,'Launch invariant violation on '+level)
    assert.equal(field.wrong,0,'Field ray classification on '+level)
    assert.ok(field.escaped>0,'No escaped rays on '+level)
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  main().catch(error=>{console.error(error);process.exitCode=1})
