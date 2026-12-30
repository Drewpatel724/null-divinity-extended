import type {PerspectiveCamera,Vector3} from 'three'
import {smooth} from '../../math'
import {COUNT,STRIDE} from './fleet'

export const capacities=[COUNT,687,38,9] as const
const compact=[COUNT,276,13,3] as const
const reach=117,bins=reach*4

// Assign the scarce cabins and shuttered motors by apparent size. Each bin
// spans a quarter metre for a standard hull. Keep a separate bank for ships
// just outside the eye, where their exhaust can still cross the image.
export class SkiffVisibility {
  readonly visible=new Int16Array(COUNT)
  readonly distance=new Float32Array(COUNT)
  readonly scale=new Float32Array(COUNT)
  readonly grade=new Uint8Array(COUNT)
  private readonly first=new Int16Array(bins*2)
  private readonly next=new Int16Array(COUNT)
  select(a:Float32Array,size:Float32Array,eye:Vector3,camera:PerspectiveCamera,half:number,coarse:boolean){
    const q=camera.matrixWorldInverse.elements,lens=camera.projectionMatrix.elements
    const vf=(1.16+Math.abs(lens[9]))/lens[5],hf=(1.16+Math.abs(lens[8]))/lens[0]
    const near=coarse?21:33,mid=coarse?61:reach
    const budget=coarse?compact:capacities
    let medium=budget[1],high=budget[2],detail=budget[3],count=0
    this.first.fill(-1)
    this.grade.fill(0)
    for(let i=0;i<COUNT;i++){
      const k=i*STRIDE
      if(a[k+6]< -4.7)continue
      const px=a[k]+a[k+3]*half,py=a[k+1]+a[k+4]*half,pz=a[k+2]+a[k+5]*half
      const z=-(px*q[2]+py*q[6]+pz*q[10]+q[14])
      if(z< -12||z>1190)continue
      const x=px*q[0]+py*q[4]+pz*q[8]+q[12],y=px*q[1]+py*q[5]+pz*q[9]+q[13]
      if(Math.abs(x)>hf*z+12||Math.abs(y)>vf*z+12)continue
      const dx=px-eye.x,dy=py-eye.y,dz=pz-eye.z
      const d=Math.sqrt(dx*dx+dy*dy+dz*dz),scale=size[i]*smooth(1.74,5,d)
      if(scale<.04)continue
      this.visible[count++]=i
      this.distance[i]=d
      this.scale[i]=scale
      if(d>=mid*scale)continue
      const margin=2.18*scale
      const outside=z< -margin||Math.abs(x*lens[0]-z*lens[8])>z+margin*lens[0]||
        Math.abs(y*lens[5]-z*lens[9])>z+margin*lens[5]
      const bin=Math.min(bins-1,Math.floor(4*d/scale))+(outside?bins:0)
      this.next[i]=this.first[bin]
      this.first[bin]=i
    }
    for(let b=0;b<this.first.length;b++)for(let i=this.first[b];i>=0;i=this.next[i]){
      const d=this.distance[i],scale=this.scale[i]
      if(detail>0&&d<13*scale){this.grade[i]=3;detail--}
      else if(high>0&&d<near*scale){this.grade[i]=2;high--}
      else if(medium>0){this.grade[i]=1;medium--}
    }
    return count
  }
}
