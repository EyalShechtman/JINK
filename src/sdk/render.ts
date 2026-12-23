import {effects} from './post'
import * as T from 'three'
let renderer:T.WebGLRenderer
export function disposeTree(root:T.Object3D){
  root.traverse(o=>{
    if(o instanceof T.DirectionalLight||o instanceof T.SpotLight||o instanceof T.PointLight) o.shadow.dispose()
    if(o instanceof T.InstancedMesh)o.dispose()
    if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line||o instanceof T.Sprite){
      o.geometry.dispose()
      for(const m of [o.material].flat()){
        for(const value of Object.values(m))if(value instanceof T.Texture)value.dispose()
        m.dispose()
      }
    }
  })
  if(root instanceof T.Scene&&root.background instanceof T.Texture)root.background.dispose()
}
export function display(container:HTMLElement){
  renderer??=new T.WebGLRenderer({antialias:true,alpha:true})
  const gl=renderer
  gl.shadowMap.enabled=true
  gl.shadowMap.type=T.PCFShadowMap
  gl.toneMapping=T.NoToneMapping
  gl.toneMappingExposure=1
  gl.autoClear=true
  gl.setClearColor(0,1)
  gl.setPixelRatio(1)
  const canvas=gl.domElement
  container.prepend(canvas)
  const scenes=new Set<T.Scene>()
  let pass:ReturnType<typeof effects>|undefined
  let scale=Math.min(devicePixelRatio,1.35),age=0,frames=0
  function resize(dt:number){
    age+=dt;frames++
    if(age>=2){
      const fps=frames/age
      scale=Math.min(devicePixelRatio,1.35,Math.max(.62,scale+(fps<47?-.14:fps>57?.06:0)))
      age=frames=0
    }
    const w=Math.max(2,Math.round(container.clientWidth*scale)),h=Math.max(2,Math.round(container.clientHeight*scale))
    if(canvas.width!==w||canvas.height!==h)gl.setSize(w,h,false)
  }
  resize(0)
  function view(index=0,count=1){
    const cols=count===1?1:count===2&&canvas.height>canvas.width?1:2
    const rows=Math.ceil(count/cols),w=Math.ceil(canvas.width/cols),h=Math.ceil(canvas.height/rows)
    const x=index%cols*w,y=canvas.height-(Math.floor(index/cols)+1)*h
    const width=count===3&&index===2?canvas.width:w
    gl.setScissorTest(true);gl.setViewport(x,y,width,h);gl.setScissor(x,y,width,h)
    return width/h
  }
  return {gl,view,resize,get hasScene(){return scenes.size>0},
    draw(scene:T.Scene,camera:T.Camera,index=0,count=1){
      scenes.add(scene)
      const aspect=view(index,count)
      if(camera instanceof T.PerspectiveCamera){camera.aspect=aspect;camera.updateProjectionMatrix()}
      if(pass)pass.draw(gl,scene,camera);else gl.render(scene,camera)
    },
    post({vignette=0,bloom=0,outline=0}={}){
      pass??=effects()
      pass.set(bloom,outline,vignette)
    },
    dispose(){
      pass?.dispose()
      scenes.forEach(disposeTree);scenes.clear();gl.renderLists.dispose()
      gl.setScissorTest(false);canvas.style.filter='';canvas.remove()
    }}
}
export function cameraRig(camera:T.Camera){
  const base=camera.position.clone()
  let kick=0
  return {
    cut(p:T.Vector3){base.copy(p);camera.position.copy(p)},
    shake(force:number){if(!matchMedia('(prefers-reduced-motion: reduce)').matches)kick=force},
    follow(p:T.Vector3,target:T.Vector3,dt:number,rate=7){
      base.lerp(p,1-Math.exp(-rate*dt));kick*=Math.exp(-10*dt)
      camera.position.copy(base);camera.position.y+=kick*Math.sin(kick*217);camera.lookAt(target)
    }
  }
}
