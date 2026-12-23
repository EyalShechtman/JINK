import * as T from 'three'
import {art} from '../../sdk'
import {blocks,boxes,landing,letters,thermals,rings,type Plane,type Point} from './physics'
const {gold,cream,ink,sides,texture}=art
const red=0xff492b,sea=0x187f93,leaf=0x32af77
function sunrise(random:()=>number){
  return texture(2048,1024,c=>{
    const g=c.createLinearGradient(0,0,0,680)
    g.addColorStop(0,'#3f97c9');g.addColorStop(.48,'#ffad81');g.addColorStop(.76,'#ffe6a8');g.addColorStop(1,'#ffc3a0')
    c.fillStyle=g;c.fillRect(0,0,2048,1024)
    for(let i=6;i>=0;i--){
      c.fillStyle=i?'#fff5b11b':'#fff9d4'
      c.beginPath();c.arc(1204,268,95+i*i*7,0,7);c.fill()
    }
    for(let j=0;j<35;j++){
      c.fillStyle='#fff3d292';c.beginPath();c.ellipse(random()*2048,110+random()*390,30+random()*200,1+random()*9,0,0,7);c.fill()
    }
    for(let j=0;j<3;j++)for(let x=0;x<2048;x+=23){
      c.fillStyle=['#f4a188','#e68677','#a07b90'][j]
      c.fillRect(x,468+j*79-random()*130,22+random()*54,700)
    }
  })
}
export function city(scene:T.Scene,random:()=>number){
  const sky=sunrise(random);scene.background=sky
  scene.fog=new T.Fog(0xffcaab,42,223)
  const b=new art.Batch(),box=b.box.bind(b),dot=b.dot.bind(b)
  const basic=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const matte=new T.MeshLambertMaterial({vertexColors:true})
  const group=new T.Group();scene.add(group)
  const cloth=[0xff7063,cream,gold,0x47d1b9]
  const templates=Array.from({length:8},(_,i)=>{
    const paint=[0xff9960,0xffce74,0xf58381,0x68c0bf,0xffbb99,0x5ca0bc,0xf5c49a,0xffbd6c][i]
    box(paint,0,-50,0,28,100,32)
    box(cream,0,-.5,0,28.8,1,32.8)
    box(0xc77265,0,.06,0,27.4,.12,31.5)
    for(const d of sides){
      for(let j=0;j<15;j++){
        const y=-3.6-j*5.5
        box(j%3?sea:0x315978,0,y,d*16,25,2.75,.1)
        box(0x386281,d*14,y,0,.12,3,29)
        if(j%3===0){
          box(cream,0,y-1.56,d*16,27,.38,1.8)
          box(cream,d*14,y-1.56,0,1.8,.38,31)
        }
      }
      for(let j=-2;j<=2;j++){
        box(paint,j*4.8,-43,d*16,.66,85,.24)
        box(paint,d*14,-43,j*5.4,.24,85,.67)
      }
      box(cream,d*13.8,.42,0,.54,.86,32)
      box(cream,0,.42,d*15.8,28,.86,.54)
    }
    box(cream,7,1.7,-9,9,3.4,8,.32)
    box(sea,7,1.7,-4.92,3,3.23,.18)
    for(let j=0;j<3;j++){
      box(sea,-9+j*3,1,-11,2.5,2,4)
      box(cream,-9+j*3,2,-11,2.8,.38,4.3)
    }
    if(i%2===0||i===7){
      for(const d of sides)for(let j=-1;j<=1;j++){
        if(i===7&&j!==-1)continue
        const x=d*10,z=j*8
        box(cream,x,.6,z,4,1.2,6)
        box(0x994644,x,2,z,.6,4,.6)
        dot(j?leaf:0x119875,x,4,z,2.6,2.8,2.52)
        dot(0x83cd63,x+.7,5,z,1.8,2.6,1.8)
        for(let k=0;k<4;k++)dot(gold,x+Math.cos(k)*1.85,4.8,z+Math.sin(k)*1.85,.39)
      }
    }
    if(i%3===1&&i!==7){
      for(const d of sides)box(ink,d*9,3,8,.23,6,.23)
      b.rod(ink,.08,[-9,5.9,8],[0,5.36,8],[9,5.9,8])
      for(let j=0;j<6;j++){
        const x=j*2.74-6.9,y=4+Math.abs(x)*.063
        box(cloth[j%4],x,y,8,2.2,2.73,.24)
        box(cream,x,y-.8,8,2.24,.2,.28)
      }
    }
    if(i===5){
      box(gold,2,11,-5,1.6,22,1.6);box(red,2,18,-5,4,4,3)
      box(gold,6,21,-5,35,1.35,1.6);box(ink,17,16,-5,.18,10,.18)
      box(red,17,10,-5,3,2.4,2.4)
      b.rod(ink,.12,[-10,21,-5],[2,27,-5],[22,21,-5])
    }
    const model=b.build(group,false,false,matte);group.remove(model);return model
  })
  const sign=texture(512,180,c=>{
    c.fillStyle='#e64930';c.fillRect(0,0,512,180);c.fillStyle='#ffedb2';c.font='900 119px sans-serif';c.fillText('JINK',26,132)
    c.beginPath();c.moveTo(365,90);c.lineTo(488,28);c.lineTo(427,151);c.lineTo(412,103);c.fill()
  })
  const billboard=new T.Mesh(new T.PlaneGeometry(22,7),new T.MeshBasicMaterial({map:sign,side:T.DoubleSide}))
  const towers=blocks.map((a,i)=>{
    const g=templates[a.garden?7:(i*17+Math.floor(i/10))%7].clone()
    g.position.set(a.x,a.y,a.z);g.scale.x=a.w/14
    if(i%11===4){const ad=billboard.clone();ad.position.set(0,-6,16.6);g.add(ad)}
    group.add(g);return g
  })
  box(0x199eb3,0,-.34,-400,1600,.5,2200)
  for(let i=0;i<1000;i++){
    const x=random()*48-24,z=random()*1100-950
    box(i%4?0x64d8cb:cream,x,.01,z,.55+random()*4,.035,.22+random()*.33)
  }
  for(const d of sides){
    box(0xbd625c,d*138,-.1,-400,232,1.5,1200)
    box(0xffbc8d,d*22,.65,-400,2,2,1200)
  }
  b.build(scene,false,false,basic)
  for(let i=0;i<14;i++){
    const x=i%2?-18:18,z=-62*i
    box(cream,x,.6,z,3,1.2,8,.33);box(red,x,1.3,z,3.2,.38,8)
    box(sea,x,2,z,2.4,1.6,4);box(cream,x,2.8,z,2.8,.26,4)
  }
  box(cream,0,6,landing.z,34,12,34,.4)
  for(const side of sides)for(const y of [3,8]){
    box(sea,0,y,landing.z+side*17,31,3,.15)
    box(sea,side*17,y,landing.z,.15,3,31)
    for(let x=-14;x<=14;x+=4){
      box(cream,x,y,landing.z+side*17,.45,3,.3)
      box(cream,side*17,y,landing.z+x,.3,3,.45)
    }
  }
  box(red,0,10.7,landing.z,34.3,.84,34.3)
  box(sea,0,12,landing.z,32,.2,32)
  b.add(new T.TorusGeometry(11,.65,6,36),cream,0,12.2,landing.z,1,1,1,0,0,Math.PI/2)
  box(gold,0,12.4,landing.z,3,.1,12)
  for(const d of sides)b.add(new T.BoxGeometry(),gold,d*2.4,12.4,landing.z-4,7,.1,2,0,-d*.8)
  b.build(scene,false,false,matte)
  const place=(a:Point,g:T.Object3D)=>{g.position.set(a.x,a.y,a.z);scene.add(g)}
  function envelope(color:number){
    box(color,0,0,0,5.8,3.9,.56,.2)
    for(const d of sides)b.add(new T.BoxGeometry(),red,d*1.35,.73,0,3.5,.27,.62,d*.6)
    box(red,0,-.35,0,.72,.69,.69)
  }
  const mail=boxes.map((a,i)=>{
    box(red,0,-2,0,4.5,4,3,.6);box(cream,0,-.4,0,5,.4,3.3)
    box(ink,0,-1.36,1.49,3,.6,.2)
    const g=b.build(scene,false,false,matte);place(a,g)
    envelope(cream)
    const letter=b.build(g,false,false,matte)
    const resident=art.cast(g,(['Rabbit','Mouse','Fox','Panda','Cat','Bear'] as const)[i%6],i%2?sea:red)
    resident.root.position.set(-Math.sign(a.x)*5.5,-4,-3);resident.root.scale.setScalar(2.55)
    const flag=texture(256,256,c=>{
      c.fillStyle='#ff4c26';c.beginPath();c.arc(128,109,91,0,7);c.fill()
      c.beginPath();c.moveTo(76,174);c.lineTo(128,250);c.lineTo(180,174);c.fill()
      c.fillStyle='#fff7d8';c.fillRect(66,73,124,80)
      c.strokeStyle='#ff4c26';c.lineWidth=9;c.beginPath();c.moveTo(65,74);c.lineTo(128,118);c.lineTo(191,74);c.stroke()
    })
    const pin=new T.Sprite(new T.SpriteMaterial({map:flag,transparent:true,depthWrite:false}))
    pin.position.y=9;pin.scale.setScalar(8);g.add(pin)
    return {g,pin,letter,resident,delivered:-1}
  })
  const secret=letters.map(a=>{envelope(gold);const g=b.build(scene,false,false,basic);place(a,g);return g})
  const hoop=new T.TorusGeometry(8,.55,8,48)
  const gates=rings.map(a=>{
    b.add(hoop,red,0,0,0)
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6
      b.add(new T.BoxGeometry(),cream,8*Math.cos(angle),8*Math.sin(angle),0,1.15,1.6,1.15,angle)
    }
    const g=b.build(scene,false,false,basic);place(a,g);return g
  })
  const leaves=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),thermals.length*56)
  const marker=new T.Object3D();leaves.frustumCulled=false;scene.add(leaves)
  thermals.forEach((a,i)=>{
    box(ink,a.x,.5,a.z,6,1,6,.3)
    for(let j=-2;j<=2;j++)box(gold,a.x+j,.98,a.z,.53,.15,5)
    for(let j=0;j<56;j++)leaves.setColorAt(i*56+j,new T.Color([gold,cream,leaf,0xff9352][j%4]))
  })
  b.build(scene,false,false,basic)
  const ribbons=new T.Group();scene.add(ribbons)
  for(let i=0;i<4;i++){
    const points=[]
    for(let j=0;j<66;j++)points.push([Math.cos(j*.15+i*1.57)*9,32+Math.sin(j*.15+i*1.57)*9,-115-j*2])
    b.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z))),88,.18,5),i%2?cream:gold,0,0,0)
  }
  const silk=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:.76})
  silk.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= smoothstep(8., 31., 1. / gl_FragCoord.w);\n#include <opaque_fragment>')
  }
  b.build(ribbons,false,false,silk)
  let seconds=0
  const birds=Array.from({length:23},(_,i)=>{
    for(const d of sides)b.add(new T.BoxGeometry(),ink,d*.62,.23,0,1.45,.14,.52,d*.38)
    return b.build(scene,false,false,basic)
  })
  const kites=Array.from({length:12},(_,i)=>{
    b.add(new T.BoxGeometry(),cloth[i%4],0,0,0,3,3,.2,.785)
    b.rod(cream,.085,[0,-2,0],[1,-4,1],[0,-7,1],[-2,-9,2])
    b.rod(ink,.028,[0,0,0],[6,-29,0])
    return b.build(scene,false,false,basic)
  })
  return {animate(t:number,reduced:boolean){
    seconds=t
    if(reduced)t=0
    kites.forEach((k,i)=>{
      k.position.set((i%2?1:-1)*(21+Math.cos(i+t)*5),54+Math.sin(t+i)*4,-i*66-28)
      k.rotation.z=Math.sin(t+i)*.42
    })
    birds.forEach((g,i)=>{
      g.position.set(18*Math.sin(i+t*.46),42+6*Math.cos(i+t*.64),-40-i*29+18*Math.sin(t*.46))
      g.scale.y=Math.sin(t*7+i)
    })
    secret.forEach((g,i)=>{g.rotation.y=t+i})
    ribbons.position.z=1.4*Math.sin(t*2)
    thermals.forEach((p,i)=>{
      for(let j=0;j<56;j++){
        const a=j*2.4+t*2,y=(j*1.17+t*9)%65,r=j%4?5.6:2
        marker.position.set(p.x+r*Math.sin(a),y,p.z+r*Math.cos(a))
        marker.rotation.set(a,2*a,a)
        marker.scale.set(j%4?.33:.95,.16,j%4?.7:.95)
        marker.updateMatrix();leaves.setMatrixAt(i*56+j,marker.matrix)
      }
    })
    leaves.instanceMatrix.needsUpdate=true
  },show(p:Plane,mode:number,aspect:number,cam:T.Camera){
    sky.repeat.set(Math.min(1,aspect/2),Math.min(1,2/aspect))
    sky.offset.set((1-sky.repeat.x)*(.5+.36*Math.sin(p.heading)),(1-sky.repeat.y)*.64)
    const halfway=cam.position.clone().lerp(new T.Vector3(p.x,p.y,p.z),.5)
    towers.forEach((g,i)=>{
      const b=blocks[i]
      g.visible=Math.abs(p.x-b.x)<240&&Math.abs(p.z-b.z)<240&&
        ![cam.position,halfway].some(q=>Math.abs(q.x-b.x)<b.w+2&&Math.abs(q.z-b.z)<b.d+2&&q.y<b.y+2)
    })
    mail.forEach((m,i)=>{
      const a=boxes[i],d=Math.hypot(a.x-p.x,a.z-p.z)
      m.g.visible=mode===0&&d<185
      if(!m.g.visible)return
      if(p.seen.has(i)&&m.delivered<0)m.delivered=seconds
      const age=m.delivered<0?-1:seconds-m.delivered
      m.pin.visible=age<0&&d>31
      m.resident.root.rotation.y=Math.atan2(cam.position.x-a.x-m.resident.root.position.x,cam.position.z-a.z+3)
      m.resident.pose(seconds,age>=0&&age<2?'cheer':'idle',0,-.18)
      const u=age<0?0:Math.min(1,age*2.9)
      m.letter.visible=u<1
      m.letter.position.set(0,3.8-5.16*u*u,1.7)
      m.letter.scale.setScalar(.84-.62*u)
      m.letter.rotation.z=(1-u)*.18
    })
    secret.forEach((g,i)=>g.visible=!p.seen.has(i+100))
    gates.forEach((g,i)=>g.visible=mode===1&&i>=p.ring)
  }}
}
