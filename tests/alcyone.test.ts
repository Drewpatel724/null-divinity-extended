import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {V,tau} from '../src/math'
import {blades,pivot,stop,castings,shutter,glove,glazing,plume,distantReceiver,distantVessel}
  from '../src/voyage/penumbra/alcyone-form'

const parts=castings(),leaf=shutter(),lens=glazing(),hand=glove(),flame=plume()
const remote=distantReceiver(),farBoat=distantVessel()
const near=[...parts,leaf,lens,hand,flame]

test('Alcyone · both detail levels retain the solid receiver and boat envelopes',()=>{
  const n=V()
  for(const g of [...near,remote,farBoat]){
    const {position,normal,section,uv}=g.attributes
    for(let i=0;i<position.count;i++){
      const radius=Math.hypot(position.getX(i),position.getY(i)),z=position.getZ(i)
      assert.ok(Number.isFinite(radius+z+uv.getX(i)+uv.getY(i)))
      assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5)
      if(g===parts[3]||g===farBoat||g===lens){
        assert.ok(radius<=12&&Math.abs(z)<=17.5)
        assert.ok(Math.hypot(radius,Math.max(0,Math.abs(z)-6))<13.3)
      }else if(g!==hand&&g!==flame){
        assert.ok(radius<=60.00001&&z>=-115&&z<=0)
      }
    }
    for(let i=0;i<g.index!.count;i+=3){
      const key=section.getX(g.index!.getX(i))
      assert.equal(key,section.getX(g.index!.getX(i+1)))
      assert.equal(key,section.getX(g.index!.getX(i+2)))
    }
  }
  const triangles=near.reduce((n,g)=>n+g.userData.nearCount/3*(g===leaf?blades:1),0)
  assert.ok(triangles<100000)
  assert.ok((remote.index!.count+farBoat.index!.count)/3<4000)
})

test('Alcyone · shadow data covers the four castings in one 16-bit transfer',()=>{
  const data=readFileSync(new URL('../assets/alcyone.mesh',import.meta.url))
  const count=parts.reduce((n,g)=>n+g.attributes.position.count,0)
  assert.ok(count<=65535)
  assert.equal(data.length,count,'Rebake Alcyone with tools/bake-alcyone.ts')
  assert.ok(data.some(x=>x<10)&&data.some(x=>x>240))
})

test('Alcyone · the rigid iris clears its bore without slits between adjacent leaves',()=>{
  // Cut radial sections through the projected triangles over one full
  // blade pitch. The sections should cover one continuous interval from
  // the clear pupil to the stationary bearing at r=32.
  const {position}=leaf.attributes,idx=leaf.index!.array
  const X=new Float64Array(position.count),Y=new Float64Array(position.count)
  const previous=Array(12).fill(0)
  for(let frame=0;frame<=16;frame++){
    const a=stop*frame/16,c=Math.cos(a),s=Math.sin(a)
    for(let section=0;section<previous.length;section++){
      const hits:[number,number][]=[]
      for(let k=0;k<blades;k++){
        const r=(k+(section+.5)/previous.length)*tau/blades
        const h=Math.cos(r),v=Math.sin(r)
        for(let i=0;i<position.count;i++){
          const p=position.getX(i)-pivot,q=position.getY(i)
          const x=c*p-s*q+pivot,y=s*p+c*q
          X[i]=h*x+v*y
          Y[i]=h*y-v*x
          assert.ok(x*x+y*y<55*55)
        }
        for(let i=0;i<idx.length;i+=3){
          const l=idx[i],m=idx[i+1],n=idx[i+2]
          if(Math.min(Y[l],Y[m],Y[n])>0||Math.max(Y[l],Y[m],Y[n])<0)continue
          let lo=Infinity,hi=-Infinity
          for(let j=0;j<3;j++){
            const b=idx[i+j],d=idx[i+(j+1)%3]
            if((Y[b]>0)===(Y[d]>0))continue
            const x=(X[b]*Y[d]-X[d]*Y[b])/(Y[d]-Y[b])
            lo=Math.min(lo,x)
            hi=Math.max(hi,x)
          }
          if(hi>0)hits.push([Math.max(lo,0),hi])
        }
      }
      hits.sort((a,b)=>a[0]-b[0])
      const pupil=Math.min(32,hits[0]?.[0]??32)
      let covered=pupil
      for(const [lo,hi] of hits){
        if(lo>covered+.0001)break
        covered=Math.max(covered,hi)
      }
      assert.ok(covered>=32,'No light leak outside the pupil')
      assert.ok(pupil>=previous[section]-.001,'Aperture grows monotonically')
      if(!frame)assert.ok(pupil<.001)
      if(frame===16)assert.equal(pupil,32)
      previous[section]=pupil
    }
  }
})
