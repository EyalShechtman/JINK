import {type Context} from '../../sdk'
import {match,punch,moves,rivals,hints} from './fight'
import {ring} from './ring'
import {gesture} from '../../sdk/catalog'

export function mount(ctx:Context){
  const {players,ui,audio,keyboard:k}=ctx,vs=players.length===2,m=match(vs,!!ctx.mode)
  audio.theme([43,50,55,58,53,50,48,46],105)
  const views=players.map((p,i)=>{
    p.layout({slug:'southpaw',bare:true,modes:['swing','tilt','wheel'],gesture:'Swipe to punch',
      controls:[{id:'cross',kind:'button',label:'Cross',region:'bottom-left',width:43,height:19},
        {id:'star',kind:'button',label:'Upper',color:'#ffcf52',region:'bottom-right',width:43,height:19},
        {id:'pauseGame',kind:'button',label:'Ⅱ',region:'top-right',width:18,height:12}]})
    const hud=ui.label('',50,50,vs?2.8:3.5)
    hud.style.cssText+=';width:100%;height:100%;pointer-events:none'
    hud.innerHTML='<div style="position:absolute;left:6%;right:6%;top:9%;display:flex;justify-content:space-between"></div>'
    const bars=[0,1].map(j=>{
      const el=document.createElement('div')
      el.style.cssText='width:40%;text-align:'+(j?'right':'left')
      el.innerHTML='<div></div><div style="background:#162536;padding:3px;transform:skewX(-12deg)"><div style="height:.51em;background:'+(j!==i?'#42cdff':'#ff5845')+'"></div><div style="margin-top:3px;height:.18em;background:#ffcd4a"></div></div>'
      hud.firstChild!.appendChild(el)
      return el
    })
    function names(){
      const {bag,level}=m.state,a=m.f[i]
      bars[0].firstElementChild!.textContent=p.name+'  '+'★'.repeat(a.stars)
      bars[1].firstElementChild!.textContent=bag?'Bag · '+a.lands:vs?players[1-i].name:rivals[level]
    }
    for(const player of players)player.addEventListener('change',names,{signal:ctx.signal})
    const cue=document.createElement('div')
    cue.style.cssText='position:absolute;top:73%;left:50%;transform:translateX(-50%) rotate(-3deg);font-size:1.45em;color:#ffdc57;background:#102939;padding:.18em .45em'
    const count=document.createElement('div')
    count.style.cssText='position:absolute;top:26%;left:50%;transform:translate(-50%,-50%) rotate(-5deg);color:#ffdb58;font-size:2.8em;-webkit-text-stroke:.045em #102939;paint-order:stroke fill'
    hud.append(cue,count)
    let last='',prev='',sent=0,hits=0,throws=0,bell=0
    return {draw:ring(ctx,i),input(){
      const keys=['Space','KeyH','KeyU','KeyB','KeyS','KeyC','KeyW']
      const key=p.seat?'':keys.find(key=>k.keys.has(key))||''
      let id=key!==prev?['jab','hook','upper','body','star','cross','bag'][keys.indexOf(key)]:''
      prev=key
      let move=-1
      for(const e of p.events){
        if(e.type==='swing'&&e.direction.some(Boolean))move=punch(e.direction)
        if(e.type==='control'&&e.down)id=e.id
      }
      if(id==='bag'&&!vs&&m.state.phase==='practice'){if(m.state.bag)m.box();else m.start(true)}
      const hand=id==='cross'||id==='star'?-1:1
      if(id==='cross')move=m.f[i].last===0?1:0
      else if(id==='star')move=m.f[i].stars===3?4:2
      else if(id==='body'||id==='hook'||id==='upper'||id==='jab')move=['jab','hook','upper','body'].indexOf(id)
      const {roll,wheel,pitch,wind}=p.input
      return {move,hand,wind,lean:p.seat?Math.abs(roll)>Math.abs(wheel)?roll:wheel:k.axis('ArrowLeft','ArrowRight')*.56,
        duck:p.seat?pitch<-.27&&Math.max(Math.abs(roll),Math.abs(wheel))<.2:k.keys.has('ArrowDown')}
    },update(){
      const {phase,bag,beat,scored,target,down,rise}=m.state,a=m.f[i],o=m.f[1-i]
      const msg=phase==='done'?'':phase==='break'?(m.state.winner===i?'Round won!':m.state.winner===-1?'Draw':'Round lost'):phase==='down'?(down===i?a.downs>1?'KO':(p.seat?'Tap Cross  ':'Tap Space  ')+rise+'/4':'Down!'):
        bag&&phase!=='practice'?scored?'Nice!':moves[target]+'  '+(Math.ceil(beat*10)/10):
        a.counter?'Counter!':o.wind>.04?(o.move===1?'Duck ↓':'Slip →'):a.show?a.notice:a.stars===3?'Star ready':''
      if(!delivered&&ctx.now()>sent&&p.seat){
        sent=ctx.now()+.14
        p.face({msg,stars:a.stars,practice:phase==='practice',bag,vs,gas:Math.round(a.gas)})
      }
      if(a.throws>throws){audio.tone(330,.11,.065,62,'triangle');p.haptic(12)}
      if(o.damage>hits){audio.hit(.82);p.haptic([26,30,18]);p.sound(88)}
      if(!vs&&a.show&&a.notice!==last)audio.hit(.53)
      throws=a.throws;hits=o.damage;last=a.show?a.notice:''
      const falling=phase==='down'
      const tick=Math.ceil(m.state.clock)
      if(falling&&tick!==bell)audio.tone(240,.17,.16,84)
      bell=falling?tick:0
      count.hidden=!falling
      if(falling){
        count.textContent=m.f[down].downs>1?'K.O.!':'DOWN   '+tick
        count.style.scale=ctx.reduced?'1':String(1+.16*(m.state.clock%1)**4)
      }
      cue.textContent=msg;cue.hidden=!msg||falling&&down!==i
      cue.style.top=falling?'80%':'73%'
      names()
      bars.forEach((el,j)=>{
        const f=j?o:a
        const bar=el.lastElementChild!.children
        ;(bar[0] as HTMLElement).style.width=f.hp+'%'
        ;(bar[1] as HTMLElement).style.width=f.gas+'%'
      })
      if(vs){
        const wide=innerWidth>=innerHeight
        hud.style.width=wide?'50%':'100%';hud.style.height=wide?'100%':'50%'
        hud.style.left=(wide?25+i*50:50)+'%';hud.style.top=(wide?50:25+i*50)+'%'
        hud.style.borderRight='2px solid #1c2235'
      }
    }}
  })
  const clock=ui.label('',50,6,3.5),tip=ui.label('',50,92,3),guide=gesture('southpaw','Short jab to start')
  guide.style.cssText='position:absolute;top:63%;left:50%;transform:translateX(-50%);font-size:3vmin;background:#112939;padding:.2em .6em;border-radius:.5em;white-space:nowrap'
  ui.root.append(guide)
  for(const el of [clock,tip])el.style.cssText+=';background:#102939;color:#ffdf76;padding:.3em .64em;border-radius:.32em'
  let delivered=false,lastPhase=''
  return {get state(){return m.state},get stats(){return m.f.map(x=>({...x}))},
    step(dt:number){
      m.step(dt,views.map(v=>v.input()))
      const {level,left,phase,bag,tip:coach,winner,wins}=m.state
      if(bag&&m.state.beat+dt>.75+left/120)audio.tone(530,.07,.13,240)
      if(lastPhase!==phase){
        audio.tone(825,.62,.14,806);audio.tone(1242,.43,.06)
        lastPhase=phase
      }
      audio.intensity(.32+level*.17+(left<10?.28:0))
      views.forEach(v=>v.update());delivered=true
      guide.style.display=phase==='practice'?'flex':'none'
      if(vs)guide.lastChild!.textContent='Both jab to start'
      clock.textContent=(bag?'Bag':'R'+(level+1))+'   '+Math.ceil(left)
      const elapsed=(bag?60:45)-left
      const struggling=players.some((_,i)=>m.f[i].hp+25<m.f[1-i].hp)
      tip.hidden=phase==='fight'&&elapsed>4&&!(struggling&&elapsed%12<3)
      tip.textContent=phase==='down'?(m.f[m.state.down].downs>1?'Out for the count':!vs&&m.state.down===1?'Back to your corner':'Four quick taps to stand'):phase==='break'?'Coach   /   '+coach:!players[0].seat?ctx.meta.keys:phase==='practice'?
        'Upright to guard   ·   Timing beats power'+(vs?'':bag?'   ·   Tap Fight to box':'   ·   Tap Bag for rhythm'):bag?'Match the call before the next beat':vs?'Tilt to slip   ·   Dip to duck':hints[level]+'   /   Tilt to slip, dip to duck'
      if(phase==='done'){
        const a=m.f[0],b=m.f[1]
        const win=vs?Math.sign(a.damage-b.damage):winner===0?1:-1
        ctx.finish({mode:Number(bag),scores:Object.fromEntries(players.map((p,i)=>[p.seat,bag?m.f[i].lands*8+m.f[i].best:m.f[i].damage+(vs?0:wins*50)])),winnerSeat:bag?players[0].seat:vs?win===0?undefined:players[win>0?0:1].seat:wins===3?players[0].seat:-1,title:bag?'Bag complete':vs?win===0?'Draw':players[win>0?0:1].name+' wins':wins===3?'Barge champion':rivals[level]+' holds the ring',
          stat:bag?a.lands+' beats · '+a.best+' streak':(vs?a.damage+' : '+b.damage:wins+' wins · '+a.perfect+' perfect slips')+' · '+Math.max(a.best,vs?b.best:0)+' combo',
          score:bag?a.lands*8+a.best:Math.max(a.damage,vs?b.damage:0)+(vs?0:wins*50)})
      }
    },
    render(){delivered=false;const {level,phase,bag,down}=m.state;views.forEach((v,i)=>v.draw(m.f[i],m.f[1-i],level,bag,phase==='down'?down:-1,phase==='break',m.state.freeze>0))},
    pause(){},resume(){},dispose(){}
  }
}
