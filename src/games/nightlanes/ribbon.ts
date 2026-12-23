import * as T from 'three'

// One strip, with a tapered tail. Keep the path in world space through camera cuts.
export function ribbon(parent:T.Object3D,color:number,width:number,length:number){
  const points=Array.from({length},()=>new T.Vector3())
  const g=new T.PlaneGeometry(1,1,1,length-1),pos=g.attributes.position
  const colors=new Float32Array(length*8)
  points.forEach((_,i)=>{for(const side of [0,1])colors.set([1,1,1,.88*(1-i/length)],8*i+4*side)})
  g.setAttribute('color',new T.BufferAttribute(colors,4))
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({color,vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false}))
  mesh.frustumCulled=false;mesh.visible=false;parent.add(mesh)
  let count=0
  function step(head:T.Vector3,active:boolean){
    if(!active){count=0;mesh.visible=false;return}
    for(let i=length-1;i>0;i--)points[i].copy(points[i-1])
    points[0].copy(head);count=Math.min(count+1,length)
    for(let i=0;i<count;i++){
      const p=points[i],w=width*(1-i/count)
      pos.setXYZ(i*2,p.x-w,p.y,p.z);pos.setXYZ(i*2+1,p.x+w,p.y,p.z)
    }
    pos.needsUpdate=true;g.setDrawRange(0,(count-1)*6);mesh.visible=count>1
  }
  return {mesh,step}
}
