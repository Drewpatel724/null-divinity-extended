// Synthetic WebXR presentation layer used by the browser integration tests.
// Only the browser-supplied API is replaced. The game runs its XR callback,
// controller bindings, post stack and binocular HUD into a real GL framebuffer.
export function xrLab(){
  const pose=(x=0,y=0,z=0,yaw=0,pitch=0,roll=0)=>{
    const m=new DOMMatrix().translateSelf(x,y,z)
    m.rotateAxisAngleSelf(0,1,0,-yaw*180/Math.PI)
    m.rotateAxisAngleSelf(1,0,0,pitch*180/Math.PI)
    m.rotateAxisAngleSelf(0,0,1,roll*180/Math.PI)
    return m
  }
  const transform=m=>({transform:{matrix:m.toFloat32Array()}})
  const fresh=(side,index)=>({
    handedness:side,targetRaySpace:{i:index},gripSpace:{i:index},
    gamepad:{mapping:'xr-standard',buttons:Array.from({length:6},()=>({pressed:false,value:0})),
      axes:[0,0,0,0],hapticActuators:[{pulse:(a,b)=>{xrtest.pulses.push([side,a,b]);return Promise.resolve()}}]}
  })
  const map={Mouse2:[0,0],ShiftLeft:[0,1],KeyR:[0,3],KeyF:[0,4],Pause:[0,5],
    Mouse0:[1,0],KeyG:[1,1],KeyT:[1,3],KeyE:[1,4],KeyQ:[1,5]}
  class Session extends EventTarget{
    visibilityState='visible'
    inputSources=[fresh('left',0),fresh('right',1)]
    ref=new EventTarget()
    time=100
    requestAnimationFrame(cb){this.cb=cb;return 1}
    requestReferenceSpace(){return Promise.resolve(this.ref)}
    updateRenderState(state){this.state=state}
    async end(){if(!this.done){this.done=true;this.dispatchEvent(new Event('end'))}}
    change(state){this.visibilityState=state;this.dispatchEvent(new Event('visibilitychange'))}
    tick(seconds){
      const {x,y,z,yaw,pitch,roll,controller,watch}=xrtest
      const direction=watch?lab.game.yaw:yaw
      const angle=watch?lab.game.pitch:pitch
      const head=pose(x,y,z,direction,angle,roll)
      const views=[-1,1].map(p=>{
        const projection=new Float32Array([1.03,0,0,0,0,1.08,0,0,.087*-p,.029,-1.00000636,-1,0,0,-.0700002,0])
        return {eye:p<0?'left':'right',projectionMatrix:projection,...transform(head.translate(p*.032,0,0))}
      })
      const frame={session:this,getViewerPose:()=>xrtest.lost?null:{...transform(head),views},
        getPose:({i})=>xrtest.tracked[i]?transform(head.multiply(pose(...controller[i]))):null}
      this.time+=seconds*1000
      this.cb(this.time,frame)
    }
  }
  class Layer{
    constructor(session,gl,opts){
      this.gl=gl
      this.framebufferHeight=xrtest.dimension;this.framebufferWidth=this.framebufferHeight*2
      const prev=gl.getParameter(gl.FRAMEBUFFER_BINDING),rb=gl.getParameter(gl.RENDERBUFFER_BINDING)
      this.framebuffer=gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer)
      for(const [format,slot] of [[gl.RGBA8,gl.COLOR_ATTACHMENT0],[gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]]){
        const buf=gl.createRenderbuffer()
        gl.bindRenderbuffer(gl.RENDERBUFFER,buf)
        gl.renderbufferStorage(gl.RENDERBUFFER,format,this.framebufferWidth,this.framebufferHeight)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,slot,gl.RENDERBUFFER,buf)
      }
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('XR fixture framebuffer')
      gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.bindFramebuffer(gl.FRAMEBUFFER,prev)
      xrtest.layer=this
    }
    getViewport(view){
      const w=this.framebufferHeight
      return {x:view.eye==='right'?w:0,y:0,width:w,height:w}
    }
    read(){
      const gl=this.gl,w=this.framebufferWidth,h=this.framebufferHeight
      const prev=gl.getParameter(gl.FRAMEBUFFER_BINDING),data=new Uint8Array(w*h*4)
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
      gl.bindFramebuffer(gl.FRAMEBUFFER,prev)
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
      const ctx=canvas.getContext('2d')
      const image=ctx.createImageData(w,h)
      let left=0,right=0,difference=0
      for(let i=0;i<h;i++){
        const k=i*w*4
        for(let x=k;x<k+2*w;x+=4){
          left+=data[x+1];right+=data[x+1+w*2];difference+=Math.abs(data[x+1]-data[x+1+w*2])
        }
        image.data.set(data.subarray(k,k+w*4),(h-i-1)*w*4)
      }
      ctx.putImageData(image,0,0)
      return {jpg:canvas.toDataURL('image/jpeg',.966).split(',')[1],left:left/(h*h),right:right/(h*h),
        difference:difference/(h*h),error:gl.getError()}
    }
  }
  window.xrtest={
    dimension:632,deny:true,lost:false,x:0,y:1.62,z:0,yaw:0,pitch:0,roll:0,watch:false,
    pulses:[],tracked:[true,true],controller:[[-.242,-.217,-.366,.066,.03,-.33],[.242,-.217,-.366,-.066,.03,.33]],
    keys:[],
    drive(dt,keys=xrtest.keys,axes){
      const s=this.session
      this.keys=keys
      for(const [key,[i,j]] of Object.entries(map)){
        const button=s.inputSources[i].gamepad.buttons[j]
        button.pressed=keys.includes(key)
        button.value=Number(button.pressed)
      }
      if(axes)s.inputSources.forEach((source,k)=>{source.gamepad.axes=[0,0,...axes[k]]})
      const n=Math.max(1,Math.ceil(dt*14))
      for(let i=0;i<n;i++)s.tick(dt/n)
    }
  }
  const shim=new EventTarget()
  shim.isSessionSupported=async mode=>mode==='immersive-vr'
  shim.requestSession=async()=>{
    if(xrtest.deny)throw new DOMException('Denied','NotAllowedError')
    return xrtest.session=new Session()
  }
  Object.defineProperty(navigator,'xr',{value:shim,configurable:true})
  Object.defineProperty(window,'XRWebGLLayer',{value:Layer,configurable:true})
  WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{}
}
export async function readEyes(p,file){
  const {jpg,...data}=await p.evaluate(()=>xrtest.layer.read())
  if(file)await (await import('node:fs/promises')).writeFile(file,Buffer.from(jpg,'base64'))
  if(data.error!==0||data.left<1||data.right<1||data.difference<=.05)
    throw Error('Stereo layer readback failed '+JSON.stringify(data))
  return data
}
