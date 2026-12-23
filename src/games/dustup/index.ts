import {type Context} from '../../sdk'
import {gesture} from '../../sdk/catalog'
import {arena,modes,goals,missions,items} from './arena'
import {roof,colors} from './roof'
export function mount(ctx:Context){
  const {players,keyboard:k,audio,ui}=ctx,m=arena(players.length,ctx.random)
  const names=m.cars.map((_,i)=>players[i]?.name.slice(0,9)||['','Bo','Rio','Mo'][i])
  players.forEach((p,i)=>p.addEventListener('change',()=>{names[i]=p.name.slice(0,9)},{signal:ctx.signal}))
  const draw=roof(ctx,m,names)
  const header=ui.label('',50,6,3.6),tip=ui.label('',50,94,2.9)
  for(const el of [header,tip])el.style.cssText+=';padding:.27em .68em;border-radius:.37em;background:#30223d;color:#ffeabb'
  const guide=gesture('dustup','Move to start')
  guide.style.cssText='position:absolute;bottom:11%;left:50%;transform:translateX(-50%);font-size:2.7vmin;background:#30223d;padding:.14em .6em;border-radius:.46em'
  ui.root.append(guide)
  audio.theme([45,52,57,60,62,60,57,52],126)
  const engine=audio.loop()
  let stamp=-1,delivered=false,last='',peak=0,help=0
  const inputs=players.map((p,i)=>{
    p.layout({slug:'dustup',landscape:true,modes:[],bare:true,controls:[],playerColor:'#'+colors[i].toString(16).padStart(6,'0')})
    let held=0,dash=false,jump=false,hit=0,pulse=false
    return {read(dt:number){
      const s=p.buttons.steer,buttons=p.events.filter(e=>e.type==='control')
      const boost=p.seat?!!p.buttons.dash?.down:k.keys.has('Space')
      const brake=p.seat?!!p.buttons.hop?.down:k.keys.has('KeyX')
      const input={x:p.seat?s?.x||0:k.axis('ArrowLeft','ArrowRight'),z:p.seat?s?.y||0:k.axis('ArrowUp','ArrowDown'),
        dash:!dash&&(boost||buttons.some(e=>e.id==='dash'&&e.down)),
        hop:!jump&&(brake||buttons.some(e=>e.id==='hop'&&e.down)),brake:held>.19&&brake}
      dash=boost;jump=brake;held=brake?held+dt:0
      return input
    },feedback(send:boolean){
      const t=m.cars[i]
      if(send&&p.seat)p.face({mission:missions[t.mission],bonus:t.bonus,item:items[t.item]||'',cool:t.cool,bird:t.bird,score:t.score,practice:m.state.phase==='practice'})
      if(t.flash>hit)pulse=true
      if(pulse&&send){pulse=false;p.haptic(29);p.sound(111,.09)}
      hit=t.flash
    }}
  })
  return {get state(){return m.state},get trucks(){return m.cars.map(t=>({...t}))},
    step(dt:number){
      const previous=m.state.kick
      m.step(dt,inputs.map(p=>p.read(dt)))
      const {phase,time,kick}=m.state
      help=phase!=='race'?0:players.some((_,i)=>m.cars[i].fall>0)?2:Math.max(0,help-dt)
      if(kick>previous){audio.hit(.31+kick*2);peak++}
      if(phase!==last){if(phase==='break')audio.sting();audio.tone(350,.34,.15,phase==='race'?720:196);last=phase}
      const send=!delivered&&ctx.now()>stamp
      if(send){stamp=ctx.now()+.14;delivered=true}
      inputs.forEach(p=>p.feedback(send))
      const a=m.cars[0]
      engine(48+Math.hypot(a.vx,a.vz)*6,phase==='race'&&!a.bird?.027:0)
      audio.intensity(time<13?.93:.52)
      if(phase==='done'){
        const best=[...m.cars].sort((a,b)=>b.score-a.score||b.points-a.points)[0]
        const leaders=m.cars.filter(c=>c.score===best.score&&c.points===best.points)
        const winnerSeats=leaders.flatMap(c=>players[c.i]?[players[c.i].seat]:[])
        ctx.finish({scores:Object.fromEntries(players.map((p,i)=>[p.seat,m.cars[i].score])),winnerSeats,title:leaders.length>1?'Tie game':names[best.i]+' wins the roof',stat:best.score+' points · '+peak+' collisions',score:Math.max(...m.cars.slice(0,players.length).map(c=>c.score))})
      }
    },
    render(){
      delivered=false;draw()
      const {phase,time,mode,winner}=m.state
      guide.style.display=phase==='practice'&&players[0].seat?'flex':'none'
      tip.style.fontSize=phase==='break'?'min(2.7vmin,1.55vw)':'2.9vmin'
      const intro=phase==='race'&&time>63,won=phase==='break'&&time>1.9
      header.style.fontSize=intro||won?'5.4vmin':'3.6vmin'
      header.style.color=won||intro?'#ffcd43':'#ffeabb'
      header.style.rotate=won&&!ctx.reduced?'-2deg':'0deg'
      header.textContent=phase==='break'?(won?names[winner]+' wins round '+(mode+1)+'!':'Next up · '+modes[mode+1]):
        intro?'Round '+(mode+1)+'   /   '+modes[mode]:modes[mode]+(phase==='practice'?'   /   Practice':'   ·   '+Math.ceil(time))
      tip.hidden=phase==='race'&&time<61&&help<=0
      tip.textContent=phase==='break'?m.cars.map(c=>names[c.i].slice(0,5)+' '+c.score).join('   ·   '):!players[0].seat?ctx.meta.keys:
        goals[mode]+'   /   '+(mode===0&&m.cars.some(t=>t.bird)?'Pigeons drop soap':'Tap Hop to jump   ·   Hold to spin')
    },pause(){},resume(){},dispose(){}
  }
}
