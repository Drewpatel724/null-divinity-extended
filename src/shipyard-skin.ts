import * as T from 'three'
import vertexShader from './shaders/shipyard.vert'
import finish from './shaders/shipyard.frag'
import penumbra from './shaders/penumbra.glsl'

// One small set of press markings for the entire fleet. The three inks
// can be independently abraded, recoloured and dulled on each surface.
function markings(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const c=canvas.getContext('2d',{alpha:false})!
  const white='#f00',amber='#0f0',black='#00f'
  const box=(x:number,y:number,w:number,h:number,ink=white)=>{
    c.fillStyle=ink;c.fillRect(x,y,w,h)
  }
  const text=(s:string,x:number,y:number,size:number,ink=white)=>{
    c.fillStyle=ink
    c.font='bold '+size+'px sans-serif'
    c.fillText(s,x,y)
  }
  const rail=(x:number,y:number,w:number,ink=white)=>{
    for(let i=0;i<w;i+=6)box(x+i,y,i%4?2:3,i%5?7:11,ink)
  }
  const triangle=(x:number,y:number,r:number)=>{
    c.strokeStyle=amber;c.lineWidth=r*.11
    c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y+r*.75);c.lineTo(x-r,y+r*.75)
    c.closePath();c.stroke()
    box(x-r*.067,y-r*.41,r*.134,r*.53,amber)
    box(x-r*.067,y+r*.28,r*.134,r*.13,amber)
  }
  c.fillStyle='#000';c.fillRect(0,0,canvas.width,canvas.height)
  for(let i=0;i<16;i++){
    c.setTransform(1,0,0,1,(i%4)*256,Math.floor(i/4)*128)
    if(i<9){
      text('0'+(i+1),8,107,117)
      // Bridges hold the islands of the stencil during spraying.
      box(49,9,4,105,'#000');box(131,9,3,105,'#000')
      box(184,19,6,79,amber)
      box(201,20,30,4);box(201,29,19,4)
      text('A',199,72,32)
      rail(201,88,34)
    }else if(i===9||i===10||i===11){
      triangle(46,56,31)
      text(['HOT','SEAL','VENT'][i-9],92,61,38)
      text(['COOLANT','KEEP CLEAR','RETURN'][i-9],94,85,16)
      rail(20,100,148);box(178,100,48,7,amber)
    }else if(i===12){
      box(18,16,216,94,amber)
      text('LIFT',27,82,66,black)
      rail(200,33,23,black);box(198,57,24,26,black)
    }else if(i===13){
      text('BERTH',18,67,49)
      text('MAGNETIC LOCK',21,95,19,amber)
      for(let j=0;j<4;j++)box(208,23+j*20,18,13)
    }else if(i===14){
      c.save()
      c.beginPath();c.rect(12,15,232,94);c.clip()
      c.setTransform(1,0,.57,1,(i%4)*256,384)
      for(let j=-5;j<9;j++){
        const x=j*34
        if(x< -34||x>186)continue
        box(x+4,21,16,86,amber)
      }
      c.restore()
    }else{
      text('N',18,96,85,black)
      text('PRESSURE',101,55,21,black)
      rail(105,76,116,black)
    }
  }
  return new T.CanvasTexture(canvas)
}

export function shipSkin(steel:T.ShaderMaterial){
  return new T.ShaderMaterial({
    uniforms:{...steel.uniforms,uInks:{value:markings()}},
    vertexShader,fragmentShader:penumbra+'\n'+finish,
    polygonOffset:true,polygonOffsetUnits:-2,polygonOffsetFactor:-.12
  })
}
