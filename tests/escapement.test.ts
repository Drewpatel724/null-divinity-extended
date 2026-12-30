import test from 'node:test'
import assert from 'node:assert/strict'
import {axes,toothProfile,toothModule} from '../src/escapement'
import {tau} from '../src/math'

const driver=[0,0,0,1,2]
const ratio=[1,-2,-2,2,2]
const phase=[0,tau/32,tau/32,0,0]
const teeth=(id:number)=>2*axes[id][2]/toothModule

test('All wrist clock pitch circles touch and their contact velocities agree',()=>{
  for(let i=1;i<5;i++){
    const j=driver[i],[x,y,r]=axes[i],[u,v,s]=axes[j]
    assert.ok(Math.abs(Math.hypot(x-u,y-v)-r-s)<1e-10)
    assert.equal(r*ratio[i]+s*ratio[j],0)
    const a=Math.atan2(y-v,x-u)
    for(const travel of [-313.6,-Math.PI,-.01,0,.05,6.7,Math.PI*522]){
      const sum=(a-phase[j]-travel*ratio[j])*teeth(j)+(a+Math.PI-phase[i]-travel*ratio[i])*teeth(i)
      assert.ok(Math.abs(Math.cos(sum)+1)<1e-10)
    }
  }
})

// At the line of centres the tooth flanks come close enough that a bad
// profile can pass a pitch-circle test yet cut straight through the rim.
// Check the actual polygon in the frame of its mating wheel over a pitch.
function polygon(id:number){
  const N=teeth(id),r=axes[id][2],profile=toothProfile(r)
  const points:number[][]=[]
  for(let i=0;i<N;i++){
    const a=tau*i/N
    for(const [s,d] of profile)points.push([s*Math.cos(a+d),s*Math.sin(a+d)])
  }
  return points
}

test('The cut tooth profiles clear both the dedendum and mating flanks across one whole pitch',()=>{
  const profiles=axes.map((_,i)=>polygon(i))
  for(let i=1;i<5;i++){
    const j=driver[i]
    for(let step=0;step<=128;step++){
      const angle=step*tau/32/128
      for(const [left,right] of [[j,i],[i,j]]){
        const [x,y]=axes[left],[u,v,rr]=axes[right]
        const moving=angle*ratio[left]+phase[left],counter=angle*ratio[right]+phase[right]
        const a=moving-counter,c=Math.cos(a),s=Math.sin(a)
        const dx=(x-u)*Math.cos(counter)+(y-v)*Math.sin(counter)
        const dy=(y-v)*Math.cos(counter)-(x-u)*Math.sin(counter)
        const rightGear=profiles[right]
        for (const [px,py] of profiles[left]){
          const X=dx+c*px-s*py,Y=dy+s*px+c*py
          if(X*X+Y*Y>(rr+toothModule)**2)continue
          let inside=false
          for(let k=0,q=rightGear.length-1;k<rightGear.length;q=k++){
            const [ax,ay]=rightGear[k],[bx,by]=rightGear[q]
            if((ay>Y)!==(by>Y)&&X<(bx-ax)*(Y-ay)/(by-ay)+ax)inside=!inside
          }
          assert.ok(!inside,'Tooth '+left+' went through '+right+' at '+step)
        }
      }
    }
  }
})
