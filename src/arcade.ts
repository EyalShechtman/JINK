import './arcade.css'
import QRCode from 'qrcode'
import {meta,games,gesture,logo} from './sdk/catalog'
import {connect} from './sdk/link'
import {Player} from './sdk/player'
import {unlock} from './sdk/audio'
import type {Module,run,Meta,Result} from './sdk'
const modules=import.meta.glob<Module>('./games/*/index.ts')
const main=document.querySelector('main')!
const seats=new Map<number,Player>()
let game:Meta|undefined,session:ReturnType<typeof run>|undefined,paused=false,ended=false,loading=0
let url='',code='',qr='',playing:Player[]=[],target:HTMLElement|null=null
const online=()=>[...seats.values()].filter(p=>p.connected)
const slug=()=>location.pathname.split('/')[1]
const link=connect({role:'host'},(roster,t)=>{
  if(code!==t.code){
    code=t.code
    url=location.origin+'/pad/#'+code+'.'+t.secret
    QRCode.toDataURL(url,{margin:2,width:360,color:{dark:'#191737',light:'#fff4d9'}}).then(data=>{qr=data;update()})
  }
  for(const p of seats.values())if(!roster.some(s=>s.seat===p.seat))p.connected=false
  for(const s of roster)if(s.seat){
    let p=seats.get(s.seat)
    if(!p){p=new Player(s,e=>link.send(s.seat,e));seats.set(s.seat,p)}
    Object.assign(p,s)
    if(!s.connected)p.reset()
    else if(p.last)p.layout(p.last)
    else layout(p)
  }
  update()
},(from,e)=>{
  const p=seats.get(from)
  if(!p)return
  p.accept(e)
  if(!session&&!game&&e.type==='motion'&&p===online()[0]){
    const el=document.getElementById('cursor')
    if(!el)return
    const x=(p.input.x+1)*innerWidth/2,y=(p.input.y+1)*innerHeight/2
    el.hidden=false;el.style.left=x+'px';el.style.top=y+'px'
    target?.classList.remove('aim')
    target=document.elementFromPoint(x,y)?.closest('a')??null
    target?.classList.add('aim')
  }
  if(e.type==='control'&&e.down){
    if(e.id==='select'&&!session&&!game)target?.click()
    if(e.id==='start'&&game&&!session)void start(false)
    if(e.id==='again'&&ended)void start(!playing[0]?.seat)
    if(e.id==='pauseGame'&&session&&!ended)pause(!paused)
    if(e.id==='home'&&(paused||ended||!session))go('/')
  }
},()=>{seats.forEach(p=>p.connected=false);update()})
function layout(p:Player){
  if(!p.connected&&!playing.includes(p))return
  if(session&&!ended&&playing.includes(p)&&!paused)return
  const hub=!game
  const controls=[{kind:'button' as const,id:hub?'select':ended?'again':paused?'pauseGame':'start',
    label:hub?'Choose':ended?'Rematch':paused?'Resume':'Play'}]
  if(!hub)controls.push({kind:'button',id:'home',label:'Arcade'})
  p.layout({slug:game?.slug||'arcade',modes:hub?['pointer']:[],controls:session&&!ended&&!playing.includes(p)?[]:controls,
    status:hub?'Point at the TV':ended?'Round over':paused?'Paused':session?'Watching this round':game?.name})
}
function update(){
  const chips=document.querySelector('#chips')
  if(chips){
    chips.replaceChildren()
    for(const p of online()){
      const el=document.createElement('span')
      el.style.background=p.color;el.textContent=p.name+' · '+p.animal;chips.append(el)
    }
    document.querySelector('aside strong')!.textContent=code
    if(qr)document.querySelector<HTMLImageElement>('aside img')!.src=qr
    const play=document.querySelector<HTMLButtonElement>('#start')
    if(play)play.disabled=!online().length
  }
  if(session&&!ended&&playing.some(p=>!p.connected))pause(true)
  else if(paused)pause(true)
}
function route(){
  loading++
  session?.dispose();session=undefined
  playing=[];paused=ended=false;target=null
  game=meta(slug())
  document.body.style.setProperty('--base',game?.colors[1]||'#263365')
  main.style.setProperty('--accent',game?.colors[0]||'#ff5637')
  document.title=(game?.name||'Motion Arcade')+' · Jink'
  main.innerHTML='<nav><a href="/">'+logo+' JINK</a></nav><div id="lobby"><article></article><aside>Scan with your phone<img alt="Pair phone">Or enter this at /pad/<strong></strong><div id="chips"></div></aside></div><i id="cursor" hidden></i>'
  const article=document.querySelector('article')!
  if(game){
    article.innerHTML='<h1>'+game.name+'</h1><p>'+game.pitch+'</p><p>'+game.players.join('–')+' players · '+game.minutes+' min</p>'
    article.append(gesture(game.slug))
    if(game.slug==='tilthouse'){
      const hero=document.createElement('img')
      hero.className='poster'
      hero.src=game.poster
      hero.alt=''
      hero.onerror=()=>hero.remove()
      article.prepend(hero)
    }
    if(modules['./games/'+game.slug+'/index.ts']){
      article.insertAdjacentHTML('beforeend','<button class="primary" id="start">Play with phones</button><button id="try">Try with keyboard</button><p>'+game.keys+'</p>')
      document.querySelector<HTMLButtonElement>('#start')!.onclick=()=>start(false)
      document.querySelector<HTMLButtonElement>('#try')!.onclick=()=>start(true)
    }
  }else{
    article.innerHTML='<h1>Motion Arcade</h1><div id="list"></div>'
    const list=article.lastElementChild!
    for(const g of games.filter(g=>g.slug==='court'||modules['./games/'+g.slug+'/index.ts'])){
      const a=document.createElement('a')
      a.href='/'+g.slug+'/';a.textContent=g.name;a.style.setProperty('--stripe',g.colors[0]);list.append(a)
    }
  }
  for(const p of seats.values()){p.reset();if(p.connected)layout(p);else p.last=undefined}
  update()
}
function go(path:string){
  if(path==='/court/'){location.assign(path);return}
  history.pushState(null,'',path+location.search)
  route()
}
main.onclick=e=>{
  const a=(e.target as HTMLElement).closest('a')
  if(a&&!e.ctrlKey&&!e.metaKey){e.preventDefault();go(a.pathname)}
}
addEventListener('popstate',route)
addEventListener('keydown',e=>{if(e.code==='Escape'&&session&&!ended)pause(!paused)})
addEventListener('pointerdown',unlock)
addEventListener('keydown',unlock)
let saved:Player['last'][]=[]
function pause(value:boolean){
  const missing=playing.find(p=>!p.connected)
  if(!session||ended||(!value&&missing))return
  if(value&&!paused)saved=playing.map(p=>p.last)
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
    main.append(overlay)
  }else playing.forEach((p,i)=>{p.reset();if(saved[i])p.layout(saved[i]!)})
}
function finish(result:Result,best:number){
  ended=true
  seats.forEach(layout)
  const overlay=document.createElement('div')
  overlay.id='overlay'
  overlay.innerHTML='<h2>'+game!.name+'</h2><h1></h1><p></p><h2>Best · '+best+'</h2><button>Rematch</button><a href="/">Back to arcade</a>'
  overlay.querySelector('h1')!.textContent=result.title
  overlay.querySelector('p')!.textContent=result.stat
  overlay.querySelector('button')!.onclick=()=>start(!playing[0].seat)
  main.append(overlay)
}
async function start(keys:boolean){
  if(!game)return
  const load=modules['./games/'+game.slug+'/index.ts']
  if(!load||(!keys&&!online().length))return
  const id=++loading
  const [mod,sdk]=await Promise.all([load(),import('./sdk')])
  if(id!==loading||(!keys&&!online().length))return
  session?.dispose()
  ended=paused=false
  playing=keys?[new Player({seat:0,animal:'Fox',name:'Player',connected:true},()=>{})]:online().slice(0,game.players[1])
  main.innerHTML='<div id="stage"></div><button id="pause">Pause</button>'
  document.querySelector<HTMLButtonElement>('#pause')!.onclick=()=>pause(true)
  playing.forEach(p=>p.reset())
  session=sdk.run(mod,document.querySelector('#stage')!,game,playing,finish)
  seats.forEach(layout)
}
if(new URLSearchParams(location.search).has('harness'))Object.assign(window,{arcade:{get session(){return session},get url(){return url},seats,go,pause}})
route()
