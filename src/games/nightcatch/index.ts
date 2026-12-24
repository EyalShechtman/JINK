import type {Context} from '../../sdk'
import {grip} from './input'
import {sticker,landing,shoalShadow} from './catch'
import {harbor,pier} from './harbor'
import {painter,ink,gold,mint,red,ivory} from './paint'
import {bait,modes,phases,fisher,cross,line,step,names,tide,signature} from './rules'

const quirks=[
 'Smells like breakfast','Opens up in the rain','Still looking for its left foot','Wheezes in B flat',
 'Leaves a trail of crumbs','Small enough for the bus','Always two stops late','Reads under the covers',
 'Ties its own knots','Full of unsent letters','Writes in blue ink','Comes back for seconds',
 'Refuses to bow','Runs the ferry queue','Sticks to the net','Chases the lighthouse',
 'Sleeps on the bottom','Never gets wet','Has perfect pitch','Knows the way home',
 'Wants its boot back','Makes a wish on you','Meter still running','Declares tomorrow a holiday'
]
export function mount(ctx:Context){
 let sensorDeadline=2.3
 const {players,audio,keyboard}=ctx,n=players.length,world=harbor(ctx),c=world.c
 const day=Math.floor(Date.now()/86400000),key='nightcatch-stickers'
 const log:number[]=JSON.parse(localStorage.getItem(key)||'[]')
 let mode=ctx.mode??(n>1?1:0),elapsed=0,started=false,book=false,phase=0,rain=false,ending=0
 const lanes=players.map((p,i)=>{
  const f=fisher(n===1?800:353+i*894/(n-1)),rope=line(f.home),read=grip(ctx,p),sing=audio.loop()
  p.layout({slug:'nightcatch',bare:true,modes:['tilt','swing','jolt'],gesture:'Hold reel, flick and release',status:'Tap to strike, circle to reel',
   controls:[]})
  return {p,f,rope,read,sing,send:0,sent:"",keys:new Set<string>(),pressed:new Set<string>(),ticks:0,drag:0}
 })
 audio.theme([45,52,59,64,68,71,76,64],74)
 const probe=()=>lanes.map(({f})=>({...f}))
 return {probe,
 step(dt:number){
  const t=ctx.now()
  if(started)elapsed+=dt
  phase=mode===2?day%3:Math.floor(elapsed/42)%3;rain=mode===2?!!(day%2):elapsed%47>31
  for(const [i,l] of lanes.entries()){
   const {p,f,rope,read,sing}=l,u=read(),before=f.state
   if(t>sensorDeadline&&p.seat&&!p.seq&&p.last?.modes.length){
    p.layout({...p.last,modes:[]});l.sent=''
   }
   function press(id:string,key:string){
    const down=keyboard.keys.has(key),edge=down&&!l.keys.has(key)
    if(down)l.keys.add(key);else l.keys.delete(key)
    let tap=false
    for(const e of p.events)if(e.type==='control'&&e.id===id){
     if(!e.down)l.pressed.delete(id)
     else {tap ||= !l.pressed.has(id);l.pressed.add(id)}
    }
    if(!p.buttons[id]?.down)l.pressed.delete(id)
    return edge||tap
   }
   if(before==='ready'){
    if(press('change','KeyB'))f.lure=(f.lure+1)%3
    if(!i&&press('contest','KeyM')){
     if(!started)mode=n===1?(mode+1)%3:1
     else if(mode===0&&f.count)ending=1
    }
    if(!i&&press('journal','KeyL')&&n===1)book=!book
    if(!i&&press('finish','KeyF')&&mode===0&&f.count)ending=1
    if(u.cast&&!book)started=true
   }
   if(!book)step(f,u,dt,mode===2?tide(day,f.casts):ctx.random,phase,rain)
   rope.update(f,t)
   if(before!==f.state){
    if(f.state==='flight'){audio.tone(190,.42,.12,1100);p.haptic(22)}
    if(f.state==='wait'){audio.tone(530,.28,.13,78);audio.hit(.3)}
    if(f.state==='bite'){p.haptic(signature(f.id));audio.tone(900,.13,.06,580)}
    if(f.state==='fight'){audio.hit();p.haptic(55)}
    if(f.state==='lost')audio.tone(390,.51,.13,80)
    if(f.state==='landed'){
     log[f.id]=Math.max(log[f.id]||0,f.size);localStorage.setItem(key,JSON.stringify(log))
     for(const hz of [440,554,660])audio.tone(hz,.95,.11,hz*2)
     p.haptic([50,60,100])
    }
   }
   if(f.state==='landed'&&f.age>=.61&&f.age-dt<.61){audio.hit(.62);audio.tone(882,.35,.1,1764)}
   if(f.state==='fight'){
    l.ticks+=u.turns
    l.drag+=dt*(3+15*f.stress+7*Math.abs(f.run))
    if(l.drag>1){l.drag--;audio.tone(158+f.stress*460,.054,.027+.042*f.stress,85,'sawtooth')}
    if(l.ticks>.12){audio.tone(340+700*f.stress,.065,.07,180,'triangle');l.ticks=0}
    for(const other of lanes.slice(i+1))cross(f,other.f)
   }
   sing(192+f.stress*840+Math.sin(t*51)*8,f.state==='fight'?.007+f.stress**2*.071:0)
   const tag=[f.state,f.lure,mode,book,started].join()
   if(tag!==l.sent||t>=l.send&&f.state==="fight"){
    l.sent=tag
    l.send=t+.13
    p.face({touch:!p.last?.modes.length,state:f.state,id:f.id,bite:f.state==='bite'&&before!=='bite',stress:f.stress,left:f.left,run:f.run,lure:f.lure,mode,book,started,solo:n===1,finish:!!f.count&&mode===0})
   }
  }
  audio.intensity(lanes.some(l=>l.f.state==='fight')?.92:lanes.some(l=>l.f.state==='wait')?.01:.32)
  const win=lanes.reduce((a,b)=>a.f.score>=b.f.score?a:b)
  if(ending||mode===1&&elapsed>=180||mode===2&&win.f.casts>=5&&win.f.state==='ready'||mode===0&&win.f.count>=6&&win.f.state==='ready'){
   const {p,f}=win
   const winnerSeats=lanes.filter(l=>l.f.score===f.score).map(l=>l.p.seat)
   ctx.finish({mode,winnerSeats,unit:'cm',scores:Object.fromEntries(lanes.map(l=>[l.p.seat,l.f.score+' cm'])),
    title:winnerSeats.length>1?'Tie game':n>1?p.name+' wins':f.count+' on deck',score:f.score,stat:f.best?names[f.record]+' · '+f.best+' cm · '+f.score+' cm total':'No bites landed'})
  }
 },
 render(){
  const t=ctx.now(),motion=ctx.reduced?0:t
  world.draw(motion,phase)
  const {dot,box,text,phone}=painter(c)
  for(let i=0;i<11;i++){
   const a=motion*(.13+i*.006)+i*2.47
   const turn=Math.tanh(6*Math.cos(a))
   c.globalAlpha=.27+i%3*.071
   shoalShadow(c,[0,1,6,8,13,3,7,11,16,18,23][i],800+Math.sin(a)*(710-i%3*71),
    460+i%6*46+Math.sin(motion*.9+i)*18,.39+i%3*.14,motion,turn)
  }
  c.globalAlpha=1
  if(rain)for(let i=0;i<220;i++)box((i*453+motion*140)%1600,(i*987+motion*640)%900,2,17,'#cdfafa66')
  pier(c,motion,lanes.some(l=>l.f.state==='landed'))
  const time=Math.ceil(180-elapsed)
  box(32,28,402,68,ink,34);dot(70,62,20,gold);dot(79,54,17,ink)
  text(phases[phase]+'  /  '+(rain?'Rain':'Clear'),250,63,32,ivory,302)
  const leader=lanes[0].f
  const title=modes[mode]+(mode===1?'   '+Math.floor(time/60)+':'+String(time%60).padStart(2,'0'):mode===2?'   '+leader.casts+' / 5':'   '+leader.count+' / 6')
  box(590,28,420,68,ink,34);text(title,800,63,36,gold)
  for(const [i,{p,f,rope}] of lanes.entries()){
   const x=f.home,y=794,color=p.color,fish=f.state==='fight',bite=f.state==='bite',ready=f.state==='ready'
   const b=rope.nodes.at(-1)!,touch=!!p.seat&&!p.last?.modes.length
   const sx=n===1?800:200+i*1200/(n-1)
   if(f.splash&&!ctx.reduced)for(let j=0;j<19;j++){
    const a=j*2.4,s=1-f.splash/.8
    dot(b.x+Math.cos(a)*s*113,b.y-Math.sin(s*3.14)*(30+j*4),4,mint)
   }
   const tension=fish?f.stress:0
   c.lineWidth=3+tension*4;c.strokeStyle=tension>.72?red:tension>.44?gold:ivory;c.beginPath()
   for(const a of rope.nodes)c.lineTo(a.x,a.y)
   c.stroke()
   if(f.left&&f.state!=='flight'){
    for(let j=1;j<=2;j++){
     c.strokeStyle='#fff6ce97';c.lineWidth=2;c.beginPath();c.ellipse(b.x,b.y,23*j+Math.sin(t*5)*8,6*j,0,0,6.29);c.stroke()
    }
    if(fish){c.globalAlpha=.54;shoalShadow(c,f.id,b.x,b.y+16,.68,motion,f.run>0?1:-1);c.globalAlpha=1}
   }
   dot(b.x,b.y-9,16,ink,22);dot(b.x,b.y-9,13,ivory,19);dot(b.x,b.y-19,13,color,12);dot(b.x,b.y-33,5,gold)
   for(const [w,col] of [[21,ink],[13,color],[4,ivory]] as const){
    c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-14+f.roll*98,y-134,x-85+f.roll*215-f.run*48,y-265-(fish?78+tension*88:0)-f.pitch*152,f.tipX,f.tipY);c.stroke()
   }
   dot(x,y-49,36,ink);dot(x,y-49,27,gold);dot(x,y-49,19,ink);dot(x+14,y-53,8,color)
   if(f.state==='landed')landing(c,f,sx,n===1,ctx.reduced,quirks[f.id])
   if(bite||fish){
    const help=bite?touch?'Tap!':p.seat?'Lift!':'Space!':f.stress>.72?'Ease off!':f.snag?f.note:touch?'Reel in circles':'Circle + lean '+(f.run>0?'left':'right')
    box(sx-172,265,344,80,ink,25);text(help,sx,299,38,bite?gold:f.stress>.72?red:mint,320)
    if(fish){box(sx-149,326,298,9,'#566079',4);box(sx-149,326,298*f.stress,9,f.stress>.72?red:gold,4)}
   }
   const width=n===1?760:365
   box(sx-width/2,790,width,92,ink,24)
   const msg=ready?(touch?'Drag reel · Release':p.seat?'Hold reel · Flick · Release':'Space to cast'):bite?'Lift or tap':fish?f.left<.23?'Almost there!':f.left<.6?'Keep reeling':'Reel it in!':f.state==='wait'?'Feel for a bite':f.state==='flight'?Math.ceil(f.power*40)+' m':f.state==='lost'?f.note:'Landed!'
   const result=f.score?f.score+' cm caught':'Baited with '+bait[f.lure].toLowerCase()
   text((n>1?p.name+'  ·  ':'')+result,sx,813,26,color,width-26)
   text(msg,sx,853,34,ivory,width-23)
  }
  if(!players[0].seat&&started&&!book&&leader.state!=='landed'){
   box(390,112,820,49,ink,21);text('Space to strike · Hold to reel · Arrows to lean · F to finish',800,137,26)
  }
  if(!started){
   const touch=!!players[0].seat&&!players[0].last?.modes.length
   box(466,333,668,129,ink,32);phone(543,396,motion,1.25)
   text(touch?'Drag on the reel':players[0].seat?'Hold tight. Short flick.':'Try it · Space to cast',849,376,44,ivory,540)
   text(touch?'Drag farther to cast longer':players[0].seat?'Clear space · Release as you flick':'B bait   M mode   L log   F finish',849,426,29,mint)
  }
  if(book){
   box(124,102,1352,660,ivory,35);text('Pier log   /   '+log.filter(Boolean).length+' of 24',800,147,46,ink)
   names.forEach((name,i)=>{
    const x=249+i%6*220,y=246+Math.floor(i/6)*140
    // Common 120 × 82 art box. Reserve the right margin for the record.
    const top=y-47
    c.save();c.beginPath();c.rect(x-60,top,120,82);c.clip()
    sticker(c,i,x,top+43,.37,!log[i])
    c.restore()
    text(name,x,y+51,23,ink)
    text(i===23?'Squid near the beacon':bait[i%3]+' / '+(i%2?'Rain':'Clear'),x,y+73,19,'#75434c')
    if(log[i])text(log[i]+' cm',x+74,y-29,20,red)
   })
  }
 },pause(){},resume(){sensorDeadline=ctx.now()+2.3;for(const l of lanes)l.sent=""},dispose(){world.dispose()}}
}
