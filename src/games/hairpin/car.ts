import * as T from 'three'
import {art,type Animal} from '../../sdk'
import type {Car} from './physics'
const {sides,cream,gold}=art,ink=0x12142a
// Beyond a few car lengths in split view the driver and tyres occupy only
// a handful of pixels. Bake their silhouette into one draw per opponent.
export function distant(scene:T.Scene,color:number,animal:Animal){
  const b=new art.Batch(),box=b.box.bind(b)
  box(ink,0,.44,0,2.4,.66,3.65)
  box(color,0,.92,0,2.38,.74,3.79,.17)
  box(ink,0,1.44,1.63,2.44,.12,.4)
  box(ink,0,.95,1.88,2.23,.56,.22)
  box(cream,0,.84,2.01,.54,.26,.05)
  const fur={Fox:0xff6424,Rabbit:cream,Cat:0xe09952,Bear:0xa75132,Panda:cream,Mouse:0x918da7}[animal]
  b.dot(fur,0,1.91,0,.53,.48,.46)
  b.dot(color,0,2.12,0,.5,.09,.44)
  for(const d of sides){
    b.dot(animal==='Panda'?ink:fur,d*.29,2.33,0,.18,animal==='Rabbit'?.48:.21,.13)
    box(ink,d*.7,1.31,1.6,.1,.24,.15)
    for(const x of [.61,.94])b.dot(0xff3055,x*d,.98,2,.17,.16,.07)
  }
  return b.build(scene,false,false,new T.MeshBasicMaterial({vertexColors:true}))
}
export function coupe(scene:T.Scene,color:number,animal:Animal,ghost=false){
  const root=new T.Group(),shell=new T.Group(),b=new art.Batch(),box=b.box.bind(b)
  root.add(shell);scene.add(root)
  const lamp=new T.MeshBasicMaterial({vertexColors:true})
  box(ink,0,.48,0,2.27,.53,3.67,.22)
  box(color,0,.89,0,2.39,.77,3.81,.27)
  box(ink,0,1.26,-.13,1.9,.16,1.86,.08)
  box(0x357494,0,1.4,-.95,1.87,.53,.18,.08)
  box(cream,0,1.68,-.95,1.85,.06,.15)
  box(ink,0,.95,1.87,2.23,.56,.22,.1)
  box(ink,0,1.44,1.63,2.44,.12,.4,.05)
  box(color,0,1.5,1.63,2.41,.055,.36)
  for(const d of sides){
    box(ink,d*.7,1.32,1.63,.11,.26,.18)
    box(color,d*1.18,1.45,1.63,.1,.28,.56,.045)
    box(color,d*1.21,1.26,-.67,.3,.2,.33,.09)
    box(cream,d*1.198,.88,0,.03,.16,3.3)
    box(cream,d*.19,1.28,-1.35,.24,.03,.85)
    for(const z of [-1.15,1.14]){
      b.add(new T.CylinderGeometry(.47,.47,.42,18),ink,d*1.07,.47,z,1,1,1,Math.PI/2)
      b.oval(gold,d*1.28,.47,z,.035,.29,.29)
      b.oval(ink,d*1.31,.47,z,.015,.15,.15)
    }
    b.oval(0x586482,d*.84,.45,1.82,.2,.2,.17)
    b.oval(ink,d*.84,.45,1.94,.14,.14,.08)
  }
  b.build(shell,false,false)
  for(const d of sides){
    box(cream,d*.72,.91,-1.9,.7,.28,.06,.03)
    for(const x of [.61,.94]){
      b.oval(0xff123c,x*d,.97,2,.164,.158,.052)
      b.oval(0xffb174,x*d,.97,2.05,.078,.078,.02)
    }
  }
  box(cream,0,.85,2,.54,.26,.05)
  box(0xff3044,0,1.43,1.84,1.3,.064,.035)
  b.build(shell,false,false,lamp)
  const pet=art.cast(shell,animal,color)
  pet.root.position.set(0,.52,.05);pet.root.rotation.y=Math.PI;pet.root.scale.setScalar(.82)
  const plate=art.texture(128,64,c=>{
    c.fillStyle='#171837';c.font='900 47px sans-serif';c.fillText('JINK',7,48)
  })
  const badge=new T.Mesh(new T.PlaneGeometry(.53,.26),new T.MeshBasicMaterial({map:plate,transparent:true}))
  shell.add(badge);badge.position.set(0,.85,2.03)
  const shadow=new T.Mesh(new T.PlaneGeometry(4.7,6.9),new T.MeshBasicMaterial({map:art.contactMap(),transparent:true,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.065;root.add(shadow)
  const fog=art.texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#fff');g.addColorStop(.36,'#ffffff67');g.addColorStop(1,'#fff0')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const jets=sides.map(d=>{
    const halo=new T.Sprite(new T.SpriteMaterial({map:fog,color:0xff1036,blending:T.AdditiveBlending,depthWrite:false}))
    halo.position.set(d*.79,.98,2.12);halo.scale.set(1.84,1.17,1);shell.add(halo)
    const beam=new T.Mesh(new T.PlaneGeometry(5,14),new T.MeshBasicMaterial({color:0xffed9f,map:fog,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.37}))
    beam.position.set(d*.96,.16,-6);beam.rotation.x=-Math.PI/2;root.add(beam)
    const jet=new T.Mesh(new T.ConeGeometry(.21,1,10),new T.MeshBasicMaterial({color:0x59fffe}))
    jet.rotation.x=Math.PI/2;jet.position.set(d*.84,.46,2);shell.add(jet)
    return jet
  })
  if(ghost){
    const transparent=new T.MeshBasicMaterial({color:0x76ffee,transparent:true,opacity:.22,depthWrite:false})
    root.traverse(o=>{
      if(o instanceof T.Sprite||o instanceof T.Mesh&&o.geometry instanceof T.PlaneGeometry)o.visible=false
      else if(o instanceof T.Mesh)o.material=transparent
    })
  }
  return {root,animate(c:Car,t:number,preview:boolean){
    shell.rotation.z=c.load*.105
    shell.rotation.x=c.boost?.045:-c.impact*.17
    pet.pose(t,c.boost?'cheer':c.impact?'sulk':'idle',preview?2.73+Math.sin(t)*.25:-c.steer*.67)
    for(const jet of jets){
      jet.visible=!!c.boost||c.v>19&&Math.sin(t*10)>.94
      jet.scale.y=c.boost?1.85+Math.sin(t*46)*.45:.32
      jet.position.z=2+jet.scale.y*.45
      jet.material.color.setHex(c.boost?0x63fffc:gold)
    }
  }}
}
