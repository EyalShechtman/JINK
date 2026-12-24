import * as T from 'three'
import {art,type Context} from '../../sdk'
import {city} from './city'
import {paper} from './paper'
import {boxes,clamp,distance,journey,landing,modes,plane,rings,target,wrap} from './physics'

export function mount(ctx:Context){
  const {screen,players,keyboard:kb,audio,ui}=ctx,n=players.length
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.14,249)
  const light=new T.DirectionalLight(0xffdd9c,2.35)
  light.position.set(8,11,-4);scene.add(light,new T.HemisphereLight(0xfff6e8,0xffada7,1.88))
  const world=city(scene,ctx.random),planes=players.map((_,i)=>plane(i))
  const bits=art.pool(scene,ctx.random,180)
  ui.root.style.setProperty('--shade','.13')
  let mode=ctx.mode??(n===2?1:0),time=0,started=false,modeKey=false,flapKey=false,send=-1
  const wind=audio.loop(),rush=audio.loop()
  audio.theme([55,62,69,74,59,66,71,78],88)
  const hint=ui.label('',50,91,n>1?3:3.35)
  const title=ui.label('',50,10,4.65)
  for(const el of [hint,title])el.style.cssText+=';background:#193451;color:#fff2cf;border-radius:.35em;padding:.21em .59em'
  const diagram=document.createElement('div')
  diagram.style.cssText='position:absolute;left:50%;top:21%;width:3.8vmin;height:7vmin;background:#ff7c44;border:.55vmin solid #193451;border-radius:.87vmin;translate:-50% -50%;box-shadow:inset 0 0 0 .37vmin #ffedc7'
  ui.root.append(diagram)
  const lanes=players.map((p,i)=>{
    p.layout({slug:'updraft',modes:['tilt','flick'],playerColor:p.color,bare:true,
      controls:[{id:'lift',kind:'button',label:'Flap'},{id:'dive',kind:'button',label:'Tuck'},{id:'pauseGame',kind:'button',label:'Pause'}]})
    const glider=paper(scene,p.color)
    const tag=ui.label('',0,0,n>1?2.85:3.5),arrow=ui.label('',0,0,n>1?2.8:3.15),speed=ui.label('',0,0,n>1?2.65:3.2)
    for(const el of [tag,arrow,speed])el.style.cssText+=';background:#173955;color:#fff4dc;border-radius:.28em;padding:.23em .56em'
    const stamp=ui.label('DELIVERED',82,17,3.7)
    stamp.style.cssText+=';border:.15em double currentColor;color:#b53321;background:#fff1c5;letter-spacing:.08em;padding:.14em .45em;transform:translate(-50%,-50%) rotate(-11deg);text-shadow:none'
    stamp.hidden=true
    arrow.style.cssText+=';background:transparent;color:#fff9d5;text-shadow:0 .08em .06em #172a49,0 0 .2em #172a49;padding:0'
    const pointer=document.createElement('span')
    pointer.textContent='➤'
    pointer.style.cssText='display:inline-block;color:#ffdb54;font-size:1.38em;margin-right:.22em'
    arrow.append(pointer,document.createTextNode(''))
    tag.style.borderLeft='.27em solid '+p.color
    tag.style.transform=speed.style.transform='none'
    const divider=document.createElement('div')
    divider.style.cssText='position:absolute;box-sizing:border-box;border:2px solid #173955;pointer-events:none'
    if(n>1)ui.root.append(divider)
    return {glider,tag,stamp,pointer,arrow,speed,divider,tuck:false,notice:'',until:0,quiet:0}
  })
  function step(dt:number){
    const t=ctx.now()
    const key=kb.keys.has('KeyM'),press=kb.keys.has('Space')||kb.mouse.down
    if(!started&&n===1&&(key&&!modeKey||players[0].events.some(e=>e.type==='control'&&e.id==='mode'&&!e.down))){
      mode=(mode+1)%3;audio.tone(510,.14,.11,760)
    }
    modeKey=key
    const controls=players.map((p,i)=>{
      const flap=press&&!flapKey||p.events.some(e=>e.type==='flick'&&e.direction[2]>.12||
        e.type==='control'&&e.down&&['lift','flap'].includes(e.id))
      const bank=p.seat?p.input.roll:kb.axis('ArrowLeft','ArrowRight')*.68
      const nose=p.seat?p.input.pitch:kb.axis('ArrowDown','ArrowUp')*.49
      const tuck=!!(p.buttons.dive?.down||p.buttons.mode?.down||kb.keys.has('ShiftLeft')||kb.keys.has('ShiftRight'))
      lanes[i].tuck=tuck
      return {bank,nose,flap,tuck}
    })
    flapKey=press
    if(!started&&controls.some(u=>u.flap)){started=true;audio.tone(430,.5,.14,860)}
    if(started)time+=dt
    bits.step(dt,2)
    for(const [i,f] of planes.entries()){
      const l=lanes[i],u=controls[i],p=players[i]
      l.quiet-=dt
      if(mode===1&&rings[f.ring].z>f.z+4&&(kb.keys.has('KeyR')||p.events.some(e=>e.type==='control'&&e.id==='retry'&&e.down))){
        const goal=rings[f.ring]
        f.x=goal.x;f.y=goal.y+1.55;f.z=goal.z+34;f.heading=0;f.v=16
        f.whoosh=1
      }
      if(!started){f.bank=u.bank;f.nose=u.nose;continue}
      if(f.done)continue
      const {mail,ring,gold,flap,impact,lift}=f
      journey(f,u,dt,mode,time)
      if(t-send<.14){
        if(f.flap>flap){
          p.haptic(16);audio.tone(180,.23,.088,540,'triangle')
          if(!ctx.reduced)bits.burst(new T.Vector3(f.x,f.y,f.z),13,art.cream,3)
        }
        const win=f.mail>mail||f.ring>ring||f.gold>gold||f.landed
        if(win){
          l.notice=f.landed?'Landed!':f.gold>gold?'Golden letter':f.mail>mail?'Delivered!':'Through!'
          l.until=t+1.25
          if(f.mail>mail){
            audio.hit(.48)
            if(!ctx.reduced)l.stamp.animate([{scale:1.7,opacity:0},{scale:.9,opacity:1,offset:.75},{scale:1}],260)
          }
          p.haptic([15,25,36]);p.sound(880,.16)
          audio.tone(523,.28,.17,1046);audio.tone(784,.31,.09,1568)
          if(!ctx.reduced)bits.burst(new T.Vector3(f.x,f.y,f.z),50,art.gold,9)
        }
        if(f.impact&&!impact&&l.quiet<=0){l.quiet=.55;audio.hit(.31);p.haptic(16)}
        if(!lift&&f.lift>0)audio.tone(350,.52,.08,940)
      }
    }
    const fastest=Math.max(...planes.map(f=>f.v)),peak=Math.max(...planes.map(f=>f.whoosh))
    wind(96+fastest*6,.00072*fastest);rush(420+fastest*9,.007*(peak-1))
    audio.intensity(.22+.13*peak)
    if(started&&(planes.some(f=>f.done)||mode!==2&&time>=180)){
      const winner=planes.slice().sort((a,b)=>Number(!!b.done)-Number(!!a.done)||b.ring-a.ring||b.points-a.points)[0]
      const winnerSeats=players.filter((_,i)=>{
        const f=planes[i]
        return !!f.done===!!winner.done&&f.ring===winner.ring&&f.points===winner.points
      }).map(p=>p.seat)
      ctx.finish({mode,winnerSeats,title:winnerSeats.length>1?'Tie game':n>1?players[planes.indexOf(winner)].name+' wins':winner.landed?'Touchdown':winner.done?'Clear skies':'Time up',
        scores:Object.fromEntries(players.map((p,i)=>{
          const {ring,mail,points}=planes[i],pts=Math.round(points)
          const progress=mode===1?ring+(ring===1?' ring':' rings'):mode===0?mail+' delivered':''
          return [p.seat,(progress?progress+' · ':'')+pts+(pts===1?' pt':' pts')]
        })),
        stat:(mode===1?winner.ring+(winner.ring===1?' ring':' rings'):mode===0?winner.mail+' delivered':Math.round(time)+' s aloft')+
          ' · '+winner.gold+' gold · ×'+winner.peak.toFixed(1)+' whoosh',score:Math.round(winner.points)})
    }
  }
  function render(){
    const t=ctx.now()
    world.animate(t,ctx.reduced)
    diagram.hidden=started;diagram.style.rotate=(ctx.reduced?0:Math.sin(t*2.7)*32)+'deg'
    hint.hidden=time>2.4||n>1&&started
    hint.textContent=!players[0].seat?ctx.meta.keys:!started?'Bank to practise   ·   Flick up to launch':
      mode===1?'Fly through the hoops in order':mode===0?'Skim the mailboxes in any order':'Land on the river pad to finish'
    title.textContent=started?Math.floor(Math.ceil(180-time)/60)+':'+String(Math.ceil(180-time)%60).padStart(2,'0'):modes[mode]
    title.hidden=started&&(mode===2||n>1)
    planes.forEach((f,i)=>{
      lanes[i].glider.update(f,t,lanes[i].tuck,ctx.reduced)
      if(t-send>=.12)players[i].face({alt:f.y,speed:started?f.v:0,cool:f.flap,waiting:!started,mode:modes[mode],solo:n===1,missed:mode===1&&rings[f.ring]?.z>f.z+4})
    })
    if(t-send>=.12)send=t
    lanes.forEach(({tag,stamp,pointer,speed,arrow,divider,notice,until},i)=>{
      const f=planes[i],aspect=screen.view(i,n),vertical=n===2&&innerHeight>innerWidth
      const left=vertical?0:i*50,top=vertical?i*50:0,width=n===1||vertical?100:50,h=vertical?50:100
      Object.assign(divider.style,{left:left+'%',top:top+'%',width:width+'%',height:h+'%'})
      tag.style.left=speed.style.left=left+1.6+'%';tag.style.top=top+2+'%';speed.style.top=top+h-8+'%'
      const goal=target(f,mode)??landing,delta=wrap(Math.atan2(goal.x-f.x,f.z-goal.z)-f.heading)
      const meters=distance(f,goal)
      stamp.hidden=notice!=='Delivered!'||t>=until
      arrow.hidden=!started||meters<13||!stamp.hidden
      tag.hidden=!started&&n===1
      tag.textContent=(n>1?players[i].name.slice(0,10)+'  '+(started?title.textContent+'   ':''):'')+(mode===1?f.ring+' / '+rings.length:mode===0?f.mail+' / '+boxes.length+' letters':Math.round(f.points)+' pts')
      speed.hidden=time<2.5
      speed.textContent=Math.round(f.y)+' m   ·   '+Math.round(f.v*3.6)+' km/h   '+(f.stall?'Nose down':f.lift>0?'Lift!':'×'+f.whoosh.toFixed(1))
      const dx=Math.sin(f.heading),dz=-Math.cos(f.heading)
      const approach=mode===0?Math.max(0,1-Math.min(...boxes.map(b=>distance(f,b)))/30):0
      const pitch=clamp(f.vertical*.22,3)
      cam.position.set(f.x-dx*10,Math.max(2,f.y+3.6+approach*5-pitch*.46),f.z-dz*10)
      cam.lookAt(f.x+dx*10,f.y+.5+pitch-approach*2,f.z+dz*10)
      if(!ctx.reduced)cam.rotateZ(f.impact*.036*Math.sin(t*55))
      lanes.forEach((other,j)=>{
        const o=planes[j]
        other.glider.root.visible=i===j||distance(f,o)>3&&distance(cam.position,o)>6
      })
      cam.fov=aspect<1?70:55+(ctx.reduced?0:f.v*.16)
      cam.aspect=aspect;cam.updateProjectionMatrix();cam.updateMatrixWorld()
      const marker=new T.Vector3(goal.x,goal.y+(goal===landing?0:mode===1?9:meters>31?13:7),goal.z).project(cam)
      const behind=marker.z>1||marker.z< -1
      const u=behind?Math.sign(delta):marker.x,v=behind?0:marker.y
      arrow.style.left=left+width*(.5+.5*clamp(u,.76))+'%'
      arrow.style.top=top+h*(.5-.5*clamp(v+.12,.68))+'%'
      pointer.style.transform='rotate('+(behind||Math.abs(u)>.76?(u>0?0:180):v>.98?-90:90)+'deg)'
      arrow.lastChild!.textContent=Math.round(meters)+' m'
      if(mode===1&&goal.z>f.z+4&&!players[i].seat)arrow.lastChild!.textContent+='  ·  R to retry'
      if(t<until&&notice==='Golden letter'){stamp.textContent='GOLD +1000';stamp.hidden=false}
      else stamp.textContent='DELIVERED'
      world.show(f,mode,aspect,cam)
      screen.draw(scene,cam,i,n)
    })
  }
  return {planes,get goal(){return target(planes[0],mode)},step,render,pause(){},resume(){},dispose(){}}
}
