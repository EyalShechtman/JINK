import * as T from 'three'
import {Batch,cream,ink,orange,gold,texture} from '../../art/shapes'

export function laundry(parent:T.Object3D,soft:boolean){
  const b=new Batch()
  const inked=texture(384,128,c=>{
    c.fillStyle='#ffefd0';c.fillRect(0,0,384,128)
    c.strokeStyle='#cc3426';c.lineWidth=8;c.strokeRect(9,9,366,110)
    c.fillStyle='#cc3426';c.textAlign='center';c.font='1000 82px sans-serif';c.fillText('FOUND',192,95,334)
  })
  const base=new T.Group(),lid=new T.Group()
  b.box(0x862850,0,0,-.27,1.83,1.51,.62,.18)
  b.box(gold,0,0,.035,1.7,1.43,.1,.06)
  b.box(ink,0,0,.09,1.58,1.32,.08,.06)
  b.rod(gold,.09,[-.41,.7,0],[-.35,1,0],[.35,1,0],[.41,.7,0])
  b.build(base,false)
  b.box(orange,0,.74,.12,1.79,1.5,.42,.14)
  for(const s of [-1,1])b.box(gold,s*.62,.74,.14,.17,1.45,.46,.06)
  b.build(lid,false)
  const mark=new T.Mesh(new T.PlaneGeometry(1.55,.52),new T.MeshBasicMaterial({map:inked}))
  mark.position.set(0,.74,.4);mark.rotation.z=.19;lid.add(mark)
  lid.position.y=-.74;base.add(lid)
  const garments=[0x36dcc5,cream,0xed466b,gold].map((color,i)=>{
    const g=new T.Group()
    if(i%2){
      b.box(color,0,0,0,.23,.6,.13,.06)
      b.box(0x264895,0,.21,0,.24,.09,.14,.02)
      b.oval(color,.09,-.25,0,.21,.116,.084)
    }else{
      b.box(color,0,0,0,.52,.59,.13,.055)
      for(const s of [-1,1])b.add(new T.BoxGeometry(),color,.33*s,.12,0,.23,.25,.125,s*.46)
      b.oval(cream,0,.26,0,.11,.076,.08)
      b.box(cream,0,-.15,0,.52,.075,.14)
    }
    b.build(g,false)
    return g
  })
  const pool=Array.from({length:7},()=>{
    const root=base.clone(),clothes=garments.map(g=>g.clone())
    root.visible=false;root.add(...clothes);parent.add(root)
    return {root,clothes,age:1,hinge:root.children[1]}
  })
  let cursor=0
  return {
    burst(position:T.Vector3,size:number){
      const fx=pool[cursor++%pool.length]
      fx.age=0;fx.root.visible=true
      fx.root.position.copy(position);fx.root.scale.setScalar(size)
    },
    step(dt:number){
      for(const f of pool){
        if(!f.root.visible)continue
        f.age+=dt
        if(f.age>.93){f.root.visible=false;continue}
        const u=Math.max(0,f.age-.13),scale=Math.min(1,(.94-f.age)*5)
        f.hinge.rotation.x=soft?0:Math.min(.98,u*5)
        f.root.rotation.z=soft?0:-.08+u*.25
        f.root.position.y-=soft?0:u*u*dt*4
        f.root.children[0].scale.setScalar(scale);f.hinge.scale.setScalar(scale)
        f.clothes.forEach((g,i)=>{
          g.visible=u>0&&!soft
          g.scale.setScalar(Math.min(scale,u*7))
          g.position.set((i-1.5)*2.35*u,.33+u*(6.8+i%2-10*u),.15+u*.91)
          g.rotation.set(u*i*2,u*4,(i-1.35)*u*4)
        })
      }
    }
  }
}
