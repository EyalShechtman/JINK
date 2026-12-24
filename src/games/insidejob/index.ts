import type {Context,Player} from '../../sdk'
import {advance,create,verb,jobs,clamp,type Hand} from './rules'
import {dial,distance} from './dial'
import {comic} from './comic'

function control(p:Player,ctx:Context){
 const d=dial(),{keys,axis,mouse}=ctx.keyboard
 let held=false,jobHeld=false,x=0,y=0,reset=false
 return {
  sync(){d.centre(0);held=false;reset=true},
  read(dt:number,v:number){
   const m=p.input,drag=p.buttons.trace,key=!p.seat
   const fallback=p.last?.modes.length===0
   const down=key?keys.has('Space')||mouse.down:!!(p.buttons.action?.down||v===3&&drag?.down)
   const job=key?keys.has('KeyJ'):!!p.buttons.job?.down
   const tap=!held&&down||p.events.some(e=>!held&&e.type==='control'&&e.id==='action'&&e.down)
   const choose=job&&!jobHeld||p.events.some(e=>!jobHeld&&e.type==='control'&&e.id==='job'&&e.down)
   jobHeld=job;held=down
   if(p.custom.some(e=>e.id==='zero')){d.centre(0);reset=true}
   const hor=axis('ArrowLeft','ArrowRight'),ver=axis('ArrowUp','ArrowDown')
   if(key){
    x=clamp(x+dt*hor*.96);y=clamp(y+dt*ver*.96)
    if(v===0)x=y=0
   }else if(fallback){
    if(drag?.down){x=drag.x;y=drag.y}
    for(const e of p.events)if(e.type==='control'&&e.id==='trace'){x=e.x;y=e.y}
   }else{x=clamp(m.roll*1.9);y=clamp(m.pitch*1.9)}
   const rot=fallback?{value:x*7,detent:Math.round(x*7)}:d.advance(m.dial,key?dt*hor*5:0)
   const hand:Hand={angle:rot.value,detent:rot.detent,x,y,down,tap,
    steady:key?Number(!hor&&!ver&&!down):m.steady,shake:key?0:m.shake,
    u:key?(mouse.x*800+5)/284:drag?.down?drag.x:m.x,
    v:key?(mouse.y*450+19)/284:drag?.down?drag.y:m.y}
   return {hand,choose,reset}
  },
  clear(){reset=false;x=y=0}
 }
}

export function mount(ctx:Context){
 let sensorDeadline=2.3
 const {players,audio}=ctx,n=players.length,view=comic(ctx),saved='insidejob-cases'
 const cleared:number[]=JSON.parse(localStorage.getItem(saved)||'[]')
 let s=create(ctx.mode),sent=0,prev='',lastClick=0,wait='',sync=true
 let flush:(()=>void)|undefined
 const moves=players.map(()=>0)
 const controls=players.map(p=>{
  p.layout({slug:'insidejob',bare:true,modes:['dial','tilt','steady','shake','jolt'],gesture:'Turn, listen, then set',status:'Drag to turn and tilt',controls:[]})
  return control(p,ctx)
 })
 audio.theme([43,50,55,58,62,65,62,53],104)
 // Offline highlights have no access to the private pad speaker.
 const record=audio.context instanceof OfflineAudioContext
 const hum=audio.loop()
 return {probe:()=>({...s,v:verb(s)}),
  step(dt:number){
   const t=ctx.now(),v=verb(s),stage=s.stage,k=stage%n
   for(const p of players)if(t>sensorDeadline&&p.seat&&!p.seq&&p.last?.modes.length){
    p.layout({...p.last,modes:[]});sync=true
   }
   const readings=controls.map(c=>c.read(dt,v))
   if(!s.active&&readings[0].choose){s=create((s.job+1)%jobs.length);audio.hit(.5);sync=true}
   const hands=readings.map((_,i)=>readings[(i+k)%n].hand)
   const warning=s.warning,count=s.count
   advance(s,hands,dt)
   const success=stage!==s.stage||s.count!==count
   if(success){
    if(v<6&&!s.failed)moves[k]++
    audio.hit(.66);audio.tone(440,.39,.1,880);audio.tone(660,.6,.09,1320)
    if(stage!==s.stage)controls.forEach(c=>c.clear())
   }
   if(s.warning>warning){audio.tone(277,.47,.17,110,'triangle');players[k].haptic(90)}
   if(v===0&&(record||!players[0].seat)&&lastClick!==s.detent){
    lastClick=s.detent;audio.tone(s.near?1240:distance(s.gate,s.detent)<2?830:660,.105,.19,420)
   }
   if(v===3&&hands[0].down&&s.hold>0&&s.hold!==lastClick){
    lastClick=s.hold;audio.tone(370+s.hold*93,.16,.11);players[k].haptic(12)
   }
   hum(86+2*s.alarm,v===4?.035:s.alarm*.0002)
   audio.intensity(v===6?.92:v===0||v===5?.06:.31+s.alarm*.005)
   wait=!s.lamp?'Light · Tilt into the green':!s.pump?'Pump · Keep it green':v!==0&&!s.signal&&n>1?'Spotter · Hold cover':''
   const tag=[s.active,s.job,s.stage,s.count,s.detent,s.ready,s.signal,wait].join()
   sync ||= readings.some(r=>r.reset)
   if(sync||prev!==tag||success||t>=sent&&(players[0].last?.modes.length===0||n>1||v===1||v===3||v===4)){
    prev=tag;sent=t+.148
    const reset=sync
    flush=()=>players.forEach((p,i)=>{
     const role=(i+n-s.stage%n)%n
     p.face({role,n,failed:s.failed,touch:!p.last?.modes.length,v:verb(s),leader:i===0,active:s.active,job:s.job,gate:jobs[s.job].gates[s.count]??0,
      dir:s.count%2?-1:1,angle:s.angle,ready:s.ready,x:s.x,y:s.y,tx:s.tx,count:s.count,hold:s.hold,
      signal:s.signal,pressure:s.pressure,goal:.42*Math.sin(s.age*.56+s.job),pop:success,sync:reset,wait})
    })
    if(sync)controls.forEach(c=>c.clear())
    sync=false
   }
   if(verb(s)===7&&s.age>8){
    if(!s.failed&&!cleared.includes(s.job)){cleared.push(s.job);localStorage.setItem(saved,JSON.stringify(cleared))}
    ctx.finish({mode:s.job,cooperative:true,title:s.failed?'Hock caught you!':jobs[s.job].headline,
     scores:Object.fromEntries(players.map((p,i)=>[p.seat,moves[i]+(moves[i]===1?' move':' moves')+' as lead'])),
     score:s.failed?0:Math.max(1,1500+250*s.job-Math.floor(s.total)-s.mistakes*41),
     stat:s.clean+' clean moves in a row · '+cleared.length+' / 5 returned'})
   }
  },
  render(){flush?.();flush=undefined;view.draw(s,wait)},pause(){},resume(){sensorDeadline=ctx.now()+2.3;sync=true;controls.forEach(c=>c.sync())},dispose(){view.dispose()}}
}
