import * as T from 'three'
import type {Context} from '../../sdk'
import {gesture} from '../../sdk/catalog'
import {pendulum,clamp} from './swing'
import {card,delivery,rack,simulate,splits} from './physics'
import {board} from './board'
import {warm} from './warm'
import {ribbon} from './ribbon'
import {alley} from './alley'
export function mount(ctx:Context){
  const {players,keyboard:k,ui,audio,reduced}=ctx
  const {scene,camera,flash,ball,pins,guide,sweep,crank,fans,bowlers,bits}=alley(ctx)
  const wake=ribbon(scene,0x72ffdc,.116,14)
  warm(ctx.screen.gl,scene,camera)
  const streak=new T.Vector3()
  let strike=false
  const rumble=audio.loop()
  audio.theme([45,52,57,60,55,52,50,52],105)
  let count=ctx.mode?Math.floor(ctx.mode/3):players.length,mode=ctx.mode?ctx.mode%3:count>=3?1:0,turn=0,round=0,clears=0,locked=false
  const rolls:number[][]=[[],[],[],[]],strikes=[0,0,0,0]
  let state='aim',time=0,impact=0,kick=0,cool=0,held=false,elapsed=0,slider=0,stance=0,line=0
  let speed=0,mouse=false
  let swing=pendulum(players[0].input),b=delivery(0,0,0,0),deck=rack(mode===2?splits[0]:undefined,ctx.random),loft=false
  const label=(x:number,y:number,size:number)=>{
    const l=ui.label('',x,y,size)
    l.style.cssText+=';padding:.23em .59em;background:#291835;color:#ffedbf;border-radius:.4em'
    return l
  }
  const scoreboard=label(1.5,2,2.48),tip=label(50,96,2.65),modeText=label(50,6,2.9),result=ui.label('',50,73,7)
  scoreboard.style.transform='none';scoreboard.style.whiteSpace='pre'
  const demo=gesture('nightlanes','Hold tight · Clear some space')
  const how=label(80,17,2.36);how.append(demo)
  const frames=()=>mode===1?5:10
  const name=(i:number)=>players.length===1&&count>1?'P'+(i+1):players[i].name
  const drawBoard=board(scoreboard,rolls,name)
  const active=()=>players[turn%players.length]
  function update(labelsOnly=false){
    const title=mode===2?'Spare Challenge':frames()+' frames'
    const frame=mode===2?round+1:card(rolls[turn],frames()).frame
    modeText.textContent=locked?name(turn)+'  ·  '+frame+' / '+frames():title+'  ·  '+count+'P'
    drawBoard(count,turn,frames(),mode===2,clears)
    scoreboard.hidden=state!=='aim'
    modeText.hidden=state!=='aim'
    if(labelsOnly)return
    players.forEach(p=>p.layout({slug:'nightlanes',bare:true,modes:['swing','tilt','pointer'],controls:[],
      status:state==='roll'?'Rolling…':p===active()?name(turn)+'  ·  Frame '+frame:name(turn)+' is up',
      private:locked?title:'Mode · '+title,icon:count+' player'+(count>1?'s':''),
      gesture:'Drag and release to roll'}))
  }
  players.forEach(p=>p.addEventListener('change',()=>update(true),{signal:ctx.signal}))
  update()
  let modeKey=false,peopleKey=false
  function reset(){
    state='aim';strike=false;time=impact=0;held=false;result.textContent='';update()
  }
  function next(){
    const left=deck.filter(p=>!p.down)
    const n=deck.length-left.length
    let done=false
    if(mode===2){
      if(!left.length)clears++
      done=++round===10;deck=rack(splits[round],ctx.random)
    }else{
      const r=rolls[turn],old=card(r,frames())
      r.push(n)
      if(n===10)strikes[turn]++
      const s=card(r,frames())
      if(s.frame!==old.frame||s.done){
        if(++turn===count){turn=0;done=s.done}
        slider=stance=0
        players.forEach(p=>p.face({reset:true}))
      }
      deck=s.fresh?rack(undefined,ctx.random):left
    }
    if(done){
      const scores=rolls.slice(0,count).map(r=>card(r,frames()).total),score=Math.max(...scores),i=scores.indexOf(score)
      ctx.finish(mode===2?{mode:count*3+mode,scores:{[players[0].seat]:clears+' / 10 splits'},title:clears>=7?'Gold':clears>=4?'Silver':'Bronze',score:clears,stat:clears+' splits cleared'}:
        {mode:count*3+mode,title:(count===1?'Final':scores.filter(s=>s===score).length>1?'Tie':name(i))+' · '+score,score,
          scores:Object.fromEntries(players.map((p,j)=>[p.seat,scores[j]+' pts'])),
          winnerSeats:players.filter((_,j)=>players.length===1||scores[j]===score).map(p=>p.seat),stat:strikes[i]+(strikes[i]===1?' strike  ·  ':' strikes  ·  ')+scores.map((s,j)=>name(j)+' '+s).join('  ')})
    }else reset()
  }
  function step(dt:number){
    const t=ctx.now(),p=active(),m=p.input
    time+=dt;cool-=dt;kick=Math.max(0,kick-dt);bits.step(dt,10)
    const press=(id:string)=>p.events.some(e=>e.type==='control'&&e.id===id&&!e.down)
    const mk=k.keys.has('KeyM'),pk=k.keys.has('KeyP')
    if(!locked&&!held){
      if(players.length===1&&(press('people')||pk&&!peopleKey)){count=count%4+1;mode=count>=3?1:0;deck=rack(undefined,ctx.random);update()}
      if(press('mode')||mk&&!modeKey){mode=(mode+1)%(count===1?3:2);deck=rack(mode===2?splits[0]:undefined,ctx.random);update()}
    }
    modeKey=mk;peopleKey=pk
    if(state==='aim'){
      if(!held){
        for(const e of p.events)if(e.type==='control'){
          if(e.id==='aim')slider=e.x
          if(e.id==='stance')stance=e.x
          if(e.id==='center')slider=stance=0
        }
        slider=clamp(slider+k.axis('ArrowLeft','ArrowRight')*dt*.75)
        stance=clamp(stance+k.axis('KeyA','KeyD')*dt)
        line=clamp(slider+m.roll*.72)*2.5
      }
      const down=p.seat?p.buttons.grip?.down:k.keys.has('Space')||k.mouse.down
      const stroke=p.events.find(e=>e.type==='swing')
      const drag=stroke&&m.q[2]===0&&(m.q[0]!==0||m.q[1]!==0)
      if(!held&&(down||press('grip')||drag)){
        mouse=k.mouse.down;held=true;swing=pendulum(m);elapsed=0;audio.tone(150,.1,.09,80)
      }
      if(held){
        elapsed+=dt;swing.sample(dt,m,stroke)
        if(!down){
          const shot=swing.release(m,.3+.7*Math.abs(Math.sin(elapsed*2)))
          if(!p.seat){shot.hook=k.axis('KeyQ','KeyE')*.75;if(mouse)line=k.mouse.x*2.45}
          if(drag)line=m.x*2.5
          b=delivery(stance*1.9,line+shot.error,shot.power,shot.hook)
          speed=Math.round(16+b.vz*.84);loft=shot.loft;state='roll';time=0;held=false;locked=true;update()
          audio.hit(.55);p.haptic(25)
        }
      }
      tip.textContent=held?'Swing through  ·  Lift thumb  ·  '+Math.round(100*(m.wind||.3+.7*Math.abs(Math.sin(elapsed*2))))+'%':
        p.seat?'Tilt or slide to aim   ·   Hold, swing, lift thumb   ·   Keep the phone!':ctx.meta.keys
    }else if(state==='roll'){
      const slow=!reduced&&b.z>21&&impact<.49
      const h=dt*(slow?.39:1)
      const hit=simulate(b,deck,h)
      if(loft&&time>=.32&&time-dt<.32){audio.hit(1);p.haptic(40);ui.pop('Thud!',78,41,580)}
      if(b.z>=24||hit||impact)impact+=h
      if(hit>1&&cool<=0){
        cool=.055;kick=.12
        audio.hit(.65);audio.tone(460+hit*27,.09,.14,245,'triangle');p.haptic(12)
        if(!reduced)bits.burst(new T.Vector3(b.x,.48,-Math.min(27,b.z)),6,artGold,3)
      }
      tip.textContent=b.gutter?'In the channel':speed+' km/h  ·  '+(Math.abs(b.hook)<.09?'Straight':b.hook>0?'Right hook':'Left hook')
      if(impact>.79){
        state='sweep';time=0
        const n=deck.filter(p=>p.down).length,clear=n===deck.length
        strike=n===10
        drawBoard(count,turn,frames(),mode===2,clears,n)
        result.style.color=strike?'#ffe075':'#ffefc3'
        result.style.top=strike?'19%':'73%'
        result.style.fontSize=strike?'10vmin':'6vmin'
        if(strike){
          audio.sting();audio.duck()
          if(!reduced)result.animate([{scale:'.45',rotate:'-9deg'},{scale:'1.16'},{scale:'1'}],{duration:360})
        }
        result.textContent=clear?n===10?'STRIKE!':mode===2?'CLEARED!':'SPARE!':n+' down'
        if(clear){audio.tone(523,.36,.15,1046);p.sound(784);p.haptic([30,40,60])
          if(!reduced)bits.burst(new T.Vector3(0,1,-24),76,artGold,6)}
      }
    }else if(time>(strike?2.06:1.03)){next();return}
    const aim=state==='aim',s=state==='sweep'?Math.max(0,time-(strike?1.03:0)):0
    scoreboard.hidden=!aim&&state!=='sweep'||strike
    tip.hidden=!aim&&(state!=='roll'||time===0||time>.85)
    flash.intensity=strike&&!reduced?32+19*Math.sin(9*time):0
    if(strike&&!reduced&&time<1.1&&Math.floor(time*60)%6===0){
      for(const side of [-1,1])bits.burst(new T.Vector3(side*3,.85,-24),8,side<0?0x5cfcdc:artGold,7)
    }
    rumble(60+b.vz*2,aim||impact?0:.04);audio.intensity(aim?.41:.88)
    how.hidden=locked||held;guide.visible=aim;guide.position.x=stance*1.9;guide.rotation.y=Math.atan2(stance*1.9-line,24)
    crank.rotation.z=s*7;sweep.visible=s>0;sweep.position.set(0,2.18-2*Math.min(1,s*4),-22.45-Math.max(0,s-.3)*10)
    pins.forEach((mesh,i)=>{
      const pin=deck[i];mesh.visible=!!pin
      if(!pin)return
      mesh.position.set(pin.x,(pin.down?.22*Math.sin(pin.angle):0)+(pin.down?0:Math.max(0,Math.min(1,(s-.12)*6))*1.59),-pin.z)
      if(pin.down&&s)mesh.position.z=Math.min(mesh.position.z,sweep.position.z-.3)
      mesh.quaternion.setFromAxisAngle(new T.Vector3(-pin.dz,0,-pin.dx),pin.angle)
    })
    fans.forEach((f,i)=>{
      f.pose(t+i,s||strike?'cheer':'idle',Math.sin(t+i)*.3)
      f.root.position.y=-.026+(strike&&!reduced?.65*Math.abs(Math.sin(7*time+i*.32)):0)
    })
    bowlers.forEach((pet,i)=>{
      pet.root.visible=aim&&p===players[i]
      pet.root.position.set(stance*1.9-.85,0,1.4);pet.root.rotation.y=Math.PI
      pet.pose(t,s?'cheer':'idle')
      pet.grips[0].parent!.rotation.x=held?(p.seat?-swing.arm*1.7:Math.sin(elapsed*4)*1.2):aim?-0.4+(locked||reduced?0:.46*Math.sin(3*t)):-1.45
      if(aim&&pet.root.visible)pet.grips[0].getWorldPosition(ball.position).add(new T.Vector3(.18,0,0))
    })
    ball.visible=aim||b.z<29
    if(!aim){
      ball.position.set(b.x,b.gutter?.23:.48+(loft?Math.max(0,1-time/.32)*1.35:0),-b.z)
      ball.rotation.x=-b.z/.48

    }else ball.rotation.set(0,0,0)
    wake.step(streak.set(b.x,.06,-b.z),!aim&&!reduced&&!impact&&!b.gutter)
    if(strike&&!reduced){
      camera.position.set(0,2.38,-14.5+Math.min(1,time)*1.8);camera.lookAt(0,1.72,-24.2)
    }else if(aim){camera.position.set(stance*.7,3.25,7.68);camera.lookAt(0,1.07,-5)}
    else if(b.z<19&&!reduced){camera.position.set(b.x*.8,1.85,4-b.z);camera.lookAt(b.x,.58,-b.z-3)}
    else{camera.position.set(reduced?0:1.45,kick+2.63,-18.5);camera.lookAt(0,1.16,-25.3)}
  }
  const artGold=0xffc453
  return {step,get state(){return state},get turn(){return turn},get depth(){return b.z},render(){ctx.screen.draw(scene,camera)},
    pause(){held=false},resume(){update()},dispose(){how.remove();tip.remove();modeText.remove();scoreboard.remove();result.remove()}}
}
