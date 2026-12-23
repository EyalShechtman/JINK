import {roof} from './roof'
import type {Context} from '../../sdk'
import {rank,rivals,miss,foul,offset,rules} from './rules'
export type Hand={name:string,index:number,time:number,ready:boolean,rate:number,out:boolean,wins:number,color:string}
export function mount(ctx:Context){
  const {players,audio,keyboard}=ctx,solo=players.length===1,party=players.length>2
  const hands:Hand[]=players.map((p,index)=>{
    p.layout({slug:'standoff',bare:true,modes:[],controls:[]})
    return {get name(){return p.name},index,time:0,rate:17,ready:false,out:false,wins:0,color:p.color}
  })
  if(solo)hands.push({...hands[0],index:1,rate:1,color:'#44cabc'})
  const bestTimes=players.map(()=>miss)
  const clocks=players.map(()=>({delta:0,latency:Infinity,count:0}))
  let round=0,id=0,rule=0,opponent=0,lives=3,fastest=miss,at=0,next=0,start=0,result=0,verdict=()=>'',winner=-1,ended=false
  let bells=0,bait=0,trick='',gap=0,now=0,mouse=false,reset=true
  const active=()=>hands.filter(h=>!h.out)
  const capture=location.search.includes('capture')
  const clock=()=>capture?ctx.now()*1000:performance.now()
  const draw=roof(ctx)
  let rival=0
  audio.intensity(0)

  function prepare(){
    audio.music.gain.cancelScheduledValues(audio.context.currentTime);audio.music.gain.value=0
    audio.intensity(0);reset=false;start=next=now;result=at=bells=bait=0;winner=-1;verdict=()=>'';id++
    rival=opponent;rule=round%4
    trick=rivals[solo?opponent:round%6][3]
    for(const h of hands){
      h.time=0;h.ready=false
      if(solo&&h.index===1){h.name=rivals[opponent][0];h.ready=true}
    }
    players.forEach((p,i)=>{
      clocks[i]={delta:0,latency:Infinity,count:0}
      p.face({round:id,rule,active:!hands[i].out,sync:now})
    })
  }
  function schedule(){
    at=now+2950+ctx.random()*1900+(rule===1?900:0)
    gap=at-now
    players.forEach((p,i)=>p.face({id,at:at+clocks[i].delta}))
  }
  function resolve(){
    const live=active()
    const r=rank(live,party)
    let selected=r.index
    if(!party&&live.every(h=>h.time>=miss))selected=-1
    winner=selected<0?-1:party?[...live].sort((a,b)=>a.time-b.time)[0].index:selected
    result=now;audio.intensity(.46)
    const shame=live.find(h=>h.time===foul)
    verdict=()=>(shame?shame.name.slice(0,10)+' wins the itchy paw award!   /   ':'')+
      (selected<0?'Too close to call. Again!':hands[selected].name+(party?' is out':' wins'))
    for(const h of live)if(h.index<players.length){
      bestTimes[h.index]=Math.min(bestTimes[h.index],h.time)
      fastest=Math.min(fastest,h.time)
    }
    if(selected>=0){
      if(party){hands[selected].out=true;ended=active().length===1}
      else if(solo){
        if(selected===0)opponent++
        else lives--
        ended=!lives||opponent===6
      }else ended=++hands[selected].wins===3
    }
    for(const h of hands)players[h.index]?.face({result:h.out?'Out':h.time===foul?'Jumped it!':h.time>=miss?'Miss':h.time+' ms'})
    audio.hit(.8);audio.tone(430,.31,.18,85)
  }
  function step(){
    now=clock()
    if(reset)prepare()
    if(result){
      if(now-result<3000)return
      if(ended){
        const best=fastest<miss?fastest+' ms':'No hits'
        ctx.finish({winnerSeat:players[winner]?.seat??-1,
          scores:Object.fromEntries(players.map((p,i)=>[p.seat,(solo||party?'':hands[i].wins+' / 3 · ')+(bestTimes[i]<miss?bestTimes[i]+' ms':'No hits')])),
          title:solo?opponent===6?'Rooftop champion':opponent+' of 6 beaten':hands[winner].name+' wins!',
          stat:'Quickest draw   •   '+best+'   /   '+(round+1)+' rounds',
          score:(solo?opponent*3000:0)+Math.max(0,2500-fastest)})
      }else{round++;prepare()}
      return
    }
    players.forEach((p,i)=>{
      const h=hands[i],c=clocks[i]
      if(h.out)return
      if(!p.seat){
        const hip=keyboard.keys.has('Space')
        if(!at)h.ready=hip
        else if(!h.time){
          if(now<at&&(!hip||keyboard.mouse.down))h.time=foul
          else if(!hip&&keyboard.mouse.down&&!mouse)h.time=rule===3&&keyboard.mouse.x<0?miss:Math.max(1,Math.round(now-at))
          if(now>at+2300)h.time=miss
        }
        mouse=keyboard.mouse.down
      }
      for(const e of p.custom){
        const [serial,value,rate]=String(e.value).split(',').map(Number)
        if(e.id==='pose'&&Math.abs(serial)===id)h.ready=serial>0
        if(serial!==id)continue
        if(e.id==='late')reset=true
        if(e.id==='pong'&&!at&&Number.isFinite(rate)){
          const sync=offset(value,now,rate)
          if(sync.latency>=0&&sync.latency<c.latency)Object.assign(c,sync)
          c.count++
        }
        if(e.id==='shot'&&at&&!h.time&&value>0&&value<=foul&&rate>=1&&rate<=150){
          h.time=value;h.rate=rate
        }
      }
    })
    if(reset)return
    if(!at){
      if(now>=next){
        players.forEach((p,i)=>{if(clocks[i].count<6)p.face({sync:now})})
        next=now+178
      }
      if(active().every(h=>h.ready)&&players.every((p,i)=>hands[i].out||!p.seat||clocks[i].count>=4)&&now-start>850)schedule()
      return
    }
    const left=at-now,beats=rule===1?3:rule===2?2:1
    if(left>0)audio.music.gain.value=0
    if(!bait&&left<gap*.76){
      audio.tone(336,.45,.033,235,'sawtooth')
      bait=1
      const index=rivals.findIndex(r=>r[3]===trick)
      audio.tone([210,113,1310,835,288,700][index],.24,.14,[85,42,2050,573,141,404][index],'triangle')
      if(index===1)audio.tone(138,.22,.23,48,'triangle')
    }
    if(bait===1&&left<gap*.61){
      bait=2;audio.tone(trick==='Double'?380:163,.28,.07,112,'triangle')
    }
    if(bells<beats&&left<=(beats-1-bells)*820){
      bells++;audio.tone(865,.56,.25);audio.tone(1320,.29,.16)
    }
    if(solo&&!hands[1].time&&left<=0)hands[1].time=Math.round(rivals[opponent][2]+ctx.random()*65)
    if(active().every(h=>h.time)&&left<-Math.min(2300,Math.max(...active().map(h=>h.time))))resolve()
    else if(left< -7000)reset=true
  }
  const info=ctx.ui.label('',50,5,4),bottom=ctx.ui.label('',50,94,3.6)
  for(const el of [info,bottom]){
    el.style.cssText+=';background:#17152a;width:100%;height:'+(el===info?10:12)+'%;display:grid;place-items:center;color:#ffda74;text-align:center'
  }
  const chips=hands.map((h,i)=>{
    const el=ctx.ui.label('',(i+.5)*100/hands.length,94,3.6)
    el.style.cssText+=';background:#17152a;color:'+h.color+';padding:.22em .55em;border-radius:.25em'
    return el
  })
  bottom.style.zIndex='0'
  for(const chip of chips)chip.style.zIndex='1'
  const phone=!!players[0].seat
  const trail=ctx.ui.label('',50,64,3.4)
  trail.style.cssText+=';width:3vmin;height:2vmin;border-radius:60%;background:#38ddc8;box-shadow:-1.6vmin .3vmin #45bfa8,-3vmin .3vmin #2b9287'
  const demo=ctx.ui.label('',50,66,4)
  demo.style.cssText+=';width:6vmin;height:11vmin;border:.65vmin solid #fff2c6;background:#e6532a;border-radius:1vmin;box-shadow:inset 0 1.2vmin #211a3c,inset 0 -1.2vmin #211a3c'
  let last=''
  return {hands,get at(){return at},get rule(){return rule},get round(){return round},get result(){return result},step,
    render(){
      const left=at?(at-now)/1000:99,age=(now-start)/1000
      draw(hands,rival,age,left,result?(now-result)/1000+.001:0,winner,rule,bells)
      const flight=(now-result)/280
      trail.hidden=ctx.reduced||!result||winner<0||flight>1
      if(!trail.hidden){
        const direction=winner<hands.length/2?1:-1
        trail.style.left=(50+direction*(flight-.5)*(rule===3?25:45))+'%'
        trail.style.top=(rule===3?58+flight*13:56-flight*21)+'%'
        trail.style.rotate=direction>0?'-24deg':'204deg'
      }
      demo.hidden=!!at||!phone
      if(!demo.hidden)demo.style.rotate=(ctx.reduced?150:130+50*Math.cos(age*4))+'deg'
      const key=[round,id,at,left<=0,bells,bait,left<1.2,verdict(),...hands.map(h=>h.name+h.ready)].join('/')
      if(key===last)return
      last=key
      const setup=!at&&!result
      const trickName=['Cough!','BANG!','Chirp!','Ding…?','Knock knock!','Achoo!'][rivals.findIndex(r=>r[3]===trick)]
      const mode=solo?'Rival '+(rival+1)+' / 6    •    '+lives+' lives':party?'Last draw is out':'First to three'
      info.textContent=verdict()||(setup?mode+'   /   '+rules[rule]:left<=0?'DRAW!':
        bells?rule===2?'Blue!   Wait':bells+'   /   3':bait===1?trickName:left<1.2?'':bait===0?rules[rule]:'')
      info.style.color=left<=0&&!result?'#ff6234':'#ffda74'
      chips.forEach((el,i)=>{
        const h=hands[i]
        el.hidden=!result&&!setup
        el.textContent=h.name.slice(0,hands.length>2?8:14)+'   '+(result?h.time===foul?'Early!':h.time>=miss?'Miss':h.time?h.time+' ms':'Out':h.out?'Out':!h.ready?'↓':solo||party?'Ready':h.wins+' / 3')
      })
      bottom.textContent=result||setup?'':!phone?'Release Space and click'+(rule===3?' on the right':''):
        left<=0?rule===3?'Hit the bottle!':'Raise level and tap':!bait&&rule===3?'Tap Bottle on the bell':''
      if(setup)info.textContent=phone?'Top edge down   •   Hold tight and clear some space':'Try it   /   Hold Space to holster'
      if(setup&&round)info.textContent=mode+'   /   '+rules[rule]
      if(!setup&&!result&&!bait)info.textContent=mode+'   /   '+rules[rule]

    },
    pause(){},resume(){if(!result)reset=true;else result=clock()},dispose(){}}
}
