import type {Context} from '../../sdk'
import {flight,kite,arc,chain,move,hit,medal,type Kite,type Kind} from './physics'
import {bow,tear,brush,hillside,paintKite,ink,cream,gold} from './art'

export function mount(ctx:Context){
  const {keyboard,audio,players,random,reduced}=ctx,world=hillside(ctx)
  const canvas=document.createElement('canvas')
  canvas.width=1600;canvas.height=900;canvas.style.pointerEvents='none'
  ctx.ui.root.append(canvas)
  const c=canvas.getContext('2d')!,{dot,text,path}=brush(c)
  let elapsed=0,started=false,range=false,round=0,wind=1,freeze=0,cheer=0,next=0,dragon=false
  const ribbon=chain(55,300,12,14)
  const bows=players.map((p,i)=>{
    p.layout({slug:'kitearrow',bare:true,playerColor:p.color,modes:['pointer','tilt'],status:'Aim and pull down',
      controls:[{kind:'pull-string',id:'string',label:'Pull down'},...players.length===1?[{kind:'button' as const,id:'range',label:'Range'}]:[],{kind:'button',id:'pauseGame',label:'Pause'}]})
    return {p,i,origin:800+(i-(players.length-1)/2)*Math.min(345,980/players.length),x:800,y:450,power:0,held:0,shots:0,score:0,streak:0,best:0,hits:0,hum:audio.loop()}
  })
  type Bow=typeof bows[number]
  const arrows:{x:number,y:number,dx:number,dy:number,seconds:number,t:number,b:Bow}[]=[]
  const bursts:{x:number,y:number,color:string,t:number,msg:string}[]=[]
  const clouds:{x:number,y:number,r:number,color:string}[]=[]
  let kites:Kite[]=[]
  function spawn(i:number){
    const kind:Kind=range?'target':i===0&&round===2&&!dragon?'dragon':i===7?'paint':i===2?'whale':i%3===0?'box':'fish'
    const k=kite(kind,i,round,bows.length)
    if(i===5||i===6)k.homeX=i===5?215:1385
    if(round===2&&!dragon&&i)k.homeX=i===1||i===5?212:1358
    return k
  }
  function launch(){
    kites=(range?[0,1,2]:round===0?[0,1,2,3,4,7]:round===2&&!dragon?[1,2,5,6,0]:[0,1,2,3,4,5,6,7]).map(spawn)
    audio.tone(440,.5,.12,880)
  }
  launch()
  audio.theme([62,69,74,76,81,78,69,66],110)
  function impact(a:typeof arrows[number]){
    const {b}=a,x=a.x+a.dx,y=a.y+a.dy
    const candidate=kites.map(k=>({k,points:hit(k,{x,y})})).filter(v=>v.points).sort((a,b)=>Number(a.points===125)-Number(b.points===125))[0]
    if(!candidate){b.streak=0;audio.tone(146,.23,.07,85);return}
    const {k,points}=candidate
    const rival=bows.find(o=>o!==b&&o.streak>=3)
    if(rival){b.streak=Math.max(b.streak,rival.streak);rival.streak=0}
    b.hits++;b.streak++;b.best=Math.max(b.streak,b.best)
    const bonus=points*(range?1:Math.min(5,b.streak))
    b.score+=bonus
    k.flash=.13;k.cut=points===125
    if(!--k.hp)k.fall=.001
    if(k.kind==='dragon'&&!k.hp){dragon=true;audio.sting()}
    if(k.kind!=='target'&&!k.cut){
      audio.tone(280,.19,.085,48,'sawtooth')
      audio.tone(1250,.1,.032,250,'square')
    }
    const angle=-.13*Math.sin(ctx.now()*2+k.i),cos=Math.cos(angle),sin=Math.sin(angle)
    if(!k.cut)k.pins.push({x:(x-k.x)*cos-(y-k.y)*sin,y:(x-k.x)*sin+(y-k.y)*cos,color:b.p.color})
    if(k.kind==='paint')for(let i=0;i<30;i++)clouds.push({x:x+random()*340-170,y:y+random()*120-60,r:15+random()*45,color:i%2?'#ff347886':'#ff9b5688'})
    if(clouds.length>150)clouds.splice(0,30)
    bursts.push({x,y,t:0,color:b.p.color,msg:(rival?'Steal! ':k.cut?'Snip! ':points===100?'Bullseye! ':'')+'+'+bonus})
    audio.hit(.75);audio.tone(530+Math.min(8,b.streak)*60,.35,.17,1220)
    b.p.sound(780,.2);b.p.haptic([18,27,38]);cheer=.68;freeze=reduced?0:.05
  }
  function input(b:Bow,dt:number){
    const {p}=b,m=p.seat?p.input:keyboard.mouse
    const sway=Math.min(28,b.held**2*2)
    b.x=800+800*m.x+sway*Math.sin(ctx.now()*4)
    b.y=450+450*m.y+sway*Math.cos(ctx.now()*3)
    function draw(down:boolean,power:number){
      if(down){
        if(Math.floor(power*8)>Math.floor(b.power*8))audio.tone(175+power*400,.06,.04,130,'triangle')
        b.power=power
      }else{
        if(Math.max(b.power,power)>.07){
          started=true
          arrows.push({x:b.x,y:b.y,...flight(Math.max(b.power,power),wind,p.input.roll),t:0,b})
          audio.hit(.55);audio.tone(1100,.22,.09,160,'triangle');b.shots++
        }
        b.power=b.held=0
      }
    }
    const key=keyboard.mouse.down||keyboard.keys.has('Space')
    if(!p.seat)draw(key,Math.min(1,b.held*1.8))
    for(const e of p.events)if(e.type==='control'&&(e.id==='draw'||e.id==='string'))draw(e.down,e.id==='draw'?(1+e.y)/2:e.y)
    if(p.seat?p.buttons.draw?.down||p.buttons.string?.down:key)b.held+=dt
    b.hum(95+b.power*246,b.power*.018)
  }
  function chip(s:string,x:number,y:number,width:number,color=cream){
    c.fillStyle=ink;c.beginPath();c.roundRect(x-width/2,y-26,width,52,18);c.fill();text(s,x,y,29,color)
  }
  function shaft(x:number,y:number,color:string,size:number){
    c.save();c.translate(x,y);c.scale(size,size)
    path(ink,'M0 0L-24 62',9);path(cream,'M0 0L-24 62',4)
    path(color,'M-18 37L-13 57L-24 77L-28 59L-40 65L-31 41Z');c.restore()
  }
  return {bows,get elapsed(){return elapsed},get kites(){return kites},
    step(dt:number){
      const t=ctx.now()
      if(!started&&bows.length===1&&!range&&(keyboard.keys.has('KeyR')||players[0].buttons.range?.down||players[0].custom.some(e=>e.id==='range'))){range=true;launch()}
      wind=Math.sin(t*.57+.6)*(1+round*.58)+.3*Math.sin(t*1.67)
      ribbon.step(55,300,wind*3)
      if(performance.now()>=next){
        next=performance.now()+200
        bows.forEach(b=>b.p.face({wind,shots:b.shots,solo:bows.length===1,range,started}))
      }
      for(const b of bows)input(b,dt)
      if(freeze>0){freeze-=dt;return}
      cheer-=dt
      if(started)elapsed+=dt
      audio.intensity(.32+round*.2+Math.max(0,cheer)*.18)
      const duration=range?60:180
      if(elapsed>=duration){
        const winner=[...bows].sort((a,b)=>b.score-a.score)[0],tie=bows.some(b=>b!==winner&&b.score===winner.score)
        ctx.finish({title:range?medal(winner.score):tie?'Tie game':bows.length>1?winner.p.name+' wins':dragon?'Dragon down!':'Festival over',
          scores:Object.fromEntries(bows.map(b=>[b.p.seat,b.score])),winnerSeats:bows.filter(b=>b.score===winner.score).map(b=>b.p.seat),score:winner.score,stat:winner.score+' pts · '+winner.best+' in a row · '+winner.hits+'/'+winner.shots+' hits'})
        return
      }
      if(elapsed>=(round+1)*60){round++;launch()}
      for(const k of kites){
        move(k,t,dt,wind)
        if(k.fall>1.25){
          if(k.kind==='dragon'){launch();break}
          Object.assign(k,spawn(k.i))
        }
      }
      for(let i=arrows.length-1;i>=0;i--){
        const a=arrows[i];a.t+=dt/a.seconds
        if(a.t>=1){impact(a);arrows.splice(i,1)}
      }
      for(const v of bursts)v.t+=dt
      while(bursts[0]?.t>1)bursts.shift()
    },render(){
      const t=ctx.now()
      world.draw(round,t,cheer>0)
      c.clearRect(0,0,1600,900);c.save();c.lineCap='round'
      if(!reduced)c.translate(0,freeze*85)
      if(round===2)for(let i=0;i<31;i++){
        const x=(i*719+Math.sin(t*.7+i)*17)%1600,y=770-(t*17+i*391)%690
        dot('#ffad552a',x,y,19);dot('#ff7142',x,y,6,8);dot(cream,x,y+2,3,5)
      }
      for(const a of clouds)dot(a.color,a.x,a.y,a.r,a.r*.61)
      for(let i=0;i<42;i++){
        const x=i*39,y=899+Math.sin(i)*9
        path(i%2?'#94b735':'#16815c','M'+x+' '+y+'q6 -30 '+(wind*24+Math.sin(t*3+i)*7)+' -44',6)
        if(i%6===0)dot('#ffedd73c',397+wind*(i+5),440-i*3,i*.6+5)
      }
      path(ink,'M55 600V300',8);dot(gold,55,297,12)
      ribbon.nodes.forEach((a,i)=>{
        const b=ribbon.nodes[i-1]
        if(i)path(i%2?cream:'#ff4929','M'+a.x+' '+a.y+'L'+b.x+' '+b.y,26-i)
      })
      for(const k of kites){
        if(k.kind==='paint'&&k.fall)continue
        paintKite(c,k,t)
        c.save();c.translate(k.x,k.y);c.rotate((k.cut?-.25:k.fall*3)+.13*Math.sin(t*2+k.i))
        for(const p of k.pins){
          if(k.kind!=='target'&&(k.kind!=='dragon'||k.fall||k.flash))tear(c,p.x,p.y,k.fall)
          shaft(p.x,p.y,p.color,k.kind==='dragon'?.7:1)
        }
        c.restore()
        if(k.kind==='dragon'&&k.hp)chip('Dragon   '+k.hp,800,129,174,gold)
      }
      for(const a of arrows){
        const {x,y,dx,dy,t}=a
        const at=(u:number)=>arc(a.b.origin,x,y,dx,dy,u),tip=at(t),prev=at(t-.02)
        c.save()
        for(let i=0;i<15;i++){
          const u=t-i*.041
          if(u<=0)break
          const v=at(u),w=at(Math.max(0,u-.041))
          c.globalAlpha=(1-i/19)*.9
          const line='M'+v.x+' '+v.y+'L'+w.x+' '+w.y
          path(a.b.p.color,line,18-i);path(cream,line,8-i*.45)
        }
        c.globalAlpha=1;c.translate(tip.x,tip.y);c.rotate(Math.atan2(tip.y-prev.y,tip.x-prev.x)+Math.PI/2-.37)
        dot(gold,0,0,13);shaft(0,0,a.b.p.color,1.8-t*.8);c.restore()
      }
      for(const b of bows){
        const {p,x,y,power}=b,r=42-power*21
        const d=flight(power,wind,p.input.roll)
        bow(c,b.origin,p.color,power,(x-b.origin)/800,Math.min(1,2.84/bows.length))
        if(power){
          for(let i=1;i<=5;i++)dot(i===5?gold:cream,x+d.dx*i/5,y+d.dy*i/5,i===5?7:3)
        }
        for(const col of [ink,p.color]){
          c.lineWidth=col===ink?12:6;c.strokeStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.stroke()
        }
        dot(ink,x,y,5);dot(cream,x,y,3)
        if(bows.length>1)text(String(b.i+1),x,y-r-16,26,ink)
        chip((p.seat?p.name.slice(0,5)+'  ':'')+b.score+(!range&&b.streak>1?'  ×'+Math.min(5,b.streak):''),136+258*b.i,48,248,p.color)
      }
      chip((wind>0?'→ ':'← ')+Math.abs(wind).toFixed(1)+' m/s',1160,48,176,gold)
      chip((range?'Range':(round+1)+'/3')+'    '+Math.ceil(60-elapsed%60)+'s',1360,48,190)
      for(const v of bursts){
        c.globalAlpha=1-v.t
        if(!reduced)for(let j=0;j<24;j++)dot(j%2?gold:v.color,v.x+Math.cos(j*47)*v.t*170,v.y+Math.sin(j*47)*v.t*190+125*v.t*v.t,9*(1-v.t))
        const labelX=Math.max(115,Math.min(1485,v.x)),labelY=Math.max(107,v.y-132-v.t*155)
        c.font='39px "Lilita One",sans-serif';c.textAlign='center';c.textBaseline='middle';c.strokeStyle=ink;c.lineWidth=8
        c.strokeText(v.msg,labelX,labelY);text(v.msg,labelX,labelY,39,gold);c.globalAlpha=1
      }
      if(!started&&!bows.some(b=>b.power)){
        c.save();c.translate(0,-109)
        chip(players[0].seat?'Aim upright  ·  Pull down and release':ctx.meta.keys,800,787,640,gold)
        text(!range&&bows.length===1?(players[0].seat?'Or tap Range on your bow':'R for Range'):'Keep a firm grip and clear some space',800,850,28)
        const pull=(t%1.8)/1.8
        c.strokeStyle=cream;c.lineWidth=5;c.strokeRect(419,750,40,76)
        dot(gold,439,763+46*pull,10);c.restore()
      }else if(started&&elapsed<6)chip(range?'Hit the gold for 100':'Cut a tail for 125   ·   Burst the pink paint',800,685,645,gold)
      c.restore()
    },pause(){bows.forEach(b=>{b.held=b.power=0;b.hum(80,0)})},resume(){next=0},dispose(){world.dispose()}}
}
