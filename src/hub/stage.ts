import * as T from 'three'
import {Batch,cream,gold,ink,orange,sides,cast,texture} from '../sdk/art'
import {disposeTree,display} from '../sdk/render'
import type {Player} from '../sdk/player'

function prop(id:number){
  const root=new T.Group(),b=new Batch()
  const rod=b.rod.bind(b),box=b.box.bind(b),ball=b.oval.bind(b)
  if(!id){
    b.add(new T.TorusGeometry(2.46,.29,12,64),ink,0,0,-.3)
    for(const s of sides){
      rod(cream,.18,[s*.76,.04,-.3],[s*2.47,.32,-.3])
      ball(orange,s*2.36,.51,-.3,.38,.71,.34,s*.26)
      b.add(new T.TorusGeometry(2.46,.305,12,12,.23),gold,0,0,-.3,1,1,1,s*1.57-.115)
    }
    rod(cream,.21,[0,-.5,-.3],[0,-2.42,-.3])
  }else if(id===1){
    rod(ink,.16,[0,0,-.34],[0,2.1,-.34])
    for(const s of sides)rod(cream,.1,[0,.9,-.34],[s*.71,1.7,-.34])
    b.add(new T.TorusGeometry(1.1,.14,10,44),orange,0,2.68,-.34,1,1.13,1)
    for(let i=-3;i<=3;i++){
      const n=i*.27,r=Math.sqrt(1.21-n*n)
      rod(cream,.025,[n,2.68-r*1.13,-.34],[n,2.68+r*1.13,-.34])
      rod(cream,.025,[-r,2.68+n*1.13,-.34],[r,2.68+n*1.13,-.34])
    }
    ball(0xdaf438,1.68,2,.05,.5,.5,.5)
  }else if(id===2){
    box(cream,.91,1.05,-.42,3.5,1.09,1,.22)
    box(orange,2.89,1.05,-.42,.68,.82,.87,.15)
    box(gold,.5,1.74,-.42,.84,.41,.6,.1)
    for(let i=0;i<3;i++)box(ink,1.36+i*.36,1.1,.1,.16,.52,.13,.04)
  }else if(id===3){
    for(const s of sides){
      rod(gold,.16,[0,0,-.41],[.4,s*1.63,-.41],[1.51,s*2.48,-.41])
      rod(cream,.035,[1.51,s*2.48,-.41],[-1.92,0,-.41])
    }
    rod(ink,.08,[-2.22,0,-.41],[2.38,0,-.41])
    b.add(new T.ConeGeometry(.32,.68,6),orange,2.5,0,-.41,1,1,1,-1.57)
  }else if(id===4){
    rod(cream,.09,[0,0,-.32],[0,3.54,-.32])
    box(ink,.51,3.45,-.32,1.42,.7,.66,.22)
    for(let j=0;j<3;j++)box(gold,.6,3.3+j*.12,.03,.82,.035,.045)
    ball(cream,1.94,1.9,.06,.5,.5,.5)
  }else if(id===5){
    rod(orange,.085,[0,0,-.42],[0,2.68,-.42],[.47,3.56,-.42],[1.94,3.44,-.42])
    rod(cream,.025,[1.94,3.44,-.42],[2,.03,-.42])
    ball(gold,2,.04,-.42,.32,.5,.31)
    ball(orange,2,.26,-.42,.32,.26,.31)
  }else{
    box(orange,0,1.16,-.38,2.93,2.46,1.38,.6)
    for(let i=0;i<4;i++)ball(0xef322c,-.99+i*.66,2.19,-.33,.48,.8,.64)
    ball(0xf33028,1.26,.8,.03,.62,1.08,.56,-.5)
    box(cream,0,-1.09,-.41,2.49,.88,.9,.21)
  }
  b.build(root,false)
  return root
}
export function hero(el:HTMLElement,lead:()=>Player|undefined){
  const screen=display(el),scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,25)
  const gl=screen.gl
  gl.setClearColor(0,0)
  camera.position.z=12
  const key=new T.DirectionalLight(0xffead2,2.7)
  key.position.set(-4,7,5)
  const rim=new T.DirectionalLight(0xff9744,3)
  rim.position.set(4,1,-4)
  scene.add(key,rim,new T.HemisphereLight(0xfffaff,0xffb5b9,1.67))
  const hand=new T.Group(),phone=new T.Group(),b=new Batch()
  scene.add(hand);hand.add(phone)
  b.box(0x12132c,0,0,0,1.98,3.89,.43,.198)
  b.box(cream,0,0,.105,1.93,3.83,.32,.154)
  b.box(ink,0,0,.18,1.84,3.72,.2,.095)
  b.box(0x1268cf,0,0,.249,1.69,3.51,.118,.057)
  b.box(ink,0,1.63,.312,.54,.12,.06,.03)
  b.box(cream,0,-1.58,.314,.54,.041,.03,.012)
  b.box(gold,.99,.45,0,.095,.57,.13,.035)
  b.build(phone,false)
  const map=texture(400,820,c=>{
    c.fillStyle='#1863ec';c.fillRect(0,0,400,820)
    c.fillStyle='#317bff'
    for(const i of [0,315,630]){c.beginPath();c.moveTo(0,i+150);c.lineTo(400,i-130);c.lineTo(400,i);c.lineTo(0,i+280);c.fill()}
    c.translate(50,281);c.scale(6,6);c.fillStyle='#fff4d9'
    c.fill(new Path2D('M16 2H49L38 27Q33 39 18 39H1L6 28H20Q25 28 27 22L31 13H11Z'))
    c.beginPath();c.arc(14,20,5,0,Math.PI*2);c.fill()
  })
  const glass=new T.Mesh(new T.PlaneGeometry(1.63,3.12),new T.MeshBasicMaterial({map}))
  glass.position.z=.312;phone.add(glass)
  b.oval(orange,.18,-.5,-.77,1.42,1.68,.61)
  b.oval(orange,.42,-2.31,-.86,.85,1.9,.69,.26)
  b.oval(cream,.59,-2.92,-.86,1.09,.57,.95,.26)
  b.oval(orange,.65,-3.1,-.86,1.1,.38,.97,.26)
  b.oval(0x244eac,1.21,-5.32,-1,1.23,2.62,1.1,.26)
  b.oval(cream,.79,-3.57,-.91,1.14,.18,1.01,.26)
  for(let i=0;i<3;i++)b.oval(orange,1.06,.36-i*.61,.17,.53,.36,.4,.29)
  b.oval(orange,-1,-.81,.25,.48,.92,.43,-.51)
  b.oval(0xffad6d,-.87,-.51,.61,.22,.31,.07,-.51)
  b.build(hand,false)
  const items=Array.from({length:7},(_,i)=>prop(i))
  hand.add(...items)
  let pet:ReturnType<typeof cast>|undefined,owner:Player|undefined,enter=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let raf=0,t=.65,prev=performance.now(),visible=true,slot=-1
  const observer=new IntersectionObserver(([entry])=>visible=entry.isIntersecting)
  observer.observe(el)
  function frame(now:number){
    raf=requestAnimationFrame(frame)
    const dt=Math.max(0,Math.min(.1,(now-prev)/1000));prev=now
    if(!visible||document.hidden)return
    t+=dt
    const p=lead(),i=reduced?0:Math.floor(t/3.7)%items.length
    if(slot!==i){
      slot=i;el.parentElement!.dataset.prop=String(i)
      el.parentElement!.querySelector('.prop')!.textContent=['Steering wheel','Racket','Blaster','Bow','Golf club','Fishing rod','Glove'][i]
      items.forEach((m,k)=>m.visible=k===i)
    }
    if(owner!==p){
      if(pet){scene.remove(pet.root);disposeTree(pet.root)}
      owner=p
      if(p){pet=cast(scene,p.animal,p.color);enter=0}
    }
    if(pet&&p){
      enter=Math.min(1,enter+dt*1.2)
      pet.root.position.set(-5+enter*2.5,-3.27+.1*Math.abs(Math.sin(enter*Math.PI*6)),1)
      pet.pose(t,enter<1?'idle':'cheer',.34,-.22)
    }
    const phase=t%3.7,s=reduced?1:Math.min(1,.04+Math.min(phase,3.7-phase)*3.5)
    items[i].scale.setScalar(s*(i===1||i===4||i===5?.84:1))
    hand.position.y=(i===1||i===4||i===5?-.72:0)+(reduced?0:Math.sin(t*2)*.105)
    hand.rotation.set(.12+(p?.input.pitch||0),-.32+(reduced?0:Math.sin(t*1.5)*.16),-.24-(p?.input.roll||0)+(reduced?0:Math.sin(2*t)*.13))
    screen.resize(dt)
    const aspect=screen.view(),h=Math.max(3.35,3.15/aspect)
    camera.top=h;camera.bottom=-h;camera.right=h*aspect;camera.left=-camera.right
    camera.updateProjectionMatrix();screen.draw(scene,camera)
  }
  frame(prev)
  return ()=>{observer.disconnect();cancelAnimationFrame(raf);screen.dispose()}
}
