import * as T from 'three'
import {Batch,cream,ink,gold,texture,sides} from '../../art/shapes'
import {goal,rooms} from './physics'
const red=0xf44131,blue=0x2961b6,mint=0x1aa993,oak=0x863d37,pink=0xff8e88
export function house(level:number){
  const {wood,tile,wall,rails}=rooms[level]
  const root=new T.Group(),b=new Batch()
  const box=b.box.bind(b),oval=b.oval.bind(b)
  function pot(x:number,y:number,z:number){
    box(red,x,y+.23,z,.51,.5,.51,.09)
    box(cream,x,y+.43,z,.59,.11,.59,.04)
    for(let i=-1;i<=1;i++)oval(i?0x2ec472:0x148758,x+i*.24,y+.72,z,.16,.46,.15,-i*.65)
  }
  function book(x:number,y:number,z:number,i:number){
    const h=.45+i%3*.13
    box([red,mint,gold,blue][i%4],x,y+h/2,z,.17,h,.29,.025)
    box(cream,x,y+.14,z,.172,.048,.3)
  }
  box(oak,0,-.56,0,10.7,.8,6.7,.16)
  box(wall,0,-.36,0,10.76,.46,6.76,.1)
  box(cream,0,-.16,0,10.84,.22,6.84,.07)
  box(oak,0,-.06,0,10.35,.1,6.35)
  const tiled=level===1||level===3
  for(let j=0;j<10;j++){
    const width=tiled?.625:2.5
    for(let i=0;i<10/width;i++){
      const x=-5+width*(i+.5),z=-2.7+.6*j
      box((i+j)%2?tile:wood,x,-.049,z,width-.012,.1,.589)
      if(!tiled)for(const s of sides)b.dot(0xc17d4b,x+s*1.12,.004,z,.029,.009,.029)
    }
  }
  box(wall,0,1.15,-3.16,10.6,2.5,.34,.1)
  box(cream,0,2.43,-3.16,10.8,.16,.49,.05)
  box(cream,0,.13,-2.98,10,.26,.1)
  for(const s of sides){
    box(wall,s*5.16,.37,0,.34,.82,6.4,.08)
    box(cream,s*5.16,.8,0,.4,.13,6.42,.05)
    box(wall,s*5.16,1,-2.33,.36,2.74,1.8,.07)
    box(cream,s*5.16,2.39,-2.33,.43,.16,1.82,.06)
    for(let i=0;i<4;i++)box(oak,s*5.19,-.58,-2.3+i*1.52,.45,.85,.34,.03)
  }
  box(wall,0,.12,3.14,10.6,.33,.27,.05)
  box(cream,0,.32,3.14,10.62,.1,.3,.04)
  // Lit sash windows and a little sunburst clock.
  for(const x of [-2.24,1.23]){
    box(cream,x,1.49,-2.93,2.1,1.61,.14,.05)
    for(const s of sides)for(const j of sides)
      box(j===1?0x73d7ef:0xffbd62,x+s*.49,1.49+j*.36,-2.846,.87,.62,.04)
    box(cream,x,.68,-2.76,2.34,.15,.41,.04)
    for(const s of sides)oval(red,x+s*.99,1.52,-2.73,.18,.84,.16,s*.1)
  }
  oval(oak,-.47,1.56,-2.87,.47,.47,.16)
  oval(cream,-.47,1.56,-2.73,.405,.405,.06)
  b.rod(ink,.032,[-.47,1.85,-2.65],[-.47,1.56,-2.65],[-.24,1.48,-2.65])
  pot(3.97,1.28,-2.8)
  box(oak,4.03,1.21,-2.78,1.46,.15,.58,.04)
  box(cream,-4.21,1.53,-2.91,1.16,1.48,.13,.05)
  box(blue,-4.21,1.53,-2.83,.98,1.26,.05)
  oval(gold,-4.21,1.66,-2.78,.33,.33,.05)
  // Furniture lives just outside the playable floor, on the left landing.
  box(oak,-6.15,-.24,-.72,2.2,.48,4.96,.09)
  box(wood,-6.15,0,-.72,2.14,.08,4.88)
  box(wall,-6.19,1.13,-3.16,2.26,2.56,.35,.08)
  box(cream,-6.19,2.44,-3.16,2.31,.15,.45)
  pot(-6.9,.04,1.25)
  if(level===0||level===5){
    box(red,-6.19,.45,-2.14,1.6,.85,1.12,.1)
    box(gold,-6.19,.78,-2.14,1.73,.18,1.22,.04)
    for(let i=0;i<5;i++)oval([mint,pink,gold,blue,cream][i],-6.7+i*.25,.97,-2.15+i%2*.25,.27,.29,.27)
    if(level===5)box(oak,-6.19,1.52,-2.61,1.64,1.1,.26,.09)
    else for(let i=0;i<4;i++)box([blue,red,mint,gold][i],-6.96,.3+i*.48,-.92,.51,.5,.51,.05)
  }else if(level===1){
    box(cream,-6.28,.65,-2.1,1.64,1.29,1.59,.09)
    box(ink,-6.28,.55,-1.29,1.28,.76,.08,.04)
    for(const s of sides){
      oval(ink,-6.28+s*.39,1.31,-2.1,.32,.05,.35)
      oval(red,-6.28+s*.39,1.09,-1.29,.104,.104,.08)
    }
    oval(mint,-6.63,1.55,-2.1,.4,.3,.4)
    oval(gold,-6.63,1.84,-2.1,.11,.09,.11)
  }else if(level===2){
    box(oak,-6.23,1.07,-2.58,1.89,2.1,.6)
    for(let j=0;j<3;j++){
      box(wood,-6.23,.18+j*.74,-2.37,1.92,.12,.7)
      for(let i=0;i<9;i++)book(-6.99+i*.19,.24+j*.74,-2.24,i+j)
    }
  }else{
    box(cream,-6.25,.4,-1.9,1.75,.76,2.08,.19)
    box(level===3?0x41ccfe:pink,-6.25,.8,-1.78,1.48,.21,1.69,.1)
    if(level===4)box(cream,-6.25,.97,-2.46,1.34,.22,.58,.11)
    else{
      oval(gold,-6.25,1.13,-1.92,.35,.24,.35)
      oval(gold,-6.19,1.4,-1.77,.22,.23,.22)
      oval(red,-6.19,1.38,-1.56,.15,.07,.09)
    }
  }
  for(const [i,[x,z,w,d]] of rails.entries()){
    const color=[blue,red,mint,0x854597,gold][i%5]
    box(oak,x,.08,z,w,.16,d,.055)
    box(color,x,.32,z,w,.51,d,.085)
    const n=Math.round(Math.max(w,d)/.52)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n-.5
      b.add(new T.CylinderGeometry(.152,.16,.1,14),color,x+(w>d?w*t:0),.61,z+(w>d?0:d*t))
    }
  }
  b.build(root)
  // Painted play mat markings, flush with the boards.
  if(level===0){
    const train=texture(1024,614,c=>{
      c.scale(102.4,102.4);c.translate(5,3)
      c.strokeStyle='#fff6bfaa';c.lineWidth=.25;c.lineCap='round'
      c.beginPath();c.moveTo(-4.26,2.24)
      c.bezierCurveTo(2,2.24,-3,-2.24,4.23,-2.24);c.stroke()
      c.strokeStyle='#d5804c';c.setLineDash([.12,.16]);c.lineWidth=.035;c.stroke()
      for(const [x,y] of [[-3.1,1],[-.7,-1.93],[2.53,.65],[3.4,1.7]]){
        c.fillStyle='#ffef99'
        c.beginPath()
        for(let i=0;i<10;i++){
          const r=i%2?.115:.24
          c.lineTo(x+Math.sin(i*Math.PI/5)*r,y-Math.cos(i*Math.PI/5)*r)
        }
        c.fill()
      }
    })
    const mat=new T.Mesh(new T.PlaneGeometry(10,6),new T.MeshBasicMaterial({map:train,transparent:true,depthWrite:false}))
    mat.rotation.x=-Math.PI/2;mat.position.y=.005;root.add(mat)
  }
  const [gx,gz]=goal
  b.add(new T.CylinderGeometry(.57,.57,.025,40),ink,gx,.018,gz)
  b.add(new T.TorusGeometry(.587,.086,10,48),gold,gx,.062,gz,1,1,1,0,0,Math.PI/2)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    b.dot(cream,gx+.59*Math.cos(a),.137,gz+.59*Math.sin(a),.053,.027,.053)
  }
  b.build(root,false,false,new T.MeshBasicMaterial({vertexColors:true}))
  const badge=texture(256,128,c=>{
    c.fillStyle='#24234c';c.fillRect(0,0,256,128)
    c.fillStyle='#fff1bf';c.font='bold 80px sans-serif';c.textAlign='center'
    c.fillText('0'+(6-level),128,94)
  })
  const sign=new T.Mesh(new T.PlaneGeometry(1.42,.71),new T.MeshBasicMaterial({map:badge}))
  sign.position.set(0,-.53,3.44);root.add(sign)
  return root
}
