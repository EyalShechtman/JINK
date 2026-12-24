import './arcade.css'
import {site,list} from './hub/site'
import {Season,winner,scoreText} from './hub/night'
import {savePlay} from './hub/stats'
import {meta} from './sdk/catalog'
import {connect} from './sdk/link'
import {Player} from './sdk/player'
import {unlock} from './sdk/audio'
import type {Module,run,Meta,Result} from './sdk'
const modules=import.meta.glob<Module>('./games/*/index.ts')
const main=document.querySelector('main')!
const seats=new Map<number,Player>()
let game:Meta|undefined,session:ReturnType<typeof run>|undefined,paused=false,ended=false,loading=0
let url='',code='',qr='',playing:Player[]=[],target:HTMLElement|null=null
let teardown=()=>{},night:Season|undefined,voting=false,focusTime=0,unsaved=false
let podium:ReturnType<typeof import('./hub/podium').podium>|undefined
let evening=false,rounds=0,drawing='',noQr=false,page:ReturnType<typeof site>|undefined
const available=(slug:string)=>!!modules['./games/'+slug+'/index.ts']
const online=()=>[...seats.values()].filter(p=>p.connected)
const slug=()=>location.pathname.split('/')[1]
const link=connect({role:'host'},(roster,t)=>{
  if(code!==t.code){
    code=t.code
    url=location.origin+'/pad/#'+code+'.'+t.secret
    qr='';noQr=false
  }
  let expired=false
  for(const p of seats.values())if(!roster.some(s=>s.seat===p.seat)){
    p.connected=false
    if(night&&!night.over&&night.expire(p.seat)){
      p.last=undefined
      if(playing.includes(p))expired=true
    }
  }
  for(const s of roster)if(s.seat){
    let p=seats.get(s.seat)
    if(!p){p=new Player(s,e=>link.send(s.seat,e));seats.set(s.seat,p)}
    else p.updateSeat(s)
    if(!s.connected)continue
    if(night&&!night.over)night.reconnect(p)
    if(voting&&night?.roster.includes(p))ballotLayout(p)
    else if(night&&session&&!playing.includes(p))layout(p)
    else if(p.last)p.layout(p.last)
    else layout(p)
  }
  if(night&&!night.roster.length){go('/');return}
  if(expired&&night){
    // A running game has a fixed roster. Re-vote the unfinished round without scoring it.
    if(!voting&&!ended){nextRound();return}
  }
  if(evening&&!night)online().forEach(layout)
  update()
},(from,e)=>{
  const p=seats.get(from)
  if(!p)return
  p.accept(e)
  if(voting&&night&&e.type==='control'&&e.down&&e.id.startsWith('vote')){
    showVotes(night.vote(p,Number(e.id.slice(4))))
    return
  }
  if(!session&&!game&&!voting&&!evening&&e.type==='motion'&&p===online()[0]){
    const el=document.getElementById('cursor')
    if(!el)return
    const x=(p.input.x+1)*innerWidth/2,y=(p.input.y+1)*innerHeight/2
    el.hidden=false;el.style.left=x+'px';el.style.top=y+'px'
    const next=document.elementFromPoint(x,y)?.closest<HTMLElement>('a,button,summary')??null
    if(target!==next){
      target?.classList.remove('aim');target?.dispatchEvent(new Event('unaction'))
      const focus=next?.dataset.slug
      if(focus!==target?.dataset.slug)p.face({preview:focus||''})
      target=next
      target?.classList.add('aim');target?.dispatchEvent(new Event('aim'))
      if(target&&performance.now()-focusTime>100){p.haptic(9);p.sound(650,.055);focusTime=performance.now()}
    }
    if(y<24||y>innerHeight-24)scrollBy(0,y<24?-13:13)
  }
  if(e.type==='control'&&e.down){
    if(e.id==='select'&&!session&&!game)target?.click()
    if(e.id==='start'&&game&&!session)void start(false)
    if(evening&&!night&&e.id.startsWith('rounds'))setRounds(Number(e.id.slice(6)))
    if(evening&&!night&&e.id==='startNight')beginNight()
    if(e.id==='next'&&ended&&!night)go('/#games')
    if(e.id==='saveCard'&&ended&&night?.over)document.querySelector<HTMLButtonElement>('#overlay button')?.click()
    if(e.id==='again'&&ended){if(night)nextRound();else void start(!playing[0]?.seat)}
    if(e.id==='pauseGame'&&session&&!ended)pause(!paused)
    if(e.id==='home'&&(!night||night.over)&&(paused||ended||!session))go('/')
  }
},()=>{seats.forEach(p=>p.connected=false);update()})
function layout(p:Player){
  if(!p.connected&&!playing.includes(p))return
  if(session&&!ended&&playing.includes(p)&&!paused)return
  if(voting)return
  if(evening&&!night){
    const more=online().length<2
    p.layout({slug:'arcade',modes:[],gesture:'Vote, play, crown a winner',status:!rounds?'How many rounds?':more?'One more phone to start':rounds+' rounds',
      controls:[...(!rounds?[3,5,7].map(n=>({kind:'button' as const,id:'rounds'+n,label:n+' rounds'})):more?[]:[{kind:'button' as const,id:'startNight',label:'Play'}]),
        {kind:'button',id:'home',label:'Arcade'}]})
    return
  }
  const hub=!game
  const controls=[{kind:'button' as const,id:hub?'select':ended?'again':paused?'pauseGame':'start',
    label:hub?'Choose':ended?(night?night.over?'Finish':'Next round':'Rematch'):paused?'Resume':'Play'}]
  if(ended&&!night)controls.push({kind:'button',id:'next',label:'Next game'})
  if(ended&&night?.over&&night.champions.length)controls.unshift({kind:'button',id:'saveCard',label:'Save card on TV'})
  if(!hub)controls.push(night&&!night.over?{kind:'button',id:'leaveNight',label:'Leave'}:{kind:'button',id:'home',label:'Arcade'})
  p.layout({slug:game?.slug||'arcade',modes:hub?['pointer','tilt']:[],controls:session&&!ended&&!playing.includes(p)?[]:controls,
    status:hub?'Point at a game, then tap Choose':ended?'Round over':paused?'Paused':session?'Watching this round':game?.name})
}
// Home shows no code, so the QR library waits for the first page that does.
async function drawCode(wait=1000){
  const link=drawing=url
  try{
    const {toDataURL}=await import('qrcode')
    const data=await toDataURL(link,{margin:2,width:360,color:{dark:'#191737',light:'#fff3d6'}})
    if(link!==url)return
    qr=data;noQr=false
  }catch{
    if(link!==url)return
    noQr=true
    setTimeout(()=>{if(link===url)void drawCode(Math.min(wait*2,30000))},wait)
  }
  update()
}
function update(){
  if(url&&drawing!==url&&(game||evening))void drawCode()
  page?.update({players:online(),code,qr,noQr,rounds})
  if(voting)showVotes()
  if(session&&!ended&&playing.some(p=>!p.connected))pause(true)
  else if(paused)pause(true)
}
// Each started game saves one line, at the result or on the way out.
function record(score?:number){
  if(!unsaved||!session||!game)return
  unsaved=false
  savePlay({game:game.slug,mode:night?'night':'arcade',players:playing.length,input:playing[0].seat?'phone':'keyboard',
    seconds:Math.round(session.ctx.now()),finished:score!==undefined,score:score===undefined?null:Math.round(score)})
}
function clear(){
  record()
  teardown();teardown=()=>{}
  podium?.stop();podium=undefined
  session?.dispose();session=undefined
  main.className=''
}
function route(){
  loading++
  clear()
  voting=false;night=undefined
  playing=[];paused=ended=false;target=null
  const entry=list.find(g=>g.slug===slug())
  game=entry
  evening=!entry&&location.hash==='#night'
  document.body.style.setProperty('--base',game?.colors[1]||'#263365')
  main.style.setProperty('--accent',game?.colors[0]||'#ff5637')
  document.title=(game?.name||(evening?'Game Night':'Motion Arcade'))+' · Jink'
  rounds=0
  page=site(main,entry,evening,!!game&&available(game.slug),()=>online()[0],{play:keys=>{if(evening)beginNight();else void start(keys)},rounds:setRounds})
  teardown=page.stop
  if(!jump(location.hash))scrollTo(0,0)
  for(const p of seats.values()){p.reset();if(p.connected)layout(p);else p.last=undefined}
  update()
}
function jump(hash:string){
  const anchor=document.getElementById(hash.slice(1))
  if(anchor instanceof HTMLDetailsElement)anchor.open=true
  anchor?.scrollIntoView()
  return !!anchor
}
function go(path:string){
  if(path.startsWith('/court/')||path.startsWith('/pad/')){location.assign(path);return}
  const [base,hash]=path.split('#')
  history.pushState(null,'',base+location.search+(hash?'#'+hash:''))
  route()
}
main.onclick=e=>{
  const a=(e.target as HTMLElement).closest('a')
  if(a&&!e.ctrlKey&&!e.metaKey&&a.origin===location.origin&&!a.download){
    if(a.pathname==='/court/'||a.pathname==='/pad/'||a.pathname==='/licences.txt')return
    e.preventDefault()
    if(a.hash&&a.hash!=='#night'&&a.pathname===location.pathname&&!evening&&!session&&!voting){
      history.replaceState(null,'',location.pathname+location.search+a.hash)
      jump(a.hash)
    }else go(a.pathname+a.hash)
  }
}
addEventListener('popstate',route)
addEventListener('pagehide',()=>record())
addEventListener('keydown',e=>{if(e.code==='Escape'&&session&&!ended)pause(!paused)})
addEventListener('pointerdown',unlock)
addEventListener('keydown',unlock)
let saved:Player['last'][]=[]
function pause(value:boolean){
  const missing=playing.find(p=>!p.connected)
  if(!session||ended||(!value&&missing))return
  if(value&&!paused)saved=playing.map(p=>p.last)
  if(!value&&paused)playing.forEach((p,i)=>{p.reset();if(saved[i])p.layout(saved[i]!)})
  session.pause(paused=value)
  document.querySelector('#overlay')?.remove()
  if(value){
    seats.forEach(layout)
    const overlay=document.createElement('div')
    overlay.id='overlay'
    overlay.innerHTML='<h1></h1><button>Resume</button><a href="/">Back to arcade</a>'
    overlay.querySelector('h1')!.textContent=missing?'Waiting for '+missing.name:'Paused'
    const b=overlay.querySelector('button')!
    b.disabled=!!missing;b.onclick=()=>pause(false)
    if(night&&missing&&night.present.length){
      const next=document.createElement('button')
      next.textContent='Next · Vote again'
      next.onclick=nextRound
      b.after(next)
    }
    main.append(overlay)
  }
}
function setRounds(n:number){
  rounds=[3,5,7].includes(n)?n:0
  online().forEach(layout)
  update()
}
function beginNight(){
  if(!rounds||online().length<2)return
  night=new Season(rounds,online(),list.filter(g=>available(g.slug)))
  nextRound()
}
function nextRound(){
  if(!night||night.over){go('/');return}
  loading++;clear();scrollTo(0,0)
  game=undefined;playing=[];voting=true;ended=paused=false
  const choices=night.deal()
  main.innerHTML='<div id="ballot"><h2>Game Night · Round '+(night.played+1)+' of '+night.rounds+'</h2><h1>Vote on your phones</h1><div id="options"></div><p></p><button>Next</button><a href="/">Leave Game Night</a></div>'
  for(const g of choices){
    const o=document.createElement('h2');o.textContent=g.name
    document.querySelector('#options')!.append(o)
  }
  main.querySelector('button')!.onclick=()=>showVotes(night?.resolve(true))
  for(const p of night.present)ballotLayout(p)
  const timer=setInterval(()=>{if(voting&&night?.deadline)showVotes()},250)
  teardown=()=>clearInterval(timer)
  showVotes()
}
function ballotLayout(p:Player){
  if(!night)return
  p.layout({slug:'arcade',status:'Vote for round '+(night.played+1),
    modes:[],controls:[...night.choices.map((g,i)=>({id:'vote'+i,label:g.name,kind:'button' as const})),{id:'leaveNight',kind:'button',label:'Leave'}]})
}
function showVotes(pick=night?.resolve()){
  if(!night||!voting)return
  if(pick){
    voting=false
    game=pick
    main.querySelector('h1')!.textContent=pick.name
    void start(false)
    return
  }
  const waiting=night.present.filter(p=>!night!.votes.has(p.seat))
  main.querySelector('button')!.disabled=!waiting.length
  main.querySelector('p')!.textContent=waiting.length?
    (night.deadline?night.remaining+' s · ':'')+'Waiting for '+waiting.map(p=>p.name).join(', '):'Waiting for phones to reconnect'
  main.querySelectorAll('#options h2').forEach((o,i)=>{
    o.textContent=night!.choices[i].name+' · '+night!.count(i)
  })
}
function finish(result:Result,best:number){
  ended=true
  record(result.score)
  const winning=winner(playing,result)
  night?.score(winning)
  seats.forEach(layout)
  const overlay=document.createElement('div')
  overlay.id='overlay';overlay.className='results'
  const order=night?.order()??playing.slice().sort((a,b)=>Number(winning.includes(b.seat))-Number(winning.includes(a.seat)))
  const winners=night?.over?night.champions:order.filter(p=>winning.includes(p.seat))
  const names=winners.map(p=>p.name).join(' + ')
  const title=night?.over?(names?names+(winners.length>1?' win':' wins')+' Game Night':'One more night?'):
    result.score<=0?'One more go?':result.title
  overlay.innerHTML='<div id="podium"></div><section><h2></h2><h1></h1><p></p><div id="standings"></div><small></small><nav><button></button><a href="/#games">Next game</a><a href="/">Back to arcade</a></nav></section>'
  overlay.querySelector('h2')!.textContent=night?'Game Night · '+night.played+' / '+night.rounds:game!.name
  overlay.querySelector('h1')!.textContent=title
  overlay.querySelector('p')!.textContent=night?.over?'Final standings':result.stat
  for(const p of order){
    const row=document.createElement('div')
    row.style.borderColor=p.color
    row.innerHTML='<b></b><span></span>'
    row.firstElementChild!.textContent=p.name
    row.firstElementChild!.setAttribute('style','color:'+p.color)
    const wins=night?.wins.get(p.seat)
    const score=result.scores?.[p.seat]
    row.lastElementChild!.textContent=wins!==undefined?wins+(wins===1?' win':' wins'):
      score!==undefined?scoreText(score,result.unit):order.length===1?scoreText(result.score,result.unit||'points'):'—'
    overlay.querySelector('#standings')!.append(row)
  }
  if(!night&&best>0)overlay.querySelector('small')!.textContent='Best · '+scoreText(best,result.unit||'points')
  const button=overlay.querySelector('button')!
  if(night)overlay.querySelector('nav a')!.remove()
  button.textContent=night?night.over?'Save champion card':'Next round':'Rematch'
  button.hidden=!!night?.over&&!names
  button.disabled=!!night?.over
  button.onclick=()=>{if(night?.over){podium?.draw();podium?.card(names,winners.length,night.rounds,overlay)}else if(night)nextRound();else void start(!playing[0].seat)}
  main.append(overlay)
  document.querySelector<HTMLButtonElement>('#pause')!.hidden=true
  if(names){
    session?.ctx.audio.sting()
    if(!session?.ctx.reduced)for(let i=0;i<70;i++){
      const bit=document.createElement('i')
      bit.style.cssText='left:'+i*1.45+'%;background:'+['#ffcf46','#fff3db','#ff6039',game!.colors[0]][i%4]+';animation-delay:'+((i*71)%120/100-.72)+'s'
      overlay.append(bit)
    }
  }
  // The SDK renders the final step before yielding. Copy it before WebGL clears its buffer.
  queueMicrotask(()=>{
    if(!overlay.isConnected||!session)return
    const screen=session.ctx.screen
    // A canvas-only game paints on the stage instead of using the shared renderer.
    const canvas=screen.hasScene?screen.gl.domElement:document.querySelector<HTMLCanvasElement>('#stage canvas:last-of-type')!
    if(!canvas)return
    const still=document.createElement('canvas')
    still.width=canvas.width;still.height=canvas.height
    still.getContext('2d')!.drawImage(canvas,0,0)
    document.querySelector('#stage')!.replaceChildren(still)
  })
  void import('./hub/podium').then(mod=>{
    if(!overlay.isConnected)return
    button.disabled=false
    podium=mod.podium(overlay.querySelector('#podium')!,order,winners.map(p=>p.seat))
  })
}
async function start(keys:boolean){
  if(!game)return
  const load=modules['./games/'+game.slug+'/index.ts']
  if(!load||(!keys&&!online().length))return
  const id=++loading
  const [mod,sdk]=await Promise.all([load(),import('./sdk')])
  if(id!==loading)return
  if(night&&!night.present.length){nextRound();return}
  if(!keys&&!online().length)return
  clear();scrollTo(0,0)
  ended=paused=false
  playing=keys?[new Player({seat:0,animal:'Fox',name:'Player',connected:true},()=>{})]:night?.present??online().slice(0,game.players[1])
  main.innerHTML='<div id="stage"></div><button id="pause">Pause</button>'
  document.querySelector<HTMLButtonElement>('#pause')!.hidden=new URLSearchParams(location.search).has('capture')
  document.querySelector<HTMLButtonElement>('#pause')!.onclick=()=>pause(true)
  playing.forEach(p=>p.reset())
  session=sdk.run(mod,document.querySelector('#stage')!,game,playing,finish)
  unsaved=true
  seats.forEach(layout)
  update()
}
if(new URLSearchParams(location.search).has('harness'))Object.assign(window,{arcade:{get session(){return session},get url(){return url},seats,go,pause}})
route()
