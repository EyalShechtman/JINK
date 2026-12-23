import {ringside} from './ringside'
import * as T from 'three'
import {art,type Context,type Animal} from '../../sdk'
import type {Fighter} from "./fight"
const {Batch,ink,cream,gold,sides}=art
const red=0xe93222,sea=0x086257
function glove(parent:T.Object3D,color:number,s:number){
  const g=new T.Group(),b=new Batch()
  parent.add(g)
  b.box(color,0,0,0,.6,.59,.55,.21)
  b.oval(color,-s*.24,-.08,.04,.13,.2,.18,-s*.46)
  b.box(ink,0,-.29,0,.44,.16,.4,.06)
  b.box(cream,0,-.38,0,.46,.16,.43,.045)
  b.box(color,0,-.37,.215,.25,.105,.02,.01)
  b.box(gold,0,-.27,0,.45,.03,.41,.01)
  b.oval(ink,0,-.49,-.06,.17,.13,.17)
  b.build(g,true,true,new T.MeshStandardMaterial({vertexColors:true,roughness:.34}))
  return g
}
export function ring(ctx:Context,i:number){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.05,90),b=new Batch()
  const key=new T.DirectionalLight(0xffdfaa,2.4)
  key.position.set(-4,7,3);key.castShadow=true;key.shadow.normalBias=.015
  Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3})
  const rim=new T.DirectionalLight(0xff9f3d,3.7);rim.position.set(1,3,-5)
  scene.add(key,rim,new T.HemisphereLight(0xfff5e4,0x87a7ce,1.52))
  scene.background=art.texture(1536,768,c=>{
    const sky=c.createLinearGradient(0,0,0,530)
    sky.addColorStop(0,'#094742');sky.addColorStop(.48,'#ef8852');sky.addColorStop(.75,'#ffdb79');sky.addColorStop(.76,'#166961');sky.addColorStop(1,'#112338')
    c.fillStyle=sky;c.fillRect(0,0,1536,768)
    c.fillStyle='#fff8bd';c.beginPath();c.arc(1110,321,79,0,7);c.fill()
    for(let j=0;j<2;j++)for(let x=0;x<1536;x+=38){
      const y=240+120*ctx.random()+j*35
      c.fillStyle=j?'#285058':'#bc6452';c.fillRect(x,y,36,406-y)
      for(let u=x+5;u<x+32;u+=9)for(let v=y+9;v<400;v+=13)if(ctx.random()<.35){
        c.fillStyle='#ffcc63';c.fillRect(u,v,4,7)
      }
    }
    for(let j=0;j<650;j++){
      c.fillStyle=j%3?'#419186':'#ffc366';c.fillRect(ctx.random()*1536,408+ctx.random()*130,ctx.random()*55,2)
    }
  })
  b.box(0x074338,0,-.15,0,9,.3,9)
  // Broken pools of amber light on wet canvas.
  for(let n=0;n<85;n++){
    const x=(n%2?1:-1)*(1.47+ctx.random()*.85)
    b.dot(n%3?0x367562:0xb78d47,x,.003,ctx.random()*5-2,.03+ctx.random()*.2,.004,.016)
  }
  for(const r of [1.45,1.6,3.4])b.add(new T.TorusGeometry(r,.023,6,72),gold,0,.002,0,1,1,1,0,0,Math.PI/2)
  for(const s of sides){
    b.box(ink,s*3,1,-2.7,.29,2.6,.3,.09)
    b.box(s<0?red:sea,s*3,1.25,-2.55,.47,1.82,.45,.13)
    for(let j=0;j<4;j++){
      const y=.34+j*.45
      b.rod([ink,cream,sea,red][j],.047,[0,y,-2.7],[3*s,y,-2.7],[3*s,y,3])
      for(let k=0;k<3;k++)b.box(cream,s*3,.85+k*.42,-2.32,.38,.08,.04)
    }
    b.box(ink,s*9,3,-14,1.3,10,2)
    b.rod(ink,.3,[s*9,2,-14],[s*5,5,-14])
    b.rod(ink,.3,[s*9,2,-14],[s*13,5,-14])
    b.rod(ink,.024,[0,3.3,-3],[s*3,2.76,-3],[s*6,3.45,-3])
  }
  b.box(ink,0,5.5,-14,50,1.3,3)
  for(let x=-22;x<=22;x+=2)b.rod(ink,.17,[x,6,-14],[x+1,7,-14],[x+2,6,-14])
  b.build(scene,false)
  for(const s of sides)for(let j=0;j<=12;j++)
    b.dot(j%3?0xffdf6b:cream,s*j*.48,2.7+.55*((j-6)/6)**2,-3,.07,.1,.07)
  b.build(scene,false,false,new T.MeshBasicMaterial({vertexColors:true}))
  const react=ringside(scene),lamp=new T.Group()
  scene.add(lamp)
  lamp.position.set(-1.88,5,-1)
  b.rod(ink,.018,[0,0,0],[0,-2.3,0])
  b.add(new T.CylinderGeometry(.11,.41,.25,24),sea,0,-2.32,0)
  b.oval(gold,0,-2.45,0,.41,.063,.41);b.build(lamp,false)
  b.oval(cream,0,-2.48,0,.32,.09,.32);b.build(lamp,false,false,new T.MeshBasicMaterial({vertexColors:true}))
  const versus=ctx.players.length===2,p=ctx.players[i],other=ctx.players[1-i]
  const pets=(versus?[other.animal]:['Bear','Cat','Panda'] as Animal[]).map((animal,j)=>{
    const pet=art.cast(scene,animal,versus?other.color:[sea,0xa72642,ink][j])
    for(const s of sides)b.oval(ink,s*.22,.123,.511,.137,.032,.036,s*.31,s*.26)
    b.box(ink,0,-.236,.572,.242,.115,.086,.04)
    b.box(j===1?gold:cream,0,-.224,.619,.187,.061,.025,.012)
    b.build(pet.head)
    pet.grips.forEach(g=>{g.parent!.visible=false})
    return pet
  })
  const coach=art.cast(scene,'Mouse',0xe46520)
  coach.root.position.set(0,0,.86);coach.root.scale.setScalar(.78)
  const bag=new T.Group()
  scene.add(bag)
  b.box(red,0,1.4,0,1.17,2.55,1.13,.43)
  for(const s of sides){
    b.rod(ink,.046,[s*.28,2.6,0],[0,3.4,0],[0,6,0])
    b.box(ink,0,1.4+s*.84,0,1.2,.23,1.16,.09)
    b.add(new T.TorusGeometry(.23,.045,8,32),cream,0,1.4+s*.36,.57)
  }
  b.build(bag)
  const mine=sides.map(s=>glove(scene,i?0x1371cb:red,s))
  const theirs=sides.map(s=>glove(scene,i?red:0x1371cb,s))
  const bits=art.pool(scene,ctx.random),impact=new T.Vector3(0,1.65,.62)
  let hurt=0,last=0,damage=0,downTime=0,ringTime=0
  return function draw(a:Fighter,o:Fighter,level:number,work:boolean,fall:number,rest:boolean,frozen:boolean){
    const dt=ctx.now()-last
    last=ctx.now()
    if(!frozen)ringTime+=dt
    const t=ringTime,pet=pets[versus?0:level],motion=+!ctx.reduced
    const own=fall===i,foe=fall===1-i
    const style=versus||work?0:level
    const speed=[2.3,5.6,1.55][style],width=[1,.84,1.18][style],height=[1,.94,1.07][style]
    rim.color.setHex([0xff9f3d,0xff4f8e,0x4ef5fa][style])
    key.color.setHex([0xffdfaa,0xffb59b,0xe9deff][style])
    scene.backgroundIntensity=[1,.71,.36][style]
    const jolt=o.hurt*motion,bob=Math.sin(t*speed*2)*.046*motion
    const bash=o.hurt>hurt||a.damage>damage&&o.hurt>0
    const lean=Math.sin(t*speed)*[.12,.4,.07][style]*motion
    const x=-o.lean*.65+lean
    downTime=foe?Math.min(1,downTime+dt*3.6):0
    const y=foe?-.72*downTime:o.duck?-.42:bob
    const stagger=react(t,frozen?0:dt,bash,x,y,foe,motion)*motion
    if(!frozen)bits.step(dt)
    if(bash&&motion)bits.burst(impact.set(x-a.hand*.56,1.69,.74),6,a.move===4?gold:0xc8fbff,4)
    hurt=o.hurt;damage=a.damage
    lamp.rotation.z=motion*.13*Math.sin(t*1.7)
    coach.root.visible=rest
    if(rest)coach.pose(t,'cheer',0)
    bag.visible=work;bag.rotation.z=jolt*.46
    pets.forEach(x=>x.root.visible=x===pet&&!work&&!rest)
    pet.root.position.set(x-stagger*.29*a.hand,y,-jolt-.25*stagger)
    pet.root.scale.set(width*(1+jolt*.87),height*(1-jolt*1.12),1)
    pet.root.rotation.z=foe?.48*downTime:stagger*.23*a.hand+lean*.24
    pet.root.rotation.y=style===1?.41+lean*.4:style===2?-.29:0
    pet.pose(t,foe||jolt||rest?'sulk':'idle',-x*.3,0)
    pet.head.rotation.z+=jolt*1.64*a.hand;pet.head.rotation.y-=pet.root.rotation.y
    const aspect=ctx.screen.view(i,ctx.players.length),z=Math.max(versus?4.05:3.7,2.37/aspect)
    camera.position.set(a.lean*.7,own?.52:a.duck?1.12:1.63,z+a.hurt*motion*1.55-stagger*.16)
    camera.lookAt(0,foe?1.37-.48*downTime:versus?1.52:1.37,0);camera.rotation.z+=own?.59:motion*(a.lean*.12+a.hurt*.49+stagger*.047*a.hand)
    for(const [j,s] of sides.entries()){
      const reach=(f:Fighter,side:number)=>f.hand===side?Math.min(1,(.36-f.extend)*8,f.extend*5):0
      const ext=reach(a,s),hit=reach(o,-s),tell=o.hand===-s?o.wind:0
      const g=mine[j],h=theirs[j]
      g.position.set(camera.position.x*.6+s*(Math.min(.74,aspect*.65)*(1-ext)+.16*ext+(a.move===1?.31:0)*Math.sin(ext*Math.PI)),(versus?1.29:1.09)+bob+(a.move===3?-.24:.42)*ext-a.wind*.08-(a.duck?.39:0),z-1.65-ext*(z-2.65)-a.wind*.3)
      g.visible=!rest&&!own&&downTime<1
      g.position.y-=downTime*2.5
      g.rotation.set(-.38-ext*.63,.12*s,s*(.27+ext*(a.move===1?1:0)))
      h.visible=!work&&!rest
      const guard=style===1?s*.16:style===2?.065:0
      const drawBack=style===1?-.46:style===2?.19:.39
      h.position.set(x+s*(width*.61+tell*(style===2?.5:.31)-hit*.55),y+1.29+guard-bob-(foe?.43:0)+hit*(o.move===3?-.28:.37)+tell*drawBack,.52+hit*1.57-tell*.27)
      h.scale.setScalar(width+tell*.22)
      g.scale.set(1+ext*jolt*.8,1-ext*jolt*.82,1)
      h.rotation.set(.34+hit,.25*s,-s*(.21+tell*.64))
    }
    ctx.screen.draw(scene,camera,i,ctx.players.length)
  }
}
