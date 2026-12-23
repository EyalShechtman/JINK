import * as T from 'three'
import {Batch,cream,gold,ink,sides,orange,texture} from '../../art/shapes'
import type {Context,Animal} from '../../sdk'
import type {Hand} from './index'
import {rivals} from './rules'
const rust=0xae4225,red=0xdf382c,blue=0x2a4563,oak=0x803635
export function roof(ctx:Context){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.05,130)
  const sun=new T.DirectionalLight(0xffca71,3.7)
  sun.position.set(-7,6,-6)
  sun.castShadow=true;sun.shadow.mapSize.set(768,768)
  Object.assign(sun.shadow.camera,{left:-10,right:10,bottom:-9,top:9,near:.2,far:33})
  sun.shadow.normalBias=.014
  scene.add(sun,new T.HemisphereLight(0xfff1cf,0xe28694,1.74))
  const bounce=new T.DirectionalLight(0xffe9ce,1.25);bounce.position.set(3,5,6);scene.add(bounce)
  scene.background=ctx.art.sky('#e8562e','#ffad46')
  const sky=new T.Mesh(new T.PlaneGeometry(162,51),new T.MeshBasicMaterial({map:ctx.art.skyline(),fog:false}))
  sky.position.set(7,-3,-54);scene.add(sky)
  scene.fog=new T.FogExp2(0xff8552,.029)
  const b=new Batch(),box=b.box.bind(b),oval=b.oval.bind(b),rod=b.rod.bind(b)
  for(let j=0;j<22;j++){
    const z=-6+j*.55
    box([0xc76436,0xbc5534,0xdb7a42][j%3],0,-.155,z,19,.3,.54,.025)
    for(const s of sides)for(const x of [1,4,7])b.dot(oak,s*x,.004,z,.043,.008,.043)
  }
  for(const s of sides){
    box(blue,s*6,.24,-5.4,8,.5,.7,.09)
    box(rust,s*6,.53,-5.4,8,.12,.78)
    for(let j=0;j<3;j++){
      const x=s*(5+j*1.4),z=-8-j*6
      box(j%2?red:oak,x,-3,z,5,6,4)
      tower(x,j%2?1.5:0,z,1+j*.2)
    }
    for(let i=0;i<3;i++){
      const x=s*(4.9+i*.92)
      box(oak,x,.4,-2.9,1,.8,.88,.055)
      box(orange,x,.78,-2.9,1.06,.13,.95)
      b.add(new T.BoxGeometry(),rust,x,.42,-2.43,1,.1,.05,s*.59)
    }
    rod(ink,.049,[s*4,3.9,-6],[s*8,3.3,-7],[s*11,5,-8])
    for(let j=0;j<9;j++)oval(j%2?gold:cream,s*(4+j*.45),3.78-.15*j+.01*j*j,-6-j*.11,.088,.122,.088)
  }
  function tower(x:number,y:number,z:number,r:number){
    for(const s of sides)for(const q of sides){
      box(ink,x+s*r*.68,y+.85,z+q*r*.68,.14,3.8,.14)
      rod(blue,.052,[x+s*r*.68,y-.4,z+q*r*.68],[x-s*r*.68,y+2.4,z+q*r*.68])
    }
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12
      b.add(new T.BoxGeometry(),j%3?rust:oak,x+Math.sin(a)*r,y+3.45,z+Math.cos(a)*r,.273*r,2.55,.12,0,a)
    }
    for(const h of [2.3,2.62,4.28,4.57])b.add(new T.CylinderGeometry(r+.1,r+.1,.105,24),ink,x,y+h,z)
    b.add(new T.ConeGeometry(r*1.33,1,24),blue,x,y+5.14,z)
    oval(gold,x,y+5.66,z,.1,.14,.1)
    for(const s of sides)box(gold,x+s*.21,y+2,z+r+.16,.06,5,.07)
    for(let j=0;j<14;j++)box(gold,x,y+j*.32,z+r+.17,.45,.043,.067)
  }
  box(ink,0,.84,-4.4,.18,1.76,.18)
  box(ink,0,1.59,-4.4,2.66,.14,.19)
  b.build(scene,false,true,new T.MeshLambertMaterial({vertexColors:true}))
  const board=new T.Group();scene.add(board);board.position.set(0,1.6,-4.4)
  for(const s of sides)box(ink,s*.85,-.23,0,.06,.5,.07)
  box(oak,0,-.59,0,2.52,.71,.17,.08)
  const lettering=texture(512,128,c=>{
    c.fillStyle='#661f2b';c.fillRect(0,0,512,128);c.fillStyle='#ffda79';c.font='900 84px sans-serif'
    c.textAlign='center';c.fillText('TANK   07',256,94)
  })
  const sign=new T.Mesh(new T.PlaneGeometry(2.4,.6),new T.MeshBasicMaterial({map:lettering}))
  sign.position.set(0,-.59,.095);board.add(sign);b.build(board)
  const weed=new T.Group();scene.add(weed)
  for(let i=0;i<13;i++)b.add(new T.TorusGeometry(.32,.018,5,9),i%3?oak:gold,0,0,0,1,.9,1,i*2,i*.8,i*.6)
  b.build(weed)
  const flag=new T.Group();scene.add(flag);flag.position.set(0,1.6,-4)
  box(ink,0,.51,0,.079,1.15,.079);b.build(flag)
  const cloth=new T.Mesh(new T.BoxGeometry(1.08,.69,.06),new T.MeshBasicMaterial({color:red}))
  cloth.position.set(.56,.75,0);flag.add(cloth)
  const bottle=new T.Group();scene.add(bottle);bottle.position.set(.98,0,.55)
  box(0x167e72,0,.42,0,.4,.75,.39,.12);box(0x167e72,0,.84,0,.19,.39,.19,.055)
  box(gold,0,1.04,0,.22,.085,.22,.02);box(cream,0,.42,0,.41,.32,.4,.05);b.build(bottle)
  // A separate portrait mesh keeps the smooth silhouette out of the wide shot budget.
  const sphere=new T.SphereGeometry(1,56,36)
  function cowboy(animal:Animal,color:string){
    const pet=ctx.art.cast(scene,animal,color)
    const original=[...pet.head.children]
    const portrait=new T.Group();pet.head.add(portrait)
    const fur={Fox:orange,Cat:0xe09952,Mouse:0x918da7,Rabbit:cream,Bear:0xa75132,Panda:cream}[animal]
    const panda=animal==='Panda'
    b.add(sphere,fur,0,0,0,.62,.53,.54)
    b.add(sphere,new T.Color(color).getHex(),0,.265,0,.585,.127,.508)
    b.add(sphere,cream,0,.28,0,.587,.037,.51)
    for(const s of sides){
      if(animal==='Fox'||animal==='Cat')b.add(sphere,cream,s*.24,-.18,.32,.33,.2,.2,s*.29)
      if(panda)b.add(sphere,ink,s*.24,.017,.47,.16,.18,.06,s*.4,s*.3)
      b.add(sphere,0xff8d83,s*.376,-.11,.415,.092,.05,.03,0,s*.65)
      b.add(sphere,panda?cream:ink,s*.222,0,panda?.531:.507,.066,.099,.047)
      b.add(sphere,panda?ink:cream,s*.222-.014,.031,panda?.574:.551,.019,.019,.012)
      b.add(sphere,panda?ink:cream,s*.222+.018,-.021,panda?.575:.551,.009,.009,.009)
    }
    b.add(sphere,cream,0,-.14,.473,.199,.14,.157)
    b.add(sphere,animal==='Mouse'?0xfa9185:ink,0,-.1,.626,.075,.05,.032)
    rod(ink,.012,[-.078,-.18,.607],[0,-.22,.61],[.078,-.18,.607])
    b.build(portrait,false,false)
    const hat=new T.Group();pet.head.add(hat)
    b.add(sphere,ink,0,0,0,.94,.099,.77)
    b.add(sphere,0x813129,0,.043,0,.94,.09,.77)
    box(0xae4828,0,.246,0,1.16,.5,.97,.2)
    box(ink,0,.147,0,1.19,.185,1,.09)
    oval(gold,0,.157,.51,.12,.124,.048)
    b.build(hat)
    const paint=new T.Group();hat.add(paint)
    for(let j=0;j<8;j++)oval(0x34e4cd,Math.sin(j*3)*.16,.22+Math.cos(j*3)*.14,.585,.105,.17,.033,j*.73)
    b.build(paint)
    for(const s of sides)b.add(sphere,ink,s*.23,.129,.5,.133,.033,.049,s*.24)
    b.build(pet.head)
    const gun=new T.Group();pet.grips[1].add(gun)
    box(ink,0,0,.22,.19,.47,.22,.05)
    box(orange,0,.24,.32,.42,.39,.68,.1)
    box(gold,0,.24,.67,.46,.42,.14,.055)
    box(cream,0,.24,.762,.36,.3,.08,.04)
    b.add(sphere,blue,0,.49,.18,.19,.14,.19);b.build(gun)
    return {pet,hat,paint,gun,original,portrait}
  }
  const cast=ctx.players.map(p=>cowboy(p.animal,p.color))
  const bots=cast.length===1?rivals.map((r,i)=>cowboy(r[1],['#38beaf','#ed5765','#ffb221','#349dc1','#c43428','#4860a1'][i])):[]
  const bits=ctx.art.pool(scene,ctx.random)
  const paint=new T.MeshLambertMaterial({vertexColors:true})
  for(const actor of [...cast,...bots])actor.pet.root.traverse(o=>{
    if(o instanceof T.Mesh)o.material=paint
  })
  let last=-1
  return (hands:Hand[],cpu:number,age:number,left:number,elapsed:number,winner:number,rule:number,bells:number)=>{
    const aspect=ctx.screen.view(),t=ctx.now(),soft=ctx.reduced
    const progress=Math.min(1,Math.max(0,elapsed-.28)/1.48),shot=elapsed>0
    const live=hands.filter(h=>!h.out||shot&&h.out&&h.time)
    const pets=cast.concat(bots[Math.min(5,cpu)]||[])
    bots.forEach(p=>p.pet.root.visible=false)
    const spacing=live.length>2?2.02:2.72
    const close=!soft&&left>1.04&&left<2.68&&!shot
    const eyes=left>1.82
    const focus=live[eyes?0:live.length-1]
    pets.forEach(({pet,hat,paint,gun,original,portrait},i)=>{
      const pos=live.indexOf(hands[i])
      pet.root.visible=pos!==-1
      if(pos===-1)return
      portrait.visible=close&&eyes&&focus.index===i
      original.forEach(part=>part.visible=!portrait.visible)
      const x=(pos-(live.length-1)/2)*spacing*(live.length===3?1.32:1)
      const lose=progress>0&&winner>=0&&(hands.length>2?hands[i].out:i!==winner)&&rule!==3
      pet.root.position.set(x,0,live.length===4&&Math.abs(x)<2?1.24:0)
      pet.root.rotation.y=x<0?.83:-.83
      pet.pose(t,shot?i===winner?'cheer':'sulk':'idle',x<0?.22:-.22,.02)
      gun.visible=!shot||i!==winner;gun.rotation.x=shot?-.1:.97;gun.rotation.y=x<0?.35:-.35
      hat.position.set(0,.41,0);hat.rotation.set(0,0,0)
      if(lose){
        // Move in world space so the bowed head cannot swing the brim through the face.
        const u=soft?0:progress
        const away=Math.sign(x)||1
        const y=2.25+u*(6.1-7.5*u)
        pet.head.worldToLocal(hat.position.set(x+away*2.9*u,y,pet.root.position.z-3.4*u))
        hat.rotation.set(-.4+.3*Math.sin(u*6),0,away*u*2.7)
      }
      paint.visible=lose
    })
    if(progress>0&&last<=.28&&!soft)bits.burst(new T.Vector3(rule===3?.98:0,1.7,.7),40,0x22dfcf,5)
    bits.step(shot?Math.max(0,elapsed-Math.max(0,last)):.05)
    last=shot?elapsed:-1
    board.rotation.z=soft?0:.12*Math.sin(3*t)
    const x=focus?pets[focus.index].pet.root.position.x:0
    weed.visible=!close;sky.position.x=close?Math.sign(x)*(eyes?52:33):7
    weed.position.set(soft?-4:age*2%15-7.5,.37+.08*Math.abs(Math.sin(t*6)),1.9)
    weed.rotation.z=soft?0:-age*5
    flag.visible=rule===2&&bells>0;cloth.material.color.setHex(bells===1?0x2786ee:0xf72319)
    bottle.visible=rule===3;bottle.rotation.z=shot&&winner>=0?progress*1.54:0
    camera.position.set(close?x-Math.sign(x)*(eyes?1.36:1.65):soft?0:Math.sin(age*.5)*.52,close?eyes?1.75:.86:1.86,close?eyes?1.37:2.92:Math.max(8.6,(live.length>2?15:13)/aspect)-(soft?0:progress*.83))
    camera.lookAt(close?x:0,close?eyes?1.73:.62:1.38,0)
    ctx.screen.draw(scene,camera)
  }
}
