import * as T from 'three'

// The SDK creates the GL context at game mount. Compile hidden trails and the
// per-instance colour variant used by the first burst before the opening view.
export function warm(gl:T.WebGLRenderer,scene:T.Scene,camera:T.Camera){
  scene.traverse(obj=>{
    if(obj instanceof T.InstancedMesh&&!obj.instanceColor&&obj.count===0)
      obj.setColorAt(0,new T.Color(0xffffff))
  })
  gl.compile(scene,camera)
}
