import * as T from 'three'
import {art,type Animal,type Context} from '../../sdk'
import {road,tags} from "./effects"
import {spots,size,type Arena} from './arena'
const {Batch,ink,cream,gold,sides}=art
const tar=0x342941,orange=0xf55822
export const colors=[0xff4028,0x1380ee,0xffba00,0x07bd75,0xff5097,0x934ae1,0x11c8df,0xab542b]
function toy(parent:T.Group,color:number,animal:Animal){
  const b=new Batch(),body=new T.Group()
  parent.add(body)
  b.box(tar,0,.41,0,1.32,.36,1.83,.11)
  b.box(color,0,.75,0,1.42,.58,1.88,.19)
  b.box(color,0,.9,.59,1.36,.38,.76,.11)
  b.box(ink,0,1,-.22,1.24,.22,.92,.07)
  b.box(cream,0,.58,.97,1.49,.19,.2,.065)
  b.box(ink,0,.79,.958,.67,.24,.07,.03)
  for(let i=-2;i<=2;i++)b.box(cream,i*.12,.8,1,.047,.14,.02)
  for(const s of sides){
    b.box(gold,s*.49,.85,.946,.25,.21,.079,.04)
    b.box(cream,s*.18,1.096,.62,.115,.022,.62)
    b.box(ink,s*.62,1.08,-.55,.11,.51,.15,.04)
    b.box(cream,s*.62,1.32,-.55,.14,.08,.17)
    b.box(0xff3214,s*.44,.72,-.94,.25,.21,.085)
    for(const j of sides){
      b.add(new T.CylinderGeometry(.405,.405,.36,14),tar,s*.71,.42,j*.59,1,1,1,Math.PI/2)
      b.oval(color,s*.89,.42,j*.59,.04,.247,.247)
      b.dot(cream,s*.93,.42,j*.59,.03,.114,.114)
      b.box(color,s*.68,.84,j*.59,.39,.15,.78,.068)
    }
  }
  b.build(body)
  const pet=art.cast(body,animal,color)
  pet.root.scale.setScalar(.69);pet.root.position.set(0,.41,-.17)
  const wings=new T.Group()
  b.oval(0x827fad,0,0,0,.34,.3,.56)
  b.oval(0x237888,0,.23,.28,.26,.28,.26)
  b.dot(gold,0,.21,.57,.1,.07,.17)
  for(const s of sides){
    b.dot(ink,s*.15,.29,.48,.052)
    b.oval(cream,s*.51,.04,-.07,.53,.081,.23)
    b.dot(color,s*.86,.04,-.07,.22,.09,.2)
  }
  b.build(wings);parent.add(wings)
  return {body,pet,wings}
}
export function roof(ctx:Context,m:Arena,names:string[]){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-16,16,10,-10,.1,180)
  scene.background=art.sky('#ffb791','#ffd4a9')
  scene.fog=new T.Fog(0xffbd97,45,77)
  const key=new T.DirectionalLight(0xffe2ba,2.52)
  key.position.set(-9,19,8);key.castShadow=true
  key.shadow.mapSize.setScalar(768);key.shadow.normalBias=.037
  Object.assign(key.shadow.camera,{left:-16,right:16,top:16,bottom:-16,far:55})
  scene.add(key,new T.HemisphereLight(0xfff6e3,0xffb1a9,1.92))
  const b=new Batch()
  const palette=[0xd67451,0xb06369,0xef965c,0xf7b87e,0x976070]
  // Looking down into the service alleys between cantilevered slabs.
  for(let i=-6;i<=6;i++)for(let j=-9;j<=3;j++){
    if(Math.abs(i)<3&&Math.abs(j)<2)continue
    const x=i*5.7,z=j*6,y=-4-ctx.random()*12
    b.box(palette[Math.floor(ctx.random()*5)],x,y-10,z,4.94,20,5.1)
    b.box(0xffc899,x,y,z,5.03,.36,5.23)
    b.box(0xad6571,x-.63,y+.47,z,1.87,.83,2.23)
    b.add(new T.CylinderGeometry(.53,.6,1.24,10),0xffd394,x+1.25,y+.73,z-1)
    for(let k=0;k<4;k++)for(let s=-1;s<=1;s++)
      b.box((s+k)%2?0xffc278:0x7b5265,x+s*1.38,y-1.35-k*1.6,z+2.56,.81,.94,.05)
  }
  b.box(0x955462,0,-20,0,100,.1,110)
  for(const s of sides){
    for(let j=-3;j<=3;j++){
      b.box(0xffdea8,s*13,-19.8,j*4,.16,.05,2)
      b.box(j%2?gold:cream,s*12,-19.42,j*5,1,.72,2,.13)
    }
    b.box(0xad5d48,s*8,-8,0,1,14,10)
    for(let k=0;k<9;k++){
      b.box(orange,s*13,-12+k*2,-6,1.13,.15,1.1)
      for(const j of sides)b.rod(gold,.102,[s*13+j*.49,-12+k*2,-5.5],[s*13+j*.49,-10+k*2,-5.5])
      b.rod(orange,.09,[s*13-.49,-12+k*2,-5.5],[s*13+.49,-10+k*2,-5.5])
    }
  }
  b.build(scene,false,false)
  const cranes=sides.map(s=>{
    const g=new T.Group();scene.add(g);g.position.set(s*13,5,-6)
    b.box(gold,0,0,0,8,.31,.86)
    b.box(orange,0,.7,0,8,.16,.24)
    for(let k=-4;k<4;k++)b.rod(orange,.095,[k,0,0],[k+1,.7,0])
    b.box(ink,s*3,.14,0,1.36,1.37,1.13,.08)
    b.box(gold,0,.21,0,1.37,1.9,1.51,.12)
    b.box(0x413652,0,.4,.76,1.11,.94,.07)
    b.rod(ink,.037,[-s*3.7,0,0],[-s*3.7,-2.2,0])
    b.oval(orange,-s*3.7,-2.26,0,.23,.28,.23)
    b.build(g,false);return g
  })
  // Reuse one draw for the playable surfaces, with independent paint and fall transforms.
  const deck=new T.InstancedMesh(new T.BoxGeometry(size-.042,.38,size-.042),new T.MeshStandardMaterial(),spots.length)
  deck.receiveShadow=true;deck.frustumCulled=false;scene.add(deck)
  const pigment=new T.Color()
  const slabs=spots.map(({x,z},i)=>{
    const plane=new T.Group()
    plane.position.set(x,-.2,z);plane.receiveShadow=true;scene.add(plane)
    b.box(0x7c5262,0,-.47,0,2.31,.67,2.31)
    if(i>=54){
      b.box(orange,0,-.46,1.17,2.31,.47,.04)
      for(let j=-1;j<=1;j++)b.rod(cream,.107,[j*.68-.21,-.64,1.21],[j*.68+.21,-.28,1.21])
    }
    for(const s of sides){
      b.dot(0x9d7466,s*.96,.19,.96,.05,.014,.05)
      if(i%9===0||i%9===8)b.box(ink,(i%9?1:-1)*1.03,.193,s*.56,.21,.016,.78)
      if(i<9||i>=54)b.box(ink,s*.56,.193,(i<9?-1:1)*1.03,.78,.016,.21)
    }
    b.build(plane,false);return plane
  })
  const ramps=[0,1].map(()=>{
    const g=new T.Group()
    b.box(orange,0,.2,0,2,.38,1.7,.07)
    for(const s of sides)b.rod(cream,.089,[s*.68,.42,.31],[0,.42,-.21])
    b.build(g);g.rotation.x=.24;scene.add(g);return g
  })
  const tanker=new T.Group(),spray=new T.Group()
  b.box(ink,0,.21,0,1.96,.32,1.21,.07)
  b.add(new T.CylinderGeometry(.58,.58,1.83,20),cream,0,.79,0,1,1,1,Math.PI/2)
  b.add(new T.CylinderGeometry(.594,.594,.64,20),0xfc4071,0,.79,0,1,1,1,Math.PI/2)
  b.oval(0xff528f,.29,.021,.6,.89,.027,.68)
  b.build(tanker)
  b.oval(0x28aacf,0,.033,0,1.05,.08,1.05)
  b.box(ink,0,.2,0,.41,.43,.41,.08)
  for(let j=0;j<32;j++){
    const a=j*2.39,r=(j%8)/6
    b.dot(0x79eaff,Math.sin(a)*r,.38+Math.sin(r*2.6),Math.cos(a)*r,.069)
  }
  b.build(spray);scene.add(tanker,spray)
  const crates=m.crates.map(()=>{
    const g=new T.Group();scene.add(g)
    b.box(gold,0,0,0,.99,.96,.99,.13)
    for(const s of sides)b.box(ink,s*.31,0,0,.095,.97,1)
    b.box(cream,0,.49,0,.4,.02,.13)
    b.box(cream,0,.49,0,.13,.02,.4)
    b.build(g);return g
  })
  const hat=new T.Group()
  b.add(new T.CylinderGeometry(.81,.72,.39,12),gold,0,.12,0)
  b.add(new T.CylinderGeometry(.79,.8,.12,12),orange,0,.03,0)
  for(let i=0;i<7;i++){
    const x=.64*Math.cos(i*6.283/7),z=.64*Math.sin(i*6.283/7)
    b.add(new T.ConeGeometry(.37,.8,5),gold,x,.54,z)
    b.oval(cream,x,.93,z,.104,.104,.104)
    b.oval(0xed2957,x*1.24,.23,z*1.24,.134,.134,.134)
  }
  b.build(hat);scene.add(hat)
  const puddles=Array.from({length:32},()=>{
    b.oval(0x69eac8,0,.05,0,.78,.06,.71);b.dot(cream,.22,.12,.24,.12)
    return b.build(scene,false)
  })
  const bits=art.pool(scene,ctx.random,180),v=new T.Vector3()
  const trucks=m.cars.map((t,i)=>{
    const g=new T.Group();scene.add(g)
    const toyCar=toy(g,colors[i],ctx.players[i]?.animal||(['Fox','Bear','Rabbit','Panda','Cat','Mouse'] as Animal[])[i%6])
    const label=ctx.ui.label('',0,0,2.25)
    label.style.cssText+=';background:#231e37;padding:.15em .38em;border-radius:.38em;border-bottom:.2em solid #'+colors[i].toString(16).padStart(6,'0')
    return {g,...toyCar,label,prev:0}
  })
  const track=road(scene,m),positionTags=tags(trucks.map(t=>t.label),names)
  const rubble=art.pool(scene,ctx.random,150)
  const fell=m.panels.map(()=>false)
  let zoom=9,last=0
  return function render(){
    const {mode,time,hat:owner,kick,ramps:jump,tanker:tank,spray:water}=m.state
    const aspect=ctx.screen.view(),t=ctx.now(),dt=Math.min(.1,t-last),motion=+!ctx.reduced
    last=t;bits.step(dt,12);rubble.step(dt,19);track(t)
    const shrink=m.panels.filter(p=>p.fall).length/63
    const spread=Math.max(0,...m.cars.filter(c=>!c.fall&&!c.bird).map(c=>Math.max((Math.abs(c.x)+1.85)/aspect,Math.abs(c.z)*.76+2.28+Math.max(0,-Math.sign(c.z))*(c.y*.67+(owner===c.i?1.32:0)))))
    zoom+=(Math.max(Math.max(8.45,12.35/aspect)*(1-shrink*.57),Math.min(9.5,spread))-zoom)*(1-Math.exp(-dt*4))
    const rest=m.state.phase==='break',close=rest&&time<3.6
    const h=close?Math.max(1.72,1.42/aspect):zoom+kick*.64*motion
    camera.position.set(0,30,29+motion*kick);camera.lookAt(0,0,0)
    if(close){
      camera.position.set(18,17,32)
      camera.lookAt(0,1.1,0)
    }
    camera.top=h;camera.bottom=-h;camera.left=-h*aspect;camera.right=h*aspect
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    cranes.forEach((c,j)=>c.rotation.y=(j?1:-1)*(.38+.56*Math.sin(t*.59)*motion))
    slabs.forEach((p,i)=>{
      const {paint,fall,warn}=m.panels[i]
      if(motion&&fall&&!fell[i]){
        v.set(spots[i].x,.43,spots[i].z)
        rubble.burst(v,29,0x9d6653,6);bits.burst(v,18,0xffe0af,4)
      }
      fell[i]=!!fall
      p.visible=fall<1.65
      p.position.y=-.2-12*fall*fall
      p.rotation.z=fall*.78+motion*(warn>0?.013*Math.sin(t*23):0)
      p.updateMatrix();deck.setMatrixAt(i,p.matrix)
      deck.setColorAt(i,pigment.setHex(warn>0?(motion&&Math.sin(t*15)>0?0xffd652:orange):paint>=0?colors[paint]:i%2?0xe8bb91:0xf6cfa6))
    })
    deck.instanceMatrix.needsUpdate=true;deck.instanceColor!.needsUpdate=true
    function place(o:T.Object3D,id:number,y=0){
      const p=slabs[id];o.position.set(p.position.x,p.position.y+.2+y,p.position.z);o.visible=p.visible
    }
    ramps.forEach((r,j)=>place(r,jump[j]))
    place(tanker,tank);place(spray,water)
    spray.rotation.y=t*2;spray.scale.y=Math.sin(time*2)>.35?1:.19
    crates.forEach((c,j)=>{
      const {id,wait}=m.crates[j]
      place(c,id,.78+motion*Math.sin(t*4)*.13);c.visible&&=!wait;c.rotation.y=t*motion
    })
    puddles.forEach((p,j)=>{const d=m.drops[j];p.visible=!!d;if(d)p.position.set(d.x,0,d.z)})
    hat.visible=mode===1&&!close
    if(close)for(const prop of [...ramps,tanker,spray,...crates,...puddles])prop.visible=false
    for(const c of m.cars){
      const {g,body,wings,pet}=trucks[c.i]
      const champ=rest&&c.i===m.state.winner
      g.visible=!close||champ
      if(close){
        trucks[c.i].label.hidden=true
        if(champ){
          g.position.set(0,0,0)
          body.visible=true;wings.visible=false
          body.rotation.set(0,.17*Math.sin(t*3)*motion,0)
          body.scale.setScalar(1)
          pet.pose(t,'cheer')
        }
        continue
      }
      const fall=c.fall?1.15-c.fall+(rest?4-time:0):0
      g.position.set(c.x,c.y-fall*fall*13,c.z)
      body.visible=!c.bird&&fall<1.32;wings.visible=c.bird
      wings.rotation.z=.54*Math.sin(t*14)*motion
      body.rotation.set(fall*3*motion,c.yaw,c.tilt*motion,'YXZ')
      body.scale.setScalar(c.heavy>0?1.19:1);body.scale.y*=1-c.flash*.56
      pet.pose(t,c.flash||champ?'cheer':'idle')
      if(champ&&motion)g.position.y+=Math.abs(Math.sin(t*6))*.47
      if(motion&&c.flash>trucks[c.i].prev)bits.burst(g.position,17,gold,6)
      if(motion&&c.boost)bits.burst(g.position,3,cream,2)
      if(motion&&!c.bird&&!c.fall&&!c.y&&Math.hypot(c.vx,c.vz)>5){
        v.copy(g.position);v.x-=Math.sin(c.yaw)*.93;v.z-=Math.cos(c.yaw)*.93
        bits.burst(v,2,0xffdb9a,1.5)
      }
      if(motion&&c.fall&&fall<dt)rubble.burst(g.position,28,0xe69d5d,7)
      trucks[c.i].prev=c.flash
      if(owner===c.i)hat.position.copy(g.position).y+=2.94
    }
    if(!close)positionTags(m.cars,camera,mode,owner)
    hat.rotation.y=t*motion;hat.rotation.x=-.33;hat.scale.setScalar(owner<0?1.16:.82)
    if(owner<0)hat.position.set(0,1.23,0)
    ctx.screen.draw(scene,camera)
  }
}
