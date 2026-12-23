import * as T from 'three'
import {Vector3 as V} from 'three'
import {art,type Context} from '../../sdk'
import {grip,type Facet,type Pose} from './physics'
const ink=0x161a34,cream=0xffebc5,red=0xef3424,gold=0xffaa35
export function washi(faces:Facet[]){
  const vertices:number[]=[],colors:number[]=[]
  for(const {color,points} of faces){
    const col=new T.Color(color)
    for(let i=2;i<points.length;i++)for(const p of [points[0],points[i-1],points[i]]){
      vertices.push(p.x,p.y,p.z);colors.push(col.r,col.g,col.b)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const obj=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}))
  obj.castShadow=true
  return obj
}
function shell(geometry:T.BufferGeometry,color:number,x=0,y=0,z=0,rz=0){
  const g=geometry.index?geometry.toNonIndexed():geometry
  g.rotateZ(rz);g.translate(x,y,z)
  const positions=g.getAttribute('position'),faces:Facet[]=[]
  for(let i=0;i<positions.count;i+=3){
    const points=[0,1,2].map(j=>new V().fromBufferAttribute(positions,i+j))
    if(new T.Triangle(...points).getArea()>.000001)faces.push({points,color})
  }
  g.dispose();geometry.dispose()
  return faces
}
function fold(color:number,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
  return shell(new T.OctahedronGeometry().scale(w,h,d),color,x,y,z,r)
}
export function paper(kind:string,n=0){
  if(kind==='lantern'){
    const p=[shell(new T.SphereGeometry(.79,12,8).scale(.93,1.1,1),red)]
    for(const s of [-1,1]){
      p.push(shell(new T.CylinderGeometry(.41,.41,.13,10),ink,0,s*.77))
      for(let i=1;i<=3;i++)p.push(shell(new T.CylinderGeometry(.76*Math.sqrt(1-(i*.23)**2),.76*Math.sqrt(1-(i*.23)**2),.027,12),i===3?gold:0xb72124,0,s*i*.19))
    }
    p.push(fold(gold,0,-1,0,.09,.3,.1),fold(cream,0,0,.8,.31,.44,.03),fold(red,0,0,.85,.16,.25,.02))
    return p
  }
  if(kind==='crane')return [fold(cream,0,0,0,.59,.32,.43),fold(cream,.5,.39,0,.14,.68,.18,-.4),
    fold(ink,.92,.92,0,.29,.08,.06,-.22),fold(red,.77,.99,.1,.13,.1,.1),
    fold(cream,-.46,.41,.36,.93,.26,.2,-.78),fold(cream,-.48,.39,-.38,.93,.31,.25,-.56)]
  const dragon=n===4,fur=[cream,0x52bdaf,0xf99a36,0x8f7ea8,red][n]
  const p=[fold(fur,0,0,0,1.06,1.05,.68),fold(cream,0,-.4,.41,.61,.48,.34),
    fold(ink,0,-.37,.8,.18,.13,.13),fold(red,0,.56,.43,.15,.34,.13)]
  for(const s of [-1,1]){
    p.push(fold(fur,s*.64,.65,0,.35,.78,.31,-s*(.47+n*.09)),
      fold(dragon?gold:red,s*.7,.82,.23,.15,.48,.1,-s*.51),
      fold(ink,s*.4,.02,.55,.32,.16,.08,s*.4),
      fold(gold,s*.38,.04,.63,.089,.11,.03),fold(red,s*.6,-.2,.51,.24,.075,.06,s*.39))
    if(dragon)p.push(fold(gold,s*.54,1.18,0,.17,.89,.19,-s*.28),fold(red,s*1.05,.1,.1,.7,.31,.26,s*.55),
      fold(cream,s*.34,-.71,.59,.1,.29,.11))
    if(n===2)p.push(fold(ink,s*.61,.3,.53,.07,.32,.09,-s*.45))
    if(n===3)p.push(fold(cream,s*.32,.86,.2,.19,.87,.15,-s*.12))
  }
  if(kind==='master'){
    if(dragon){
      for(let i=0;i<12;i++){
        const x=Math.sin(i*.55)*1.7,y=-1-i*.27
        p.push(fold(i%2?gold:red,x,y,-.55,.71,.53,.36,i*.36))
      }
    }else{
      p.push(shell(new T.CylinderGeometry(.5,1.42,2.35,6),0x2b3051,0,-2,-.55))
      p.push(fold(fur,0,-1.22,-.03,.92,.64,.14),fold(ink,0,-1.27,.1,.44,.48,.14))
      for(const s of [-1,1]){
        p.push(fold(fur,s*.97,-1.6,-.41,.58,1.45,.54,s*.65),
          fold(red,s*1.12,-1.42,.04,.32,1.29,.2,s*.68),
          fold(gold,s*.45,-2.22,.36,.72,.17,.13,s*.04),
          fold(ink,s*.61,-3.24,-.56,.58,.29,.51))
      }
    }
  }
  return p
}
export function sword(color:number){
  const group=new T.Group(),b=new art.Batch()
  b.box(ink,0,-.45,0,.22,1.05,.19,.045)
  for(let i=0;i<6;i++)b.oval(color,0,-.14-i*.14,.09,.09,.065,.03)
  b.oval(gold,0,0,0,.46,.085,.28)
  b.box(ink,-.034,2.52,0,.169,5.04,.1)
  b.box(cream,.03,2.54,.032,.127,5.08,.08)
  b.box(color,-.05,2.55,.062,.035,5.1,.03)
  b.add(new T.ConeGeometry(.11,.53,4),cream,0,5.29,0)
  b.build(group,false,false,new T.MeshBasicMaterial({vertexColors:true}))
  group.position.copy(grip)
  return group
}
export function setSword(obj:T.Group,p:Pose){
  obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(p.edge,p.axis,p.edge.clone().cross(p.axis)))
}
export function dojo(ctx:Context){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,4.5,-4.5,.1,80)
  cam.position.set(0,0,16)
  const light=new T.DirectionalLight(0xffdeb6,2.65)
  light.position.set(-4,6,5);light.castShadow=true;light.shadow.normalBias=.012
  Object.assign(light.shadow.camera,{left:-11,right:11,top:11,bottom:-11})
  scene.add(light,new T.HemisphereLight(0xfff2ff,0xad8193,1.68))
  const rand=ctx.random
  scene.background=art.texture(1920,1080,c=>{
    c.scale(1.2,1.2)
    const g=c.createLinearGradient(0,0,0,800)
    g.addColorStop(0,'#112447');g.addColorStop(.62,'#457e99');g.addColorStop(1,'#ffae82')
    c.fillStyle=g;c.fillRect(0,0,1600,900)
    function disk(x:number,y:number,r:number,col:string){
      c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()
    }
    function shape(col:string,d:string){c.fillStyle=col;c.fill(new Path2D(d))}
    for(let i=0;i<350;i++)disk(rand()*1600,rand()*600,rand()*1.9,'#ffe4b492')
    for(let i=9;i>=0;i--)disk(1001,284,154+i*14,i?'#ffebcb0b':'#fff0c9')
    for(let i=0;i<50;i++){
      const x=rand()*1600,y=rand()*500+95
      c.fillStyle='#ffe5ac31';c.beginPath();c.roundRect(x-160,y,rand()*355,rand()*13+2,10);c.fill()
    }
    for(let i=0;i<4;i++){
      const col=['#52728f','#435a79','#32415e','#252d4b'][i]
      for(let j=0;j<27;j++){
        const x=j*65,y=453+i*65+rand()*137
        c.fillStyle=col;c.fillRect(x,y,77,260);c.fillRect(x+21,y-30,27,36)
        for(let k=0;k<9;k++){c.fillStyle='#ffbb8088';c.fillRect(x+12+k%3*17,y+18+Math.floor(k/3)*22,8,9)}
      }
    }
    for(const x of [272,1290]){
      c.save();c.translate(x,x<500?364:456)
      for(let i=0;i<5;i++){
        c.translate(0,63)
        c.fillStyle='#19233c';c.fillRect(-63,-80,126,92)
        for(let j=-2;j<=2;j++){c.fillStyle='#ffa85b';c.fillRect(j*23,-28,11,26)}
        shape('#182039','M-136 -65Q-67 -56 0 -117Q70 -56 136 -65Q108 -30 0 -30Q-108 -30 -136 -65')
        c.scale(1.09,1.09)
      }
      c.restore()
    }
    for(const s of [-1,1]){
      c.save();c.translate(s===1?0:1600,0);c.scale(s,1)
      shape('#151a30','M0 0H170L240 73L519 131L234 106L200 176L340 221L176 191L0 360Z')
      for(let j=0;j<380;j++){
        const x=rand()*545,y=rand()*(300-x*.37)
        c.save();c.translate(x,y);c.rotate(rand()*7)
        shape(['#a52830','#f54324','#d52e23','#74213a'][j%4],'M0 9L-16 8L-8 3L-17 -6L-5 -4L0 -19L5 -4L17 -8L9 4L18 7Z')
        c.restore()
      }
      c.restore()
    }
    for(let i=0;i<37000;i++){
      c.fillStyle=i%2?'#fff2c421':'#241a3021';c.fillRect(rand()*1600,rand()*900,rand()*7,1)
    }
  })
  const b=new art.Batch()
  mats(scene,rand)
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)b.box(ink,s*(2+i*1.9),-2.87,-2,.14,1.27,.21)
    b.box(0x961e26,s*4,-2.31,-2,8,.15,.22)
    b.box(gold,s*4,-2.23,-2,8,.028,.23)
    const x=s*7.13
    b.box(0xffb565,x,0,-1,1.4,9,.25)
    for(let i=-2;i<=2;i++)b.box(ink,x+i*.33,0,-.8,.06,9,.19)
    for(let i=-8;i<=8;i++)b.box(ink,x,i*.55,-.8,1.4,.06,.2)
    b.box(ink,s*7.91,0,-.45,.2,9,.55)
    b.box(0x69232a,s*6.4,0,-.48,.27,9,.55)
    b.box(gold,s*6.4,-2.94,-.48,.29,.27,.59)
    b.box(ink,s*5.67,3.8,-1,.035,2,.05)
  }
  b.build(scene)
  const lamps=[-1,1].map(s=>{
    const lamp=washi(paper('lantern').flat())
    lamp.scale.setScalar(.58);lamp.position.set(s*5.67,2.5,-1);scene.add(lamp)
    const glow=new T.PointLight(0xff6821,10,5)
    glow.position.set(s*5.83,2.3,.09);scene.add(glow)
    return {lamp,glow}
  })
  const leaves=new T.InstancedMesh(new T.OctahedronGeometry(.115),new T.MeshBasicMaterial({color:0xff542c}),54)
  const dummy=new T.Object3D()
  scene.add(leaves)
  return {scene,cam,draw(t:number,pulse:number){
    lamps.forEach(({lamp,glow},i)=>{lamp.rotation.z=.11*Math.sin(t*2+i);glow.intensity=8+Math.sin(t*5)+pulse*25})
    for(let i=0;i<leaves.count;i++){
      dummy.position.set((i*13.63+t*.47)%17-8.5,4.7-(i*1.75+t*(.4+i%4*.13))%9.4,i%3?-2:1.2)
      dummy.scale.set(.6,1,.12);dummy.rotation.set(t+i,i,t*1.9+i)
      dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix)
    }
    leaves.instanceMatrix.needsUpdate=true;ctx.screen.draw(scene,cam)
  }}
}

function mats(scene:T.Scene,random:()=>number){
  const map=art.texture(2048,192,c=>{
    c.fillStyle='#bd8b57';c.fillRect(0,0,2048,192)
    for(let i=0;i<192;i++){
      const t=i/192
      c.fillStyle=i%3?'#fae2a055':'#66394b55';c.fillRect(0,i,2048,1)
      for(let j=-4;j<=4;j++){
        const w=210+82*t,x=1024+j*w
        c.fillStyle='#2b253a';c.fillRect(x-8,i,16,1)
        c.fillStyle='#e7a656';c.fillRect(x-2,i,4,1)
        c.fillStyle='#6a414138';c.fillRect(x+10,i,random()*w*.7,1)
      }
    }
    for(const y of [0,104,181]){c.fillStyle='#39253b';c.fillRect(0,y,2048,9)}
    const shade=c.createLinearGradient(0,0,0,192)
    shade.addColorStop(0,'#280f2da8');shade.addColorStop(.5,'#380e2200');shade.addColorStop(1,'#280f2d88')
    c.fillStyle=shade;c.fillRect(0,0,2048,192)
    for(let j=0;j<44;j++){
      c.save();c.translate(random()*2048,random()*192);c.scale(1,.52);c.rotate(random()*6)
      c.fillStyle=j%2?'#ac2a23':'#e35421';c.fill(new Path2D('M0 9L-16 8L-8 3L-17 -6L-5 -4L0 -19L5 -4L17 -8L9 4L18 7Z'));c.restore()
    }
  })
  const floor=new T.Mesh(new T.PlaneGeometry(16,1.26),new T.MeshStandardMaterial({map}))
  floor.position.set(0,-3.88,-.16);floor.receiveShadow=true;scene.add(floor)
  const cushions=new art.Batch()
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const x=s*(5.77+.58*i),y=-3.48+.145*i
    cushions.oval(ink,x,-3.68,.12,1,.13,.25)
    cushions.box(i===1?0xa02b24:0x472348,x,y,.16+i*.25,1.68,.34,.55,.16)
    cushions.box(gold,x,y,.46+i*.25,1.46,.035,.02)
    cushions.oval(cream,x-s*.72,y-.04,.5+i*.25,.078,.083,.07)
  }
  cushions.build(scene)
}
export function fighter(scene:T.Scene,i:number,color:string){
  const root=new T.Group(),b=new art.Batch(),s=i?-1:1,coat=new T.Color(color).getHex()
  const triangle=(col:number,x:number,y:number,z:number,w:number,h:number,d:number,r:number)=>
    b.add(new T.OctahedronGeometry(),col,x,y,z,w,h,d,r)
  triangle(coat,0,-.42,0,.89,1.05,.53,s*.22)
  for(const side of [-1,1]){
    const forward=side===s
    triangle(ink,side*.48,-1.43,0,.47,.94,.48,side*(forward?.52:.66))
    triangle(coat,side*.35,-1.05,.24,.5,.77,.4,side*.42)
    triangle(cream,side*.96,-1.99,.03,.47,.16,.43,0)
    triangle(ink,side*.96,-2.09,.03,.52,.105,.41,0)
    triangle(cream,side*.16,-.29,.52,.09,.62,.09,side*.45)
    triangle(coat,side*.57,-.39,forward?.43:-.12,.39,.77,.4,side*.72)
  }
  b.box(ink,0,-.84,.48,1.22,.23,.48,.05)
  triangle(gold,s*.21,-.84,.76,.21,.16,.05,0)
  b.build(root)
  const head=washi(paper('mask',i).flat());head.scale.setScalar(.74);head.position.set(.07*s,.65,0)
  head.rotation.y=.54*s;root.add(head)
  const sleeve=new T.Group()
  triangle(coat,0,0,0,.68,.41,.31,0)
  b.box(ink,s*.44,0,.13,.18,.42,.45,.06)
  b.box(gold,s*.5,0,.13,.05,.44,.49)
  b.oval(cream,s*.64,0,.2,.18,.18,.19)
  b.build(sleeve);root.add(sleeve)
  const shade=new T.Mesh(new T.PlaneGeometry(3.62,.7),new T.MeshBasicMaterial({map:art.contactMap(),transparent:true,depthWrite:false}))
  shade.position.set(0,-2.22,-.54);root.add(shade)
  scene.add(root)
  return {root,reach(blade:T.Group){
    const hand=new V(0,-.3,0).applyQuaternion(blade.quaternion).add(blade.position).sub(root.position)
    const elbow=new V(-s*.39,-.54,.73)
    sleeve.position.lerpVectors(elbow,hand,.5);sleeve.rotation.z=Math.atan2((hand.y-elbow.y)*s,(hand.x-elbow.x)*s)
    sleeve.scale.x=hand.distanceTo(elbow)/1.28
  }}
}
