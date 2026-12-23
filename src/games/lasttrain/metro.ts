import {finale} from './rules'
import {laundry} from './burst'
import * as T from 'three'
import {Batch,cream,ink,orange,gold,sides,texture} from '../../art/shapes'
import type {Context} from '../../sdk'
const mint=0x38d8be, plum=0x902859, berry=0xf23957, blue=0x265493
function sign(parent:T.Object3D,name:string,x:number,y:number,z:number,w:number,h:number){
  const map=texture(512,128,c=>{
    c.fillStyle='#141d42';c.fillRect(0,0,512,128)
    c.fillStyle='#ffd155';c.textAlign='center';c.font='900 80px sans-serif';c.fillText(name,256,92,475)
  })
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  panel.position.set(x,y,z);parent.add(panel)
}
function carriage(stage:number){
  const g=new T.Group(),b=new Batch(),box=b.box.bind(b)
  const car=stage===1,vault=stage===3,W=car?3.2:6,H=car?5:7
  box(vault?0x643157:car?0x29767b:0x476693,0,-.18,0,W*2,.34,12)
  for(let i=-5;i<=6;i++)box(ink,0,0,i,W*2,.015,.026)
  for(const s of sides){
    box(gold,s*(W-1),0,0,.22,.04,12)
    for(let i=-5;i<=6;i++)box(cream,s*(W-.65),0,i,.22,.035,.52)
    if(!stage&&s===-1){
      box(cream,-5.6,2.3,0,2.7,4.44,11.94,.28)
      box(berry,-4.2,1.03,0,.16,1.5,11.72,.08)
      box(orange,-4.2,4.1,0,.22,.28,11.74,.1)
      for(const z of [-4,0,4]){
        box(ink,-4.21,2.78,z,.18,1.8,3.42,.09)
        box(blue,-4.16,2.78,z,.15,1.58,3.18,.06)
        box(gold,-4.03,3.39,z,.1,.11,2.6)
        box(cream,-4,2.78,z,.15,1.71,.09)
      }
      continue
    }
    box(ink,W*s,H/2,0,.2,H,12)
    box(car?mint:plum,W*s,H-1,0,.42,.42,12)
    box(cream,W*s,.4,0,.42,.18,12)
    for(let i=-4;i<=4;i+=4){
      const x=(W-.18)*s
      box(car?cream:blue,x,H*.46,i,.24,H*.73,3.94,.08)
      box(ink,x-.13*s,2.75,i,.28,2.35,3.36,.13)
      box(vault?plum:0x164271,x-.15*s,2.75,i,.31,2.1,3.1,.12)
      for(let k=0;k<5;k++)box(k%2?gold:mint,x-.31*s,2.12+(k%3)*.31,i-1+k*.47,.05,.12,.29)
      if(vault){
        for(let j=0;j<4;j++)for(let k=0;k<3;k++){
          box([orange,blue,mint,berry][(j+k)%4],x-.5*s,.7+j*1.22,i+k*1.2-1.2,.9,1.17,1.17,.1)
          box(gold,x-.96*s,.77+j*1.22,i+k*1.2-1.2,.1,.12,.45)
        }
      }else{
        box(orange,x-.54*s,.8,i,.95,.44,3.61,.14)
        box(berry,x-.36*s,1.32,i,.33,.8,3.61,.13)
        box(gold,x-1.08*s,H/2,i+1.88,.095,H,.095)
        b.add(new T.TorusGeometry(.185,.042,6,20),gold,x-1.08*s,H-1.01,i)
        box(ink,x-1.08*s,H-.4,i,.08,.86,.08)
      }
    }
    box(ink,s*(W-1.38),H/2,-6,.32,H,.45,.08)
    box(car?mint:orange,s*(W-1.38),2,-5.74,.34,2.9,.09)
    box(ink,s*1.36,H-.24,0,.65,.2,12)
    for(const i of [-4,0,4])box(cream,s*1.36,H-.36,i,.44,.13,3.65,.05)
  }
  box(0x28385e,0,H,0,W*2,.2,12)
  box(ink,0,H-.55,-6,W*2,.7,.58)
  if(!vault)box(gold,0,H-1,-6,4,.99,.55,.12)
  if(!vault)sign(g,car?'M  •  NIGHT LINE':'09   CENTRAL   ↓',0,H-1,-5.69,3.84,.85)
  b.build(g,false,true)
  return g
}
function prop(k:number){
  const obj=new T.Group(),b=new Batch(),box=b.box.bind(b),oval=b.oval.bind(b)
  if(k===0){
    box(plum,0,0,0,1.83,1.52,.92,.2)
    box(orange,0,.08,.1,1.76,1.34,.85,.17)
    b.rod(gold,.09,[-.41,.7,0],[-.35,1,0],[.35,1,0],[.41,.7,0])
    for(const s of sides){
      box(gold,.62*s,.04,.14,.17,1.43,.85,.06)
      oval(ink,s*.56,-.76,0,.16,.18,.18)
    }
  }else if(k===1){
    b.rod(gold,.072,[0,.91,0],[0,-.82,0],[.32,-.91,0],[.38,-.62,0])
    for(let i=-2;i<=2;i++)oval(i%2?berry:0xff9168,i*.36,.32,0,.36,.57-Math.abs(i)*.09,.71,-i*.44)
    oval(gold,0,.89,0,.09,.16,.09)
  }else if(k===2){
    box(mint,0,.06,0,.99,1.62,.74,.3)
    box(cream,0,.72,0,1.17,.43,.81,.17)
    box(berry,0,.72,0,1.19,.14,.83,.05)
    oval(mint,.29,-.58,0,.8,.44,.42)
    oval(berry,.85,-.58,0,.38,.41,.43)
  }else if(k===3){
    box(ink,0,.16,-.15,2.08,1.36,1.22,.25)
    box(plum,0,.35,.2,1.94,.85,.68,.15)
    box(gold,0,.81,0,2.2,.1,1.42,.05)

    for(const s of sides){
      box(ink,s*.83,-.68,0,.18,.76,.19)
      oval(gold,s*.83,-1,0,.15,.12,.15)
    }
  }else if(k===4){
    box(blue,0,0,0,1.36,2,.74,.13)
    box(ink,0,.24,.38,1.17,1.24,.08)
    for(let i=-1;i<=1;i++)for(let j=0;j<2;j++)box([orange,mint,gold][i+1],i*.33,j*.55,.46,.26,.44,.15,.07)
    box(ink,0,-.69,.38,.95,.27,.06)
  }else if(k===5){
    oval(ink,0,0,0,.84,.84,.43);oval(gold,0,0,.2,.72,.72,.41);oval(cream,0,0,.47,.54,.54,.3)
  }else if(k===6){
    box(mint,0,0,0,.95,1.73,.84,.13)
    box(ink,0,.44,.4,.72,.52,.15,.04);box(gold,.53,.03,.48,1.67,.18,.14,.05)
  }else{
    box(gold,0,0,0,2,.86,.24,.09);sign(obj,'EXIT   ↗',0,0,.14,1.9,.74)
  }
  if(k<4)for(const s of sides){
    oval(cream,.238*s,.22,.563,.208,.255,.105)
    oval(ink,.205*s,.19,.66,.096,.149,.052)
    oval(cream,.205*s-.03,.25,.71,.031,.045,.028)
    b.add(new T.BoxGeometry(),ink,.241*s,.433,.667,.52,.115,.12,s*.38)
    oval(berry,.42*s,.025,.599,.105,.05,.04)
  }
  b.build(obj)
  const jaw=new T.Group();obj.add(jaw)
  if(k<4){
    const w=k===3?1.95:k===0?1.02:.56
    box(ink,0,-.22,.57,w,.32,.21,.1)
    for(let i=0;i<(k===3?13:4);i++){
      const x=w*((i+.5)/(k===3?13:4)-.5)
      box(cream,x,-.14,.69,w/(k===3?14:5),.16,.11,.02)
      if(k===3&&i%3)box(ink,x-.06,-.1,.76,.074,.12,.08)
    }
    b.build(jaw)
  }
  if(k===3){
    const lid=new T.Group()
    lid.position.set(-1.06,.92,0)
    box(ink,1.06,0,0,2.19,.13,1.44,.04)
    b.build(lid);obj.add(lid)
  }
  if(k<3){
    for(const s of sides){
      oval(0xffdb4b,.238*s,.22,.563,.218,.263,.114)
      oval(ink,.205*s,.19,.665,.096,.149,.054)
    }
    b.build(obj,false,false,new T.MeshBasicMaterial({vertexColors:true}))
  }
  return {obj,jaw}
}
export function metro(ctx:Context){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(53.13,1,.1,90)
  scene.background=ctx.art.sky('#192841','#d85976')
  const light=new T.DirectionalLight(0xffe4af,2.45)
  light.position.set(4,8,3);light.target.position.set(0,1,-5)
  light.castShadow=true;Object.assign(light.shadow.camera,{left:-9,right:9,top:8,bottom:-8,near:.1,far:30})
  light.shadow.bias=-.001
  const fill=new T.HemisphereLight(0xfff3e1,0x9674cd,1.8)
  const rim=new T.DirectionalLight(0x67ebff,0)
  rim.position.set(1,5,-10)
  const beams=ctx.players.map(()=>{
    const spot=new T.PointLight(0xffe7c6,0,2.1,1.6)
    cam.add(spot);return spot
  })
  scene.add(cam,light,light.target,fill,rim)
  const sets=[0,1,2,3].map(k=>{
    const root=new T.Group();scene.add(root)
    if(k===2){
      const b=new Batch()
      for(let i=-6;i<=6;i++){
        b.box(blue,i*5,3,-9,4.94,10,1)
        b.box(ink,i*5,3,-8,.45,10,1)
        b.box(i%2?mint:gold,i*5,3,-7.48,.26,4,.11)
        for(const y of [1,4.8])b.box(plum,i*5,y,-7,5,.17,.19)
      }
      b.build(root,false)
    }else{
      const segment=carriage(k)
      for(let i=-1;i<5;i++){
        const section=segment.clone();section.position.z=-i*12;root.add(section)
      }
    }
    return root
  })
  // One sign suspended at the far end of the vault, below the centred meter.
  const vaultSign=new T.Group()
  scene.add(vaultSign)
  sign(vaultSign,'LOST   +   FOUND',0,5.83,-12.3,3.84,.85)
  const frame=new T.Group(),b=new Batch()
  b.box(gold,0,5.83,-12.5,4,.99,.28,.06);b.build(vaultSign,false)
  cam.add(frame)
  for(const s of sides){
    b.box(ink,0,s*2.27,-4,16,1.45,.34,.15)
    b.box(gold,0,s*1.62,-3.8,16,.08,.1)
    b.box(mint,s*3.03,0,-4,.4,4,.45,.12)
  }
  b.build(frame,false)
  const models=Array.from({length:8},(_,k)=>prop(k))
  const actors=models.map(m=>Array.from({length:13},()=>{
    const o=m.obj.clone();cam.add(o);o.visible=false;return o
  }))
  const sparks=new T.Group();cam.add(sparks)
  const bits=ctx.art.pool(sparks,ctx.random)
  scene.fog=new T.FogExp2(0x273260,.056)
  function place(x:number,y:number,aspect:number){return new T.Vector3(x*aspect*2.6,-y*2.6,-5.2)}
  const debris=new T.Group();cam.add(debris)
  const fx=laundry(debris,ctx.reduced)
  const piano=models[3].obj.clone(),shower=new T.Group()
  piano.visible=shower.visible=false
  debris.add(piano,shower)
  const pieces=Array.from({length:25},(_,i)=>{
    const key=i<13
    const part=key?new T.Group():models[(i-13)%3].obj.clone()
    if(key){
      b.box(cream,0,0,0,.15,.34,.12,.025)
      if(i%3)b.box(ink,-.05,.09,.07,.074,.18,.08)
      b.build(part,false)
    }else part.children[2].visible=false
    shower.add(part)
    return part
  })
  function spill(age:number){
    const {open,slam}=finale(age),soft=ctx.reduced
    piano.children[2].rotation.z=soft?0:open*.94
    piano.children[1].visible=age<.18
    const squash=slam?Math.min(1,(age-1)*10):0
    piano.scale.y=shower.scale.y*(1-.58*squash)
    piano.position.y=shower.position.y-shower.scale.y*.54*squash
    piano.rotation.z=soft?0:.11*Math.sin(32*age)*Math.max(0,1-age)
    if(slam&&!soft)piano.position.y-=6*(age-1)**2
    pieces.forEach((part,i)=>{
      const key=i<13,u=age-(key?.18:.32+(i-13)*.065)
      part.visible=!soft&&u>=0&&u<1.48
      if(!part.visible)return
      const lane=key?(i-6)/6:(((i*7)%12)-5.5)/5.5
      const x=key?lane*.89:0
      part.position.set(x+lane*u*4.5,(key?-.22:.75)+u*(5+i%4*.69-7*u),.86+u*.66)
      part.rotation.set(u*(i%4+1),u*(key?5:1),lane*u*6)
      part.scale.setScalar(key?1.18:Math.min(.34,u*3))
    })
  }
  // Luggage stays in front of the carriage walls, even on the outside of a bend.
  let fresh=true
  for(const root of [...actors.flat(),debris,sparks])root.traverse(o=>{
    if(o instanceof T.Group)o.renderOrder=3
    if(o instanceof T.Mesh)o.onBeforeRender=renderer=>{
      if(fresh){renderer.clearDepth();fresh=false}
    }
  })
  return {bits,place,step:fx.step,
    crash(a:{x:number,y:number,r:number},aspect:number){
      piano.visible=shower.visible=true
      piano.position.copy(place(a.x,a.y,aspect));shower.position.copy(piano.position)
      piano.scale.setScalar(a.r*2.6);shower.scale.copy(piano.scale)
      fx.burst(piano.position.clone().add(new T.Vector3(0,-a.r*1.2,a.r*2.55)),a.r*1.18)
    },
    unpack(a:{x:number,y:number,r:number},aspect:number){fx.burst(place(a.x,a.y,aspect),a.r*2.6)},
    draw(t:number,stage:number,targets:{x:number,y:number,r:number,k:number,flash:number}[],kick:number,branch:number,crew:{x:number,y:number,kick:number}[],defeat:number){
    const aspect=ctx.screen.view(),soft=ctx.reduced
    sets.forEach((root,i)=>{
      root.visible=i===stage
      root.position.z=i===2?0:((t+10)*(soft?.48:[1.6,branch<0?1.45:3.65,0,.68][i]))%12
      root.position.x=i===2?((t+10)*(soft?2:10))%10:0
    })
    light.color.setHex(stage===1&&branch<0?0x88ffe9:stage===3?0xffb183:0xffe4af)
    const dark=stage===2&&t%12>4
    fill.intensity=dark?.14:1.8;light.intensity=dark?.11:2.45;rim.intensity=dark?6.3:0
    beams.forEach((spot,i)=>{
      const {x,y,kick}=crew[i]
      spot.position.set(2.6*x*aspect,-2.6*y,-4.05)
      spot.intensity=dark?5+kick*42:0
    })
    vaultSign.visible=stage===3
    if(defeat>=0)spill(defeat)
    frame.visible=stage===2
    cam.position.set(soft?0:Math.sin(t*.54)*.54,2.45+.38*Math.cos(.33*t),0)
    cam.rotation.set(.038*Math.cos(t*.37)+(soft?0:kick*.16),soft?0:Math.sin(t*.38)*.15*branch,soft?0:.024*Math.sin(t*.83))
    const count=models.map(()=>0)
    for(const a of targets){
      const o=actors[a.k][count[a.k]++]
      if(!o)continue
      o.position.copy(place(a.x,a.y,aspect));o.scale.setScalar(a.r*2.6)
      o.rotation.set(.09,.26*Math.sin(t*3+a.x)-a.x*.36,a.flash*1.4+.09*Math.sin(4*t+a.y))
      if(a.k===3)o.children[2].rotation.z=.15
      if(a.k<3)o.children[2].visible=dark
      o.children[1].position.y=-.09*(1+Math.sin(t*8+a.x*4))
      if(a.k===1)o.scale.x*=1+.2*Math.sin(t*12)
    }
    actors.forEach((list,i)=>list.forEach((o,j)=>o.visible=j<count[i]))
    fresh=true;ctx.screen.draw(scene,cam)
  }}
}
