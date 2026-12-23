import * as T from 'three'
import {Batch,texture,cream,gold,ink,orange,sides} from '../art/shapes'
import type {Animal} from './types'
export {Batch,texture,cream,gold,ink,orange,sides}
export {skyline} from '../art/rooftop'
export {contactMap} from '../art/athlete'
export function sky(top='#603973',bottom='#ff9451'){
  return texture(4,256,c=>{
    const g=c.createLinearGradient(0,0,0,256)
    g.addColorStop(0,top);g.addColorStop(1,bottom)
    c.fillStyle=g;c.fillRect(0,0,4,256)
  })
}
export function water(scene:T.Scene,color=0x3c9db3){
  const b=new Batch()
  b.box(color,0,-.2,0,180,.35,180)
  for(let i=1;i<240;i++)b.box(i%3?0x93dfdc:gold,70*Math.sin(i*127),0,64*Math.cos(i*19),1+i%5,.02,.12)
  return b.build(scene,false)
}
export function cast(parent:T.Object3D,animal:Animal,color:number|string){
  const root=new T.Group(),head=new T.Group(),body=new T.Group(),b=new Batch()
  parent.add(root);root.add(body);body.add(head)
  const fur={Fox:0xff6424,Rabbit:cream,Cat:0xe09952,Bear:0xa75132,Panda:cream,Mouse:0x918da7}[animal]
  const shirt=new T.Color(color).getHex(), panda=animal==='Panda'
  b.oval(ink,0,.55,0,.44,.27,.34)
  b.oval(shirt,0,.91,0,.49,.47,.36)
  b.oval(cream,0,1.19,0,.45,.1,.34)
  b.rod(cream,.04,[-.14,.88,.35],[0,.8,.36],[.12,1.08,.335])
  for(const s of sides){
    b.oval(ink,.29*s,.27,0,.17,.26,.16)
    b.oval(cream,.29*s,.14,.08,.24,.14,.32)
    b.oval(shirt,.29*s,.17,.32,.17,.06,.1)
  }
  b.build(body)
  head.position.y=1.7
  b.oval(fur,0,0,0,.62,.53,.54)
  for(const s of sides){
    if(animal==='Fox'||animal==='Cat'){
      b.add(new T.ConeGeometry(.26,.61,8),fur,s*.4,.52,0,1,1,.75,-s*.28)
      b.add(new T.ConeGeometry(.15,.35,8),0xffac98,s*.4,.52,.1,1,1,.6,-s*.28)
      b.oval(cream,s*.24,-.18,.32,.33,.2,.2,s*.29)
    }else if(animal==='Rabbit'){
      b.oval(cream,.31*s,.7,0,.18,.55,.14,-s*.16)
      b.oval(0xff9084,.31*s,.73,.065,.1,.4,.084,-s*.16)
    }else{
      const r=animal==='Mouse'?.32:.23
      b.oval(panda?ink:fur,s*.47,.39,0,r,r,.15)
      b.oval(0xfa9185,s*.47,.39,.09,r*.68,r*.7,.08)
    }
    if(panda)b.oval(ink,s*.24,.017,.47,.16,.18,.06,s*.4,s*.3)
    b.oval(0xff8d83,s*.376,-.11,.415,.092,.05,.03,0,s*.65)
  }
  b.oval(cream,0,-.14,.473,.199,.14,.157)
  b.oval(animal==='Mouse'?0xfa9185:ink,0,-.1,.626,.075,.05,.032)
  b.oval(shirt,0,.265,0,.585,.127,.508)
  b.oval(cream,0,.28,0,.587,.037,.51)
  b.build(head)
  for(const s of sides){
    b.oval(panda?cream:ink,s*.222,0,panda?.531:.507,.064,.098,.045)
    b.dot(panda?ink:cream,s*.222-.013,.031,panda?.57:.55,.02)
  }
  const eyes=b.build(head,false)
  b.rod(ink,.016,[-.078,0,.607],[0,-.04,.61],[.078,0,.607])
  const mouth=b.build(head,false)
  mouth.position.y=-.18
  const arms=sides.map(s=>{
    const shoulder=new T.Group(),grip=new T.Group()
    body.add(shoulder);shoulder.position.set(s*.46,1.06,0)
    b.oval(shirt,0,-.09,0,.18,.2,.19)
    b.oval(fur,0,-.34,0,.14,.26,.14)
    b.oval(fur,0,-.56,0,.197,.2,.2)
    b.build(shoulder);shoulder.add(grip);grip.position.y=-.56
    return {shoulder,grip}
  })
  return {root,head,grips:arms.map(a=>a.grip),
    pose(t:number,action:'idle'|'cheer'|'sulk'|'swing'='idle',lookX=0,lookY=0){
      const happy=action==='cheer',sad=action==='sulk',swing=action==='swing'
      body.position.y=happy?.24*Math.abs(Math.sin(8*t)):0
      body.scale.y=1+.02*Math.sin(t*4)-(sad?.085:0)
      body.rotation.y=swing?Math.sin(8*t)*.8:0
      head.rotation.set(sad?.4:lookY,lookX,.045*Math.sin(t*3))
      eyes.scale.y=t%3.1<.105?.08:happy?.6:1
      mouth.scale.y=sad?-1:happy?1.65:1
      arms.forEach(({shoulder},i)=>shoulder.rotation.set(swing?-1.4: -.32,happy?0:swing?Math.cos(t*8):0,(2*i-1)*(happy?2.4+.3*Math.sin(t*12):.36+.08*Math.sin(t*5))))
    }}
}
export function pool(parent:T.Object3D,random:()=>number,count=128){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),count)
  parent.add(mesh);mesh.frustumCulled=false
  const obj=new T.Object3D()
  const items=Array.from({length:count},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,color:gold}))
  let cursor=0
  mesh.count=0
  return {
    burst(point:T.Vector3,n=20,color=gold,speed=4){
      for(let i=0;i<n;i++){
        const a=items[cursor++%count]
        a.p.copy(point);a.life=.35+random()*.5;a.color=color
        a.v.set(random()-.5,random(),random()-.5).multiplyScalar(speed)
      }
    },
    step(dt:number,gravity=7){
      let n=0
      for(const a of items)if((a.life-=dt)>0){
        a.v.y-=dt*gravity;a.p.addScaledVector(a.v,dt)
        obj.position.copy(a.p);obj.scale.set(.14,.24,.07).multiplyScalar(a.life)
        obj.rotation.set(a.life*8,n,a.life*12);obj.updateMatrix()
        mesh.setMatrixAt(n,obj.matrix);mesh.setColorAt(n++,new T.Color(a.color))
      }
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
}
