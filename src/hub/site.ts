import {games,logo,gesture} from '../sdk/catalog'
import {listings,escape as esc,type Listing} from './content'
import {card,chips,join,type Actions,type Room} from './join'
import type {Player} from '../sdk/player'
import {statsAnswer,statsSwitch} from './stats'
import './site.css'
declare const __MEDIA__:string[]
export const list=listings(games)
const poster=(g:Listing)=>__MEDIA__.includes(g.poster)?g.poster:'/art/'+g.slug+'.webp'
// Small copies of the posters, so the whole wall costs less than two full ones.
function thumb(g:Listing){
  const tile=g.poster.replace('.jpg','-tile.webp')
  return __MEDIA__.includes(tile)?tile:poster(g)
}
function clip(g:Listing){
  const loop=g.video.replace('.mp4','-loop.mp4')
  return __MEDIA__.includes(loop)?loop:g.slug==='court'||g.slug==='table'?'/art/court.mp4':''
}
const brand='<a href="/" class="brand" aria-label="Jink home">'+logo+'JINK</a>'
const nav=(home:boolean)=>'<nav class="top">'+brand+'<a href="/#games">Games</a><a href="/#how">How to play</a>'+(home?'':'<a class="night" href="/#night">Game Night</a>')+'</nav>'
const footer='<footer class="foot">'+brand+'<a href="/#how">How to play</a><a href="/#faq">FAQ</a><a href="/#privacy">Privacy</a><a href="/licences.txt">Licences</a><a href="/pad/">Join a room</a></footer>'
function skyline(){
  let blocks=''
  for(let j=0;j<3;j++)for(let i=0;i<40;i++){
    const h=Math.floor((Math.abs(Math.cos(123*i+j))*142+92)*(1-j*.2)),x=i*44-36+j*14
    blocks+='<g transform="translate('+x+' '+(360-h+36*j)+')"><path fill="'+['#ba4255','#69365a','#262246'][j]+'" d="M0 0h6v-14h21V0h13v320H0Z"/>'
    for(let k=0;k<15;k++)if((i*13+k*37)%7<3)blocks+='<rect x="'+(5+k%3*10)+'" y="'+(10+Math.floor(k/3)*19)+'" width="6" height="10" fill="#ffbc5d" opacity=".8"/>'
    blocks+='</g>'
  }
  return '<svg class="city" aria-hidden="true" viewBox="0 0 1600 400" preserveAspectRatio="none">'+blocks+'</svg>'
}
const help=`<section id="how"><h2>How to play</h2><ol><li><b>Open on a big screen</b>Use a laptop, desktop or TV browser with WebGL. Turn up the sound.</li><li><b>Pick a game</b>Click one, or point at it with a phone that has already joined and tap Choose.</li><li><b>Scan with your phone</b>The game shows its code. Use the camera or enter the four letters at /pad/. Allow motion, clear some space and hold tight.</li></ol></section>
<section id="faq"><div><h2>What you need</h2><p>One big screen, an internet connection and one phone per player. Use a recent Safari or Chrome browser over HTTPS. No phone? Choose the keyboard on a game’s page.</p></div>
<div><h2>FAQ</h2>
<details><summary>Do I need an app or an account?</summary>No. Pick a game, scan its code and play. Your phone stays joined when you pick another. Tennis and Table Tennis open Court, which has its own racket code.</details>
<details><summary>What if my phone won’t tilt?</summary>Allow motion in the browser, reload and tap Recentre. If sensors are unavailable, drag the touch control. iPhones may flash and play a sound instead of vibrating.</details>
<details><summary>Can I play with friends?</summary>Share one screen. Up to eight phones can join a room. Check each game's player limit. Court also supports online matches.</details>
<details id="privacy"><summary>Where does my data go?</summary>The arcade calculates motion on your phone. Game inputs travel directly to the host when possible, otherwise through our relay. Names, animals and controls pass through the relay. Rooms are temporary. Your nickname, animal and best scores stay in browser storage. Court’s optional diagnostics and recordings are separate. Keep the room code private.${statsAnswer}</details></div></section>`
function sign(g:Listing){
  return '<a class="sign" href="'+g.path+'" style="--bg:'+g.colors[1]+'" data-slug="'+g.slug+'" data-tool="'+esc(g.tool)+'" data-video="'+clip(g)+'"><img alt="" src="'+thumb(g)+'"><div><span>'+g.players.join('–')+' players</span><h3>'+esc(g.name)+'</h3><small>'+esc(g.tool)+'</small></div></a>'
}
const front=`<div id="front"><header id="hero"><div class="sun"></div>${skyline()}<div class="haze"></div>
    <div id="live"></div><div class="bill"><h1>Pick a game.</h1><p>Your phone becomes the controller. No app needed.</p><div id="chips"></div></div><span class="prop" aria-hidden="true"></span></header>
    <section id="games" aria-label="Games"><div id="list">${list.map(sign).join('')}<a class="sign nightTile" href="/#night" data-slug="night"><div><span>2–8 players</span><h3>Game Night</h3><small>Vote, play, crown a winner</small></div></a></div></section></div>`
const evening=`<section id="lobby"><div class="scene"><img src="/media/dustup.jpg" alt=""></div>
  <article><a href="/#games">‹ All games</a><h1>Game Night</h1><p>Vote on your phones. Win rounds. Take the trophy.</p><b>2–8 players &nbsp; · &nbsp; 3, 5 or 7 rounds</b></article><div class="side">${card()}</div></section>`
function mobile(g?:Listing){
  return '<section class="handoff">'+brand+'<img alt="" src="'+(g?poster(g):'/art/jink.webp')+'"><h1>Open this on your laptop or TV</h1><p>Your phone becomes '+(g?'a '+esc(g.tool.toLowerCase()):'the controller')+'. Send the game to the big screen, then scan its code.</p><div><button id="copy">Copy link</button> <button id="share">Share</button></div><a href="/pad/">Join with a code</a></section>'
}
export function site(root:HTMLElement,g:Listing|undefined,night:boolean,available:boolean,lead:()=>Player|undefined,act:Actions){
  let stop=()=>{},update=(_:Room)=>{}
  const abort=new AbortController()
  const signal=abort.signal
  root.className='site'
  function fallback(){
    const img=root.querySelector<HTMLImageElement>('.scene img,.handoff img')
    if(g&&img)img.addEventListener('error',()=>{img.src='/art/'+g.slug+'.webp'},{once:true})
  }
  const small=matchMedia('(pointer:coarse) and (max-width:700px), (pointer:coarse) and (max-height:500px)').matches
  if(small&&!location.search.includes('harness')){
    root.innerHTML=mobile(g)
    fallback()
    const copy=document.querySelector<HTMLButtonElement>('#copy')!
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(location.href);copy.textContent='Copied'}catch{copy.textContent='Copy from address bar'}}
    const share=document.querySelector<HTMLButtonElement>('#share')!
    share.hidden=!navigator.share
    share.onclick=()=>navigator.share({url:location.href}).catch(()=>{})
    return {stop,update}
  }
  const game=g?`<section id="lobby" style="--bg:${g.colors[1]}">
  <div class="scene"><img src="${poster(g)}" alt=""></div>
  <article><a href="/#games">‹ All games</a><h1>${esc(g.name)}</h1><p>${esc(g.pitch)}</p><b>${g.players.join('–')} players &nbsp; · &nbsp; ${g.minutes} min &nbsp; · &nbsp; ${esc(g.tool)}</b><div id="gesture"></div>
  </article><div class="side">${__MEDIA__.includes(g.video)?'<button id="watch" aria-haspopup="dialog"><span aria-hidden="true">▶</span> Watch gameplay</button>':''}${available?card(g):''}</div></section>
  <section id="how"><h2>How to play</h2><p>${esc(g.mode)}</p><ol>${[...g.steps.slice(0,2),g.goal].map(t=>'<li><b>'+esc(t)+'</b></li>').join('')}</ol></section>
  <section id="games"><h2>Play next</h2><div id="list">${list.filter(x=>x.slug!==g.slug).sort((a,b)=>Number(b.mood===g.mood)-Number(a.mood===g.mood)).slice(0,3).map(sign).join('')}</div></section>`:''
  root.classList.toggle('home',!g&&!night)
  root.innerHTML=nav(!g)+(game||(night?evening:front+help))+footer+'<i id="cursor" hidden></i>'
  if(g?available:night)update=join(root,g,act)
  if(night&&!g)return {update,stop}
  if(g){
    fallback()
    document.querySelector('#gesture')!.append(gesture(g.slug))
    const watch=root.querySelector<HTMLButtonElement>('#watch')
    if(watch)watch.onclick=()=>{
      const dialog=document.createElement('dialog')
      dialog.className='cinema'
      dialog.setAttribute('aria-label',g.name+' gameplay')
      dialog.innerHTML='<button aria-label="Close video">Close ×</button><video controls playsinline></video>'
      const video=dialog.querySelector('video')!
      function close(){
        video.pause();video.removeAttribute('src');video.load()
        signal.removeEventListener('abort',close)
        dialog.remove()
      }
      signal.addEventListener('abort',close)
      dialog.onclose=close
      dialog.onclick=e=>{if(e.target!==video)dialog.close()}
      root.append(dialog)
      dialog.showModal()
      video.poster=poster(g)
      video.src=g.video
      void video.play().catch(()=>{})
    }
  }
  else{
    statsSwitch(root)
    const el=document.querySelector<HTMLElement>('#live')!
    const hero=el.parentElement!,label=root.querySelector('.prop')!
    const show=(tool:string)=>{hero.dataset.prop=tool;label.textContent=tool}
    const tools=[...new Set(list.map(g=>g.tool))]
    let tool:string|undefined,point=(name?:string)=>{if(name)show(name)}
    show(tools[0])
    void import('./stage').then(stage=>{
      if(signal.aborted)return
      const hand=stage.hero(el,lead,tools,show)
      stop=hand.stop;point=hand.point;point(tool)
      el.classList.add('ready')
    }).catch(()=>{el.className='flat';el.style.backgroundImage='url(/art/jink.webp)'})
    // The latest pointer wins. When it leaves, fall back to a tile that is still aimed at, hovered or focused.
    for(const a of root.querySelectorAll<HTMLElement>('.sign')){
      for(const e of ['mouseenter','focus','aim'])a.addEventListener(e,()=>point(tool=a.dataset.tool))
      for(const e of ['mouseleave','blur','unaction'])a.addEventListener(e,()=>
        point(tool=root.querySelector<HTMLElement>('.sign:is(.aim,:hover,:focus-visible)')?.dataset.tool))
    }
    const here=root.querySelector('#chips')!
    update=room=>chips(here,room.players)
  }
  for(const img of root.querySelectorAll<HTMLImageElement>('.sign img'))
    img.onerror=()=>{img.onerror=null;img.src='/art/'+img.closest<HTMLElement>('.sign')!.dataset.slug+'.webp'}
  for(const el of root.querySelectorAll<HTMLElement>('[data-video]')){
    const src=el.dataset.video
    if(!src||matchMedia('(prefers-reduced-motion: reduce)').matches)continue
    const video=document.createElement('video')
    video.loop=video.muted=video.playsInline=true
    video.onerror=()=>{video.hidden=true}
    function play(){if(!video.src){video.src=src!;el.append(video)}video.hidden=false;void video.play().catch(()=>{})}
    function pause(){video.pause();video.hidden=true}
    for(const e of ['mouseenter','focus','aim'])el.addEventListener(e,play)
    for(const e of ['mouseleave','blur','unaction'])el.addEventListener(e,pause)
    signal.addEventListener('abort',()=>{video.pause();video.removeAttribute('src');video.load()})
  }
  return {update,stop(){abort.abort();stop()}}
}
