import * as T from 'three'
import {art} from '../../sdk'
import {spots,tile,type Arena,type Racer} from './arena'

// Keep tyre tracks on their original panels, including when those panels disappear.
export function road(scene:T.Scene,m:Arena){
  const b=new art.Batch(),ink=0x442839
  b.rod(ink,.043,[-1.18,0,-.63],[-.31,0,-.22],[-.46,0,.13],[.31,0,.48],[.35,0,.22],[1.18,0,.73])
  b.rod(ink,.034,[-.44,0,.11],[-.79,0,.4],[-.72,0,.68],[-1,0,1.18])
  const cracks=b.build(scene,false,false,new T.MeshBasicMaterial({vertexColors:true}))
  const marks=new T.InstancedMesh(new T.PlaneGeometry(.14,.49),new T.MeshBasicMaterial({color:ink,opacity:.42,transparent:true,depthWrite:false}),240)
  const lines=new T.InstancedMesh(cracks.geometry,cracks.material,spots.length)
  cracks.visible=false
  const edge=new T.InstancedMesh(new T.PlaneGeometry(2.32,.28),new T.MeshBasicMaterial({color:ink,opacity:.34,transparent:true,depthWrite:false}),252)
  scene.add(marks,lines,edge)
  marks.frustumCulled=lines.frustumCulled=edge.frustumCulled=false
  const stamp=new T.Object3D(),prints:{x:number,z:number,yaw:number,at:number}[]=[]
  let mode=-1,prev=0
  return (t:number)=>{
    if(mode!==m.state.mode||m.state.phase==='practice'){prints.length=0;mode=m.state.mode}
    if(t-prev>.05){
      prev=t
      for(const c of m.cars)if(!c.bird&&!c.fall&&!c.y&&(c.boost||c.slip>0||Math.hypot(c.vx,c.vz)>5)){
        for(const s of [-1,1])prints.push({x:c.x+s*.6*Math.cos(c.yaw),z:c.z-s*.6*Math.sin(c.yaw),yaw:c.yaw,at:t})
      }
    }
    while(prints.length>240||prints.length&&t-prints[0].at>2.6)prints.shift()
    marks.count=lines.count=edge.count=0
    for(const p of prints){
      if(m.panels[tile(p.x,p.z)]?.fall!==0)continue
      stamp.position.set(p.x,.018,p.z);stamp.rotation.set(-Math.PI/2,p.yaw,0,'YXZ');stamp.updateMatrix()
      marks.setMatrixAt(marks.count++,stamp.matrix)
    }
    for(const [i,p] of m.panels.entries()){
      if(p.fall)continue
      const {x,z}=spots[i]
      if(p.warn>0){
        stamp.position.set(x,.05,z);stamp.rotation.set(0,i%4*Math.PI/2,0);stamp.updateMatrix()
        lines.setMatrixAt(lines.count++,stamp.matrix)
      }
      for(const s of [-1,1])for(const axis of [0,1]){
        const u=axis?s:0,v=axis?0:s
        if(m.panels[tile(x+2.4*u,z+2.4*v)]?.fall===0)continue
        stamp.position.set(x+u*1.04,.012,z+v*1.04)
        stamp.rotation.set(-Math.PI/2,axis*Math.PI/2,0,'YXZ');stamp.updateMatrix()
        edge.setMatrixAt(edge.count++,stamp.matrix)
      }
    }
    marks.instanceMatrix.needsUpdate=lines.instanceMatrix.needsUpdate=edge.instanceMatrix.needsUpdate=true
  }
}

export function tags(labels:HTMLDivElement[],names:string[]){
  const centers=labels.map(()=>new T.Vector3()),boxes:{x:number,y:number,w:number}[]=[]
  return (cars:Racer[],camera:T.Camera,mode:number,owner:number)=>{
    const unit=Math.min(innerWidth,innerHeight)
    boxes.length=0
    for(const c of cars){
      const v=centers[c.i].set(c.x,c.bird?3:c.y+1.55,c.z).project(camera)
      v.set((1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2,0)
    }
    for(const c of cars){
      const label=labels[c.i],v=centers[c.i]
      label.hidden=true
      if(c.fall)continue
      const off=v.x<0||v.x>innerWidth||v.y<0||v.y>innerHeight
      const caption=(off?(v.y>innerHeight?'↓':v.x<0?'←':v.x>innerWidth?'→':'↑'):'')+names[c.i]+(mode?' '+Math.floor(c.points):c.bird?' · Fly':'')
      if(label.textContent!==caption)label.textContent=caption
      const w=(.022+.007*caption.length)*unit,r=(owner===c.i?.141:.088)*unit
      for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0],[-1,-1],[1,-1],[-1,1],[1,1],[0,-1.65],[0,1.65]]){
        const x=Math.max(w,Math.min(innerWidth-w,v.x+dx*(w+r*.78)))
        const y=Math.max(.13*innerHeight,Math.min(.875*innerHeight,v.y+dy*r))
        if(centers.some((p,j)=>!cars[j].fall&&Math.abs(x-p.x)<w+unit*.048&&Math.abs(y-p.y)<unit*(j===owner?.117:.073)))continue
        if(boxes.some(p=>Math.abs(p.x-x)<p.w+w&&Math.abs(p.y-y)<unit*.042))continue
        boxes.push({x,y,w});label.hidden=false
        label.style.left=Math.round(x)+'px';label.style.top=Math.round(y)+'px'
        break
      }
    }
  }
}
