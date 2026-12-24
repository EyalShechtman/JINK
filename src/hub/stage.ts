import * as T from 'three'
import {Batch,cream,gold,ink,orange,sides,cast,texture} from '../sdk/art'
import {disposeTree,display} from '../sdk/render'
import type {Player} from '../sdk/player'

// One tool per Listing.tool. The phone sits at z 0, so anything behind it stays below z -.2.
const tools:Record<string,(b:Batch)=>void>={
  Racket(b){
    b.rod(ink,.16,[0,0,-.34],[0,2.1,-.34])
    for(const s of sides)b.rod(cream,.1,[0,.9,-.34],[s*.71,1.7,-.34])
    b.add(new T.TorusGeometry(1.1,.14,10,44),orange,0,2.68,-.34,1,1.13,1)
    for(let i=-3;i<=3;i++){
      const n=i*.27,r=Math.sqrt(1.21-n*n)
      b.rod(cream,.025,[n,2.68-r*1.13,-.34],[n,2.68+r*1.13,-.34])
      b.rod(cream,.025,[-r,2.68+n*1.13,-.34],[r,2.68+n*1.13,-.34])
    }
    b.oval(0xdaf438,1.68,2,.05,.5,.5,.5)
  },
  Glove(b){
    b.box(orange,0,1.16,-.38,2.93,2.46,1.38,.6)
    for(let i=0;i<4;i++)b.oval(0xef322c,-.99+i*.66,2.19,-.33,.48,.8,.64)
    b.oval(0xf33028,1.26,.8,.03,.62,1.08,.56,-.5)
    b.box(cream,0,-1.09,-.41,2.49,.88,.9,.21)
  },
  Wheel(b){
    b.add(new T.TorusGeometry(2.46,.29,12,64),ink,0,0,-.3)
    for(const s of sides){
      b.rod(cream,.18,[s*.76,.04,-.3],[s*2.47,.32,-.3])
      b.oval(orange,s*2.36,.51,-.3,.38,.71,.34,s*.26)
      b.add(new T.TorusGeometry(2.46,.305,12,12,.23),gold,0,0,-.3,1,1,1,s*1.57-.115)
    }
    b.rod(cream,.21,[0,-.5,-.3],[0,-2.42,-.3])
  },
  Blaster(b){
    b.box(cream,.91,1.05,-.42,3.5,1.09,1,.22)
    b.box(orange,2.89,1.05,-.42,.68,.82,.87,.15)
    b.box(gold,.5,1.74,-.42,.84,.41,.6,.1)
    for(let i=0;i<3;i++)b.box(ink,1.36+i*.36,1.1,.1,.16,.52,.13,.04)
  },
  'Bowling ball'(b){
    b.oval(0x16a8a0,0,.85,-1.6,2.2,2.2,1.5)
    for(const [x,y] of [[-.42,2.55],[.42,2.55]])b.oval(ink,x,y,-.68,.24,.24,.12)
    b.add(new T.TorusGeometry(1.95,.09,8,48),gold,0,.85,-.95)
  },
  'Golf club'(b){
    b.rod(cream,.09,[0,0,-.32],[0,3.54,-.32])
    b.box(ink,.51,3.45,-.32,1.42,.7,.66,.22)
    for(let j=0;j<3;j++)b.box(gold,.6,3.3+j*.12,.03,.82,.035,.045)
    b.oval(cream,1.94,1.9,.06,.5,.5,.5)
  },
  Paddle(b){
    b.oval(ink,0,1.75,-.42,1.77,1.77,.16)
    b.oval(orange,0,1.75,-.32,1.63,1.63,.16)
    b.box(gold,0,.35,-.36,.72,1.3,.3,.1)
    b.oval(cream,1.8,2.3,.1,.36,.36,.36)
  },
  Bow(b){
    for(const s of sides){
      b.rod(gold,.16,[0,0,-.41],[.4,s*1.63,-.41],[1.51,s*2.48,-.41])
      b.rod(cream,.035,[1.51,s*2.48,-.41],[-1.92,0,-.41])
    }
    b.rod(ink,.08,[-2.22,0,-.41],[2.38,0,-.41])
    b.add(new T.ConeGeometry(.32,.68,6),orange,2.5,0,-.41,1,1,1,-1.57)
  },
  Sword(b){
    b.add(new T.CylinderGeometry(.42,.42,1.7,4),cream,0,3.3,-.42,1,1,.4)
    b.add(new T.ConeGeometry(.42,.8,4),cream,0,4.55,-.42,1,1,.4)
    b.rod(0x97c7df,.06,[0,2.5,-.22],[0,4.1,-.22])
    b.box(gold,0,2.35,-.42,2.5,.34,.6,.12)
    for(const s of sides)b.oval(orange,s*1.25,2.35,-.42,.27,.27,.32)
  },
  'Fishing rod'(b){
    b.rod(orange,.085,[0,0,-.42],[0,2.68,-.42],[.47,3.56,-.42],[1.94,3.44,-.42])
    b.rod(cream,.025,[1.94,3.44,-.42],[2,.03,-.42])
    b.oval(gold,2,.04,-.42,.32,.5,.31)
    b.oval(orange,2,.26,-.42,.32,.26,.31)
  },
  Glider(b){
    for(const s of sides){
      wing(b,cream,[0,3.3,-.3],[s*2.75,-.55,-.5],[s*.32,.15,-.42])
      wing(b,0x9ad9ff,[0,3.3,-.3],[s*.32,.15,-.42],[0,-.4,-1.2])
      b.rod(orange,.05,[0,3.3,-.3],[s*2.75,-.55,-.5])
    }
  },
  Gamepad(b){
    b.box(ink,0,.1,-.4,4.1,2.1,.7,.34)
    for(const s of sides){
      b.oval(ink,s*2.02,-.4,-.4,.72,1.28,.5,s*.3)
      b.oval(orange,s*1.72,1.2,-.45,.55,.24,.3)
    }
    b.box(cream,-1.72,.38,0,.82,.25,.16,.05);b.box(cream,-1.72,.38,0,.25,.82,.16,.05)
    b.oval(orange,1.5,.18,.02,.2,.2,.13);b.oval(gold,1.94,.55,.02,.2,.2,.13)
  },
  'Safe dial'(b){
    b.add(new T.CylinderGeometry(2.35,2.35,.34,48),ink,0,.35,-.55,1,1,1,0,0,1.5708)
    b.add(new T.TorusGeometry(2.3,.15,8,48),gold,0,.35,-.4)
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,r=i%6?1.98:1.88
      b.add(new T.BoxGeometry(.07,i%6?.24:.44,.08),i%6?cream:orange,Math.sin(a)*r,.35+Math.cos(a)*r,-.34,1,1,1,-a)
    }
    b.add(new T.ConeGeometry(.24,.42,3),orange,0,2.98,-.34,1,1,1,Math.PI)
  },
  House(b){
    b.box(cream,0,.35,-.6,3.7,2.9,.8,.06)
    wing(b,orange,[-2.35,1.72,-.1],[2.35,1.72,-.1],[0,3.45,-.1])
    wing(b,0xba4255,[-2.35,1.72,-1.1],[2.35,1.72,-1.1],[0,3.45,-1.1])
    for(const s of sides){
      b.rod(ink,.13,[s*2.4,1.7,-.5],[0,3.48,-.5])
      for(const y of [-.45,.85]){b.box(ink,s*1.42,y,-.2,.56,.7,.08,.03);b.box(gold,s*1.42,y,-.16,.42,.56,.08,.03)}
    }
    b.box(ink,1.12,2.95,-.75,.45,1.1,.4,.05)
  },
}
function wing(b:Batch,color:number,...points:number[][]){
  // Both windings, so the shared single-sided paint shows from either side.
  const g=new T.BufferGeometry().setFromPoints([0,1,2,0,2,1].map(i=>new T.Vector3(...points[i])))
  g.computeVertexNormals()
  b.add(g,color,0,0,0)
}
// Tall and wide tools need a little less size to stay in view, and the tall ones sit lower.
const tall=['Racket','Golf club','Fishing rod','Sword','Glider'],wide=['Blaster','House']
function prop(name:string){
  const root=new T.Group(),b=new Batch()
  tools[name](b)
  b.build(root,false)
  return root
}
export function hero(el:HTMLElement,lead:()=>Player|undefined,names:string[],show:(tool:string)=>void){
  names=names.filter(n=>tools[n])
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
  const items=names.map(prop)
  hand.add(...items)
  let pet:ReturnType<typeof cast>|undefined,owner:Player|undefined,enter=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let raf=0,t=.65,prev=performance.now(),visible=true,slot=-1,next=0,held=false,since=0,size=0
  const observer=new IntersectionObserver(([entry])=>visible=entry.isIntersecting)
  observer.observe(el)
  function frame(now:number){
    raf=requestAnimationFrame(frame)
    const dt=Math.max(0,Math.min(.1,(now-prev)/1000));prev=now
    if(!visible||document.hidden)return
    t+=dt
    since+=dt
    if(!held&&!reduced&&since>3.7){next=(next+1)%items.length;since=0}
    // Shrink the old tool, then grow the new one: about a fifth of a second in all.
    size=slot===next?Math.min(1,size+dt*9):size-dt*14
    if(slot!==next&&(reduced||size<=.04)){
      slot=next;size=reduced?1:.04
      show(names[slot])
      items.forEach((m,k)=>m.visible=k===slot)
    }
    const p=lead(),long=tall.includes(names[slot])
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
    items[slot].scale.setScalar(size*(long||wide.includes(names[slot])?.84:1))
    hand.position.y=(long?-.72:0)+(reduced?0:Math.sin(t*2)*.105)
    hand.rotation.set(.12+(p?.input.pitch||0),-.32+(reduced?0:Math.sin(t*1.5)*.16),-.24-(p?.input.roll||0)+(reduced?0:Math.sin(2*t)*.13))
    screen.resize(dt)
    const aspect=screen.view(),h=Math.max(3.35,3.15/aspect)
    camera.top=h;camera.bottom=-h;camera.right=h*aspect;camera.left=-camera.right
    camera.updateProjectionMatrix();screen.draw(scene,camera)
  }
  frame(prev)
  return {
    // Hold one tool while something points at its game. Let go and the cycle carries on from there.
    point(name?:string){
      const i=name?names.indexOf(name):-1
      held=i>=0;since=0
      if(held)next=i
    },
    stop(){observer.disconnect();cancelAnimationFrame(raf);screen.dispose()}
  }
}
