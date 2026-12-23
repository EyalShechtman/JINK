import * as T from 'three'
import {art} from '../../sdk'
import {bend,heading,lengths} from './physics'

const {texture,sides,gold,cream}=art
const night=0x132444,red=0xff3c35,ice=0x9dfff7
function city(random:()=>number){
  return texture(2560,1280,c=>{
    const sky=c.createLinearGradient(0,0,0,900)
    sky.addColorStop(0,'#101836');sky.addColorStop(.34,'#096385');sky.addColorStop(.55,'#35c6c0')
    sky.addColorStop(.73,'#ffc183');sky.addColorStop(1,'#135b7f')
    c.fillStyle=sky;c.fillRect(0,0,2560,1280)
    for(let i=0;i<450;i++){
      c.fillStyle='#fff6d8';c.fillRect(random()*2560,random()*500,random()*4,3)
    }
    for(let i=5;i>=0;i--){
      c.fillStyle=i?'#feffb91a':'#fff8cf'
      c.beginPath();c.arc(1570,302,101+12*i*i,0,7);c.fill()
    }
    for(let i=0;i<26;i++){
      c.fillStyle='#ffeabb42';c.beginPath()
      c.ellipse(random()*2560,200+random()*270,random()*270,2+random()*9,0,0,7);c.fill()
    }
    for(let j=0;j<3;j++){
      for(let x=0;x<2560;){
        const w=25+random()*56,y=470+j*77+random()*145
        c.fillStyle=['#4ca7af','#26728f','#203961'][j]
        c.fillRect(x,y,w,520)
        if(random()>.68){c.fillRect(x+w*.4,y-38,3,38);c.fillStyle='#ff6248';c.fillRect(x+w*.4,y-38,5,6)}
        for(let u=x+5;u<x+w-5;u+=10)for(let v=y+7;v<960;v+=12){
          if(random()<.44){c.fillStyle=random()>.5?'#ffdb87':'#affeec';c.fillRect(u,v,6,5)}
        }
        x+=w+2
      }
      const fog=c.createLinearGradient(0,530+j*90,0,740+j*90)
      fog.addColorStop(0,'#7cf5eb00');fog.addColorStop(1,'#55b5bc')
      c.fillStyle=fog;c.fillRect(0,500,2560,780)
    }
  })
}
export function pass(scene:T.Scene,route:number,random:()=>number){
  const distance=lengths[route],group=new T.Group()
  scene.add(group)
  const sky=city(random)
  scene.background=sky;scene.fog=new T.Fog(0x53acba,43,216)
  const nodes=[new T.Vector3(0,0,30)]
  for(let s=-30;s<distance+230;s+=2){
    const a=heading(s+1,route)
    nodes.push(nodes.at(-1)!.clone().add(new T.Vector3(2*Math.sin(a),-.15/(route+1)+.11*Math.cos(s/62),-2*Math.cos(a))))
  }
  const centre=new T.CatmullRomCurve3(nodes,false,'catmullrom')
  function point(s:number,x=0,y=0){
    const f=(s+30)/2,a=heading(s,route)
    return centre.getPoint(f/(nodes.length-1)).add(new T.Vector3(Math.cos(a)*x,y-x*bend(s,route)*.1,Math.sin(a)*x))
  }
  const basic=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const sections:T.Group[]=[]
  for(let start=-28;start<distance+160;start+=80){
    const part=new T.Group();group.add(part);sections.push(part)
    const pos:number[]=[],colors:number[]=[],ids:number[]=[]
    for(let s=start;s<start+80&&s<distance+150;s+=2){
      const strip=(col:number,x:number,h:number,X:number,H=h)=>{
        const k=pos.length/3
        for(const d of [s,s+2]){
          pos.push(...point(d,x,h).toArray(),...point(d,X,H).toArray())
          const shade=new T.Color(col).multiplyScalar(1+.22*Math.cos(d*Math.PI/16))
          colors.push(...shade.toArray(),...shade.toArray())
        }
        ids.push(k,k+1,k+2,k+1,k+3,k+2)
      }
      const tunnel=s%900>=490&&s%900<594
      const asphalt=tunnel?0x302847:0x304363
      // Share edges instead of painting markings over a differently triangulated camber.
      strip(s%8<4?0xffd778:asphalt,-.085,0,.085)
      for(const side of sides){
        if(route===0&&s<distance-570){
          strip(0x12475a,side*7,-.38,side*23,-1.15)
          strip(0x102b46,side*23,-1.15,side*36,-29)
          strip(0x162642,side*7,-.36,side*7,-24)
        }
        strip(asphalt,side*.085,0,side*6.1)
        strip(0xbffff3,side*6.1,0,side*6.23)
        strip(asphalt,side*6.23,0,side*6.5)
        strip(s%4?red:cream,side*6.5,0,side*7)
        strip(night,side*7,-.36,side*7,.45)
        strip(0x6694ac,side*7,.45,side*7,.8)
        strip(s%8?0x93d9da:gold,side*7,.8,side*7,.92)
        if(tunnel){
          strip(0x1a2442,side*7,.92,side*7,8)
          strip(0xff9e45,side*6.98,3,side*6.98,3.18)
          strip(0x101a34,0,8,side*7)
          if(s%10===0)strip(cream,side*3,7.95,side*4)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ids)
    part.add(new T.Mesh(g,basic))
  }
  const b=new art.Batch(),box=b.box.bind(b)
  function scenery(paint:()=>void,spacing:number,place:(s:number,side:number)=>number){
    paint()
    const model=b.build(group,false,false,basic)
    group.remove(model)
    const obj=new T.Object3D()
    for(const [i,part] of sections.entries()){
      const mesh=new T.InstancedMesh(model.geometry,basic,Math.ceil(80/spacing)*2)
      let n=0
      for(let s=i*80-24;s<i*80+56&&s<distance+140;s+=spacing)for(const side of sides){
        const offset=place(s,side)
        if(!offset)continue
        obj.position.copy(point(s,side*offset))
        obj.rotation.y=-heading(s,route)
        obj.scale.set(side,1,1);obj.updateMatrix()
        mesh.setMatrixAt(n++,obj.matrix)
      }
      mesh.count=n;part.add(mesh)
    }
  }
  scenery(()=>{
    box(night,0,2.92,0,.24,6,.24);box(night,-.43,5.83,0,1.1,.24,.3)
    b.rod(night,.11,[0,5.14,0],[-.68,5.84,0])
    box(cream,-.67,5.67,0,.8,.24,.42);box(gold,-.67,5.54,0,.74,.06,.46)
    box(night,0,.6,0,.36,1.2,.36)
    box(ice,-.17,.42,.22,.19,.23,.15)
  },16,(s,d)=>s%900>=490&&s%900<594?0:7.22)
  scenery(()=>{
    box(night,0,0,0,.7,8,.7)
    for(let i=0;i<3;i++)b.add(new T.ConeGeometry(3-i*.61,6,7),[0x102440,0x105063,0x197578][i],0,i*2.3+3,0)
  },8,(s,d)=>route===0&&s<distance-570&&(d<0||s%240<84)?10+random()*9:0)
  scenery(()=>{
    box(night,0,2,0,9,65,10)
    box(0x24607a,0,3,5.1,9,62,.14)
    for(let j=0;j<11;j++)for(let i=-1;i<=1;i++){
      const col=random()<.35?gold:0x429fa5
      box(col,i*2.7,j*3,5.2,1.7,1,.1);box(col,-4.55,j*3,i*3,.12,.9,1.8)
    }
    box(red,0,34.6,0,9,.15,10)
  },16,(s,d)=>route===1||s>distance-520||route===2&&d<0?22+random()*38:0)
  if(route===2)scenery(()=>{
    box(0x17879f,0,-4,0,64,.4,26)
    for(let i=0;i<16;i++)box(i%3?ice:gold,random()*44-24,-3.77,random()*17-9,random()*6,.06,.3)
    box(red,0,7,0,.75,22,.8);box(red,-4,18,0,18,.7,1)
    box(night,-10,14,0,.1,8,.1);box(gold,-10,10,0,4,2,2)
  },16,(s,d)=>d===1?34:0)
  scenery(()=>{
    box(night,0,1.8,0,1.45,1.55,.2)
    for(const d of sides)b.add(new T.BoxGeometry(),gold,0,1.8+d*.28,.13,.98,.27,.08,d*.66)
  },8,(s,d)=>bend(s+7,route)*d<-.37&&(s%900<488||s%900>596)?7.2:0)
  const train=new T.Group()
  for(let i=-2;i<=2;i++){
    box(cream,i*8,0,0,7.8,2.55,2.5,.21);box(red,i*8,-.64,0,7.85,.42,2.57)
    for(let j=-2;j<=2;j++)box(j?night:gold,i*8+j*1.42,.31,1.26,1.2,1.08,.08,.04)
  }
  b.build(train,false,false,basic)
  const crossings:T.Group[]=[]
  for(let s=132;s<distance;s+=788){
    const bridge=new T.Group()
    bridge.position.copy(point(s));bridge.rotation.y=-heading(s,route)
    for(const side of sides)box(night,side*9,-3,0,1.6,22,2)
    box(night,0,7.2,0,280,1.35,4);box(ice,0,7.55,2.01,280,.11,.1)
    for(const d of sides)for(const x of [38,77,118])box(night,d*x,-17,0,2,48,2)
    b.build(bridge,false,false,basic);bridge.add(train.clone());group.add(bridge);crossings.push(bridge)
    const shrine=new T.Group()
    shrine.position.copy(point(s+230,12));shrine.rotation.y=-heading(s+230,route)
    box(night,0,-1,0,10,2,14)
    for(const d of sides){
      box(red,d*3,3,0,.58,7,.6)
      b.oval(gold,d*1.75,4.3,0,.5,.75,.5)
      box(night,d*1.75,3.55,0,.38,.17,.38)
    }
    box(red,0,5.3,0,8,.34,.68);box(red,0,6.35,0,9,.52,.8);box(night,0,6.8,0,10,.5,1)
    b.build(shrine,false,false,basic);group.add(shrine)
  }
  const banner=texture(1024,128,c=>{
    c.fillStyle='#ff4429';c.fillRect(0,0,1024,128);c.fillStyle='#fff2ce';c.textAlign='center'
    c.font='900 90px sans-serif';c.fillText('JINK   /   FINISH',512,96)
    for(let j=0;j<4;j++)for(let i=0;i<5;i++)if((i+j)%2)for(const x of [0,864])c.fillRect(x+i*32,j*32,32,32)
  })
  const sign=new T.Mesh(new T.PlaneGeometry(15,1.9),new T.MeshBasicMaterial({map:banner}))
  sign.position.copy(point(distance,0,5.8));sign.rotation.y=-heading(distance,route);group.add(sign)
  return {group,sky,point,show(s:number,t:number,aspect:number){
    sections.forEach((p,i)=>p.visible=i*80>s-84&&i*80<s+275)
    crossings.forEach((p,i)=>p.children[1].position.set(31*Math.sin(t*.63+i),9.23,0))
    sky.repeat.x=Math.min(1,aspect*.49)
    sky.repeat.y=Math.min(1,2/aspect);sky.offset.y=(1-sky.repeat.y)*.64
    sky.offset.x=(1-sky.repeat.x)*(.5+.23*Math.sin(heading(s,route)))
  }}
}
