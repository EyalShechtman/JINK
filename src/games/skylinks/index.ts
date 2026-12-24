import * as T from 'three'
import {art,disposeTree,type Context} from '../../sdk'
import {gesture} from '../../sdk/catalog'
import {course,feet} from './course'
import {warm} from '../nightlanes/warm'
import {ribbon} from '../nightlanes/ribbon'
import {bearing,carry,choose,clubs,daily,distance,floor,holes,move,ranges,start,strike,tees} from './physics'
import {address,angle,clamp} from './swing'

export function mount(ctx:Context){
  const {players,keyboard:k,ui,audio,reduced}=ctx
  const day=daily(new Date().toISOString().slice(0,10))
  const modes=players.length===1?['3 holes','9 holes','Daily pin']:['3 holes','9 holes','Scramble Rush']
  let mode=ctx.mode??0,index=0,hole=0,wind=.66,turn=0,locked=false,fly=reduced?0:2.5,done=false,mKey=false,cKey=false
  // Build the short route before the first flyover. Switching modes or holes
  // then reuses the same geometry, flags and contact textures.
  const route=[0,3,8],courses=new Map<number,ReturnType<typeof course>>()
  function prepare(i:number){
    let roof=courses.get(i)
    if(!roof){
      roof=course(ctx,i)
      courses.set(i,roof)
    }
    return roof
  }
  route.forEach(prepare)
  let world=prepare(0)
  const scene=new T.Scene(),props=new T.Group()
  scene.add(props,world.scene);scene.background=world.scene.background;scene.fog=world.scene.fog
  const bits=art.pool(props,ctx.random,180)
  const rush=()=>mode===2&&players.length>1,dailyPin=()=>mode===2&&!rush()
  const label=(x:number,y:number,size:number)=>{
    const node=ui.label('',x,y,size)
    node.style.cssText+=';background:#113846;color:#fff1c5;padding:.26em .59em;border-radius:.45em'
    return node
  }
  const title=label(50,6,3.24),hint=label(50,96,2.52),demo=label(80,18,2.13)
  demo.append(gesture('skylinks','Point down · Hold tight'))
  audio.theme([52,59,64,68,71,68,66,59],113)
  const lanes=players.map((p,i)=>{
    const pet=art.cast(props,p.animal,p.color),b=new art.Batch()
    const camera=new T.PerspectiveCamera(46,1,.06,148)
    const shaft=new T.Group()
    props.add(shaft)
    b.rod(art.ink,.034,[0,.18,0],[0,-1.24,0]);b.rod(art.cream,.052,[0,.15,0],[0,-.28,0])
    b.box(art.ink,.1,-1.24,0,.41,.19,.22,.06);b.box(art.gold,.1,-1.24,-.111,.32,.1,.027)
    b.build(shaft)
    const ball=new T.Mesh(new T.SphereGeometry(.174,24,16),new T.MeshStandardMaterial({color:0xffffff}))
    ball.castShadow=true;props.add(ball)
    const stripe=new T.Mesh(new T.TorusGeometry(.169,.021,8,20),new T.MeshBasicMaterial({color:p.color}))
    ball.add(stripe)
    const shadow=new T.Mesh(new T.PlaneGeometry(.82,.82),new T.MeshBasicMaterial({map:art.contactMap(),transparent:true,depthWrite:false}))
    shadow.rotation.x=-Math.PI/2;props.add(shadow)
    for(let j=1;j<19;j++)b.dot(art.cream,0,.094,-.48*j,.065)
    b.add(new T.ConeGeometry(.22,.48,5),art.gold,0,.13,-9.2,1,1,1,0,0,-Math.PI/2)
    const guide=b.build(props,false,false,new T.MeshBasicMaterial({vertexColors:true}))
    const foot=feet(props),trail=ribbon(props,0xfff7cb,.062,17)
    const badge=label(1.5,2+i*4.9,2.28);badge.style.transform='none'
    const card=label(50,83,2.65)
    return {p,i,camera,foot,trail,pet,shaft,ball,shadow,guide,badge,card,b:start(),origin:start(),club:2,
      aim:0,line:0,offset:0,held:false,swing:address(p.input),age:0,clock:0,shots:0,total:0,released:true,
      flying:false,done:false,landed:false,wait:0,best:Infinity,report:'',practice:0,power:0}
  })
  warm(ctx.screen.gl,scene,lanes[0].camera)
  type Lane=typeof lanes[number]
  const active=(a:Lane)=>!a.done&&(rush()||turn===a.i)
  function setup(a:Lane){
    a.origin={...a.b};a.club=a.b.z?choose(distance(a.b,hole)):tees[hole][0];a.line=bearing(a.b,hole);a.offset=a.p.input.x;a.aim=0
    a.held=false;a.clock=0;a.age=0;a.flying=a.landed=false;a.wait=0
    a.p.face({reset:true})
  }
  function layouts(){
    for(const a of lanes){
      const d=distance(a.b,hole)
      a.p.layout({slug:'skylinks',modes:['swing','tilt','orientation','pointer'],controls:[],bare:true,
        gesture:'Drag to swing',icon:clubs[a.club]+' · '+ranges[a.club]+' m',private:modes[mode],
        status:a.done?'In the clubhouse':!active(a)?players[turn].name+' is up':a.flying?'In flight':a.p.name+'  ·  '+d.toFixed(1)+' m'})
    }
  }
  layouts()
  function holeStart(){
    hole=dailyPin()?day.hole:mode===1?index:route[index]
    wind=dailyPin()?day.wind:Math.cos(hole*7.3)*.66
    scene.remove(world.scene)
    world=prepare(hole);scene.add(world.scene);scene.background=world.scene.background;scene.fog=world.scene.fog
    fly=reduced?0:2.5;turn=0
    for(const a of lanes){a.b=start();a.shots=0;a.done=false;a.report='';setup(a)}
    layouts()
  }
  if(mode)holeStart()
  function finish(){
    done=true
    const best=Math.min(...lanes.map(a=>a.total)),winner=lanes.find(a=>a.total===best)!
    const closest=Math.min(...lanes.map(a=>a.best))
    ctx.finish(dailyPin()?{mode,scores:{[players[0].seat]:closest.toFixed(2)+' m'},title:closest.toFixed(2)+' m',stat:'Daily pin · '+holes[hole].name,score:Math.max(0,5000-Math.round(closest*100))}:
      {mode,title:(lanes.length===1?'Round':lanes.filter(a=>a.total===best).length>1?'Tie':winner.p.name)+' · '+best+' shots',
        scores:Object.fromEntries(lanes.map(a=>[a.p.seat,a.total+' shots'])),
        stat:'Closest approach '+closest.toFixed(1)+' m  ·  '+lanes.map(a=>a.p.name+' '+a.total).join('  '),winnerSeats:lanes.filter(a=>a.total===best).map(a=>a.p.seat),score:100*index-best})
  }
  function next(a:Lane){
    a.done=a.b.sunk||a.shots>=6||dailyPin()
    setup(a)
    if(lanes.every(a=>a.done)){
      index++
      if(index===(dailyPin()?1:mode===1?9:3))finish()
      else holeStart()
      return
    }
    if(!rush()){
      do turn=(turn+1)%players.length;while(lanes[turn].done)
      lanes[turn].offset=players[turn].input.x
    }
    layouts()
  }
  function launch(a:Lane,power:number,face:number,tempo:number){
    a.power=power
    const pace=tempo>4?'Quick':tempo>0&&tempo<1.5?'Slow':'Smooth'
    const shape=Math.abs(face)<.065?' and square':face<0?' draw':' fade'
    a.report=pace+shape+'  ·  '+Math.round(power*100)+'%'
    a.released=!a.p.buttons.hold?.down;a.flying=true;a.age=0;a.held=false;a.shots++;a.total++;locked=true;fly=0
    strike(a.b,a.club,a.line,carry(hole,a.club,power,!a.b.z),face)
    a.p.haptic([18,28,8]);a.p.face({hit:true})
    audio.hit(.42+power*.5);audio.tone(a.club?680:930,.14,.09,325,'triangle')
    if(!reduced)bits.burst(a.ball.position,11,0xa1d643,2)
    layouts()
  }
  function input(a:Lane,dt:number,change:boolean){
    const {p,b}=a,m=p.input,h=holes[hole]
    const stroke=p.events.find(e=>e.type==='swing')
    const drag=stroke&&m.q[2]===0&&Math.abs(m.q[0]-m.y*.5)<.0001&&Math.abs(m.q[1]-m.x*.5)<.0001&&Math.hypot(m.x,m.y)>.01
    const up=(id:string)=>p.events.some(e=>e.type==='control'&&e.id===id&&!e.down)
    const down=p.seat?p.buttons.hold?.down:k.keys.has('Space')||k.mouse.down
    if(!a.released){if(!down)a.released=true;return}
    if(!a.held){
      for(const e of p.events)if(e.type==='control'){
        if(e.id==='aim')a.aim=e.x
        if(e.id==='center'){a.offset=0;a.aim=0}
      }
      if(change||up('club')){a.club=(a.club+1)%4;layouts()}
      if(!p.seat&&k.mouse.down)a.aim=k.mouse.x
      if(!p.seat)a.aim=clamp(a.aim+k.axis('ArrowLeft','ArrowRight')*dt*.68)
      if(m.wind<.16)a.line=bearing(b,hole)+a.aim*.85+clamp(m.x-a.offset)*.22
      if(down||up('hold')||drag){
        a.held=true;a.swing=address(m);a.clock=0;fly=0
      }else if(stroke&&a.practice<=0){
        a.practice=.9;a.report='Practice  ·  '+Math.round(stroke.power*100)+'%';audio.tone(160,.2,.06,470);p.haptic(8)
      }
    }
    if(!a.held)return
    if(!p.seat&&k.mouse.down)a.line=bearing(b,hole)+k.mouse.x*.85
    a.clock+=dt
    a.swing.sample(dt,m,stroke)
    const fallback=clamp(.12+a.clock*.78,.12,1)
    const shot=a.swing.read(fallback,a.club===0)
    a.report=clubs[a.club]+'  ·  '+Math.round(shot.power*100)+'%'
    if(!down||a.swing.hit||drag){
      if(drag){shot.power=stroke.power;a.line=bearing(b,hole)+m.x*.62;shot.face=0}
      launch(a,shot.power,shot.face,shot.tempo)
    }
  }
  function flight(a:Lane,dt:number,t:number){
    if(a.wait>0){if((a.wait-=dt)<=0)next(a);return}
    if(!a.p.buttons.hold?.down)a.released=true
    a.age+=dt
    const r=move(a.b,hole,t,dt,wind)
    if(r.bounce>1.2){
      a.landed=true;audio.tone(235,.08,.09,88);a.p.haptic(9)
      if(!reduced)bits.burst(a.ball.position,6,0xffdc65,1.7)
    }
    
    if(r.stop||a.age>7){
      const lost=r.lost||!r.stop,far=distance(a.origin,hole)
      // A soft full swing that came down before the flag, off the roof or with over a third still to go.
      const soft=a.club>0&&a.power<.6&&Math.hypot(a.b.x-a.origin.x,a.b.z-a.origin.z)<far&&(lost||distance(a.b,hole)>far/3)
      if(lost){a.b={...a.origin};a.report=soft?'Too soft  ·  Swing harder':'Off the roof  ·  Try again'}
      else{
        if(a.shots===1)a.best=Math.min(a.best,distance(a.b,hole))
        if(a.b.sunk){
          a.report=['','Ace!','Birdie!','Par!'][a.shots]||'In for '+a.shots
          audio.sting();audio.tone(523,.42,.14,1046);a.p.haptic([30,40,70]);a.p.sound(880)
          if(!reduced){
            bits.burst(a.ball.position,70,art.gold,6)
            a.card.animate([{scale:'.7'},{scale:'1.15'},{scale:'1'}],{duration:380})
          }
        }else if(a.b.lip)a.report='Off the lip!'
        else if(soft)a.report='Too soft  ·  Swing harder'
      }
      if(!isFinite(a.best))a.best=distance(a.origin,hole)
      if(!a.b.sunk&&a.shots===6)a.report='Six shots · Pick up'
      a.wait=a.b.sunk?1.82:.79
    }
  }
  function pose(a:Lane,t:number){
    const {b,origin:o,pet,ball,shaft,guide,shadow,p}=a
    const theta=a.flying?-1.21:p.seat?angle(p.input.q):a.held?a.clock*1.4:.03
    pet.root.position.set(o.x-1.36,o.y-.025,-o.z)
    a.foot.position.set(o.x-1.36,o.y+.014,-o.z);pet.root.rotation.y=Math.PI/2
    pet.pose(t,b.sunk?'cheer':'idle',.35,.36)
    shaft.position.set(o.x-.89,o.y+1.05,-o.z-.25*Math.sin(theta))
    shaft.rotation.set(theta,p.input.roll,.67,'YXZ')
    const down=new T.Vector3(0,-1,0)
    for(const grip of pet.grips){
      const arm=grip.parent!,target=arm.parent!.worldToLocal(shaft.position.clone()).sub(arm.position)
      arm.scale.y=target.length()/.56
      arm.quaternion.setFromUnitVectors(down,target.normalize())
    }
    ball.position.set(b.x,b.y+.18,-b.z);ball.rotation.x=-b.z/.18
    shadow.position.set(b.x,floor(hole,b.x,b.z,t)+.022,-b.z)
    a.trail.step(ball.position,!reduced&&a.flying&&!b.rolling&&!a.wait)
    if(!reduced&&b.sunk&&a.wait>1&&Math.floor(t*60)%7===0){
      for(const side of [-1,1])bits.burst(new T.Vector3(b.x+side*1.8,b.y+.25,-b.z),6,side===1?0xff7133:art.cream,5.4)
    }
    guide.position.set(b.x,b.y,-b.z);guide.rotation.y=-a.line
    guide.scale.z=Math.min(1,distance(b,hole)/10)
    badge(a)
  }
  function badge(a:Lane){
    const {p,b}=a
    const score=p.name.slice(0,9)+'  ·  '+a.total+(a.total===1?' stroke':' strokes')
    a.badge.textContent=(active(a)?'› ':'')+score+(a.done?'  ✓':active(a)?'  ·  '+distance(b,hole).toFixed(1)+' m left':'')
    a.card.style.fontSize=b.sunk?(rush()?'4vmin':'6vmin'):'2.65vmin'
    a.card.style.color=b.sunk?'#ffcb44':'#fff1c5'
    a.card.hidden=!active(a)||!a.flying&&!a.held&&a.practice<=0
    a.card.textContent=a.report
  }
  lanes.forEach(a=>a.p.addEventListener('change',()=>badge(a),{signal:ctx.signal}))
  function step(dt:number){
    const t=ctx.now(),mk=k.keys.has('KeyM'),ck=k.keys.has('KeyC')
    fly=Math.max(0,fly-dt);bits.step(dt,9)
    if(!locked&&(mk&&!mKey||players[0].events.some(e=>e.type==='control'&&e.id==='mode'&&!e.down))){
      mode=(mode+1)%3
      if(mode===1)holes.forEach((_,i)=>prepare(i))
      holeStart()
    }
    const current=turn,prior=index
    mKey=mk
    for(const a of lanes){
      a.practice-=dt
      if(active(a)&&(rush()||current===a.i)){
        if(a.flying)flight(a,dt,t)
        else input(a,dt,ck&&!cKey)
      }
      if(done||prior!==index)return
      if(hole===3&&!a.flying&&Math.abs(a.b.z-19)<6){
        const dx=6.75*Math.cos(t*1.35)*dt;a.b.x+=dx;a.origin.x+=dx
      }
      pose(a,t)
    }
    cKey=ck
    const a=lanes[turn],h=holes[hole]
    title.hidden=lanes.some(a=>a.flying)
    title.textContent=(hole+1)+'  '+h.name+'   ·   '+(wind>0?'→ ':'← ')+Math.abs(wind).toFixed(1)+' m/s'
    demo.hidden=locked||a.held||rush()
    hint.textContent=rush()?'Scramble Rush   ·   Play together   ·   '+h.tip:!a.p.seat&&!locked?ctx.meta.keys:
      a.flying?h.tip:clubs[a.club]+'  '+ranges[a.club]+' m   ·   '+(locked?h.tip:'Practice free   ·   Hold to count   ·   '+modes[mode])
    world.animate(t,wind,lanes.some(a=>a.b.sunk))
    audio.intensity(lanes.some(a=>a.flying)?.8:.39)
  }
  function render(){
    const count=rush()?players.length:1
    const shadows=ctx.screen.gl.shadowMap
    const enabled=shadows.enabled
    if(count>1)shadows.enabled=false
    for(let j=0;j<count;j++){
      const a=lanes[rush()?j:turn],{camera:c,b,line}=a,h=holes[hole]
      for(const other of lanes){
        const show=a===other
        other.ball.visible=other.shadow.visible=show
        other.trail.mesh.visible=show&&!reduced&&a.flying&&!a.wait&&!b.rolling
        other.foot.visible=other.pet.root.visible=other.shaft.visible=other.guide.visible=show&&!a.flying
        if(rush()){
          const cols=count===2&&innerHeight>innerWidth?1:2
          const full=count===3&&other.i===2
          const x=full?50:(other.i%cols+.5)*100/cols,y=Math.floor(other.i/cols)*50
          other.badge.style.left=(x-100/(2*cols)+2)+'%';other.badge.style.top=(y+9)+'%'
          other.card.style.left=x+'%';other.card.style.top=(y+36)+'%'
        }else{
          other.badge.style.left='1.5%';other.badge.style.top=(2+other.i*4.9)+'%'
          other.card.style.left='50%';other.card.style.top='81%'
        }
      }
      world.fade(a.flying||b.z>4)
      const offset=[0,1.35,-1.35,1.9,-1.6,.95,1.35,-1.1,.32][hole]
      const putt=a.club===0,high=b.z>7&&distance(b,hole)>5,stairs=hole===8&&b.z<38
      const teeHeight=stairs?8.5:high?5:putt?1.42:[3.27,3.8,2.85,4.25,4.5,3.5,5.35,4.45,4][hole]
      const teeX=b.x-5.6*Math.sin(line)+(b.z===0?offset:0)
      if(fly>0&&!reduced){
        const f=T.MathUtils.smoothstep(fly,0,2.5),end=hole===8?-8:0
        const z=h.length*f
        c.position.set(teeX*(1-f)+f*(hole%2?-8:8),teeHeight+f*(10+end),5.6-z*.88)
        c.lookAt(h.x*f,1+f*end,-8-f*(h.length-8))
      }else if(b.sunk){
        const a0=reduced?0:(1.82-a.wait)*.77
        c.position.set(b.x+Math.sin(a0)*5,b.y+2.16,-b.z+Math.cos(a0)*5)
        c.lookAt(b.x,b.y+1.26,-b.z)
      }else if(a.flying&&!reduced){
        if(a.landed||a.wait){
          const high=distance(b,hole)>5
          c.position.set(b.x+(high?.82:2.82),b.y+(high?6.8:3.18),-b.z+4.5)
          c.lookAt(b.x,b.y+.12,-b.z-.88)
        }
        else{c.position.set(b.x-1,Math.max(b.y+2.75,hole===8?b.y+3.5:4.3),5.3-b.z);c.lookAt(b.x,b.y-.46,-b.z-2)}
      }else{
        c.position.set(teeX,b.y+teeHeight,-b.z+6.16*Math.cos(line))
        c.lookAt(b.x+5*Math.sin(line),b.y+(stairs?-1.35:high?-.8:putt?.4:teeHeight>3.6?.28:.78),-b.z-5*Math.cos(line))
      }
      ctx.screen.draw(scene,c,j,count)
    }
    shadows.enabled=enabled
  }
  return {step,render,get turn(){return turn},get hole(){return hole},get mode(){return mode},
    get status(){return lanes.map(a=>({flying:a.flying,shots:a.shots,total:a.total,done:a.done,club:a.club,practice:a.practice,distance:distance(a.b,hole)}))},
    pause(){lanes.forEach(a=>a.held=false)},resume:layouts,dispose(){
      scene.remove(world.scene);scene.background=null
      courses.forEach(roof=>disposeTree(roof.scene))
      courses.clear()
      lanes.forEach(a=>{a.card.remove();a.badge.remove()});title.remove();hint.remove();demo.remove()
    }}
}
