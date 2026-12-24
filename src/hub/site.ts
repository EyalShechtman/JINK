import {games,logo,gesture} from '../sdk/catalog'
import {listings,escape as esc,type Listing} from './content'
import type {Player} from '../sdk/player'
import {statsAnswer,statsSwitch} from './stats'
import './site.css'
declare const __MEDIA__:string[]
export const list=listings(games)
const poster=(g:Listing)=>__MEDIA__.includes(g.poster)?g.poster:'/art/'+g.slug+'.webp'
function clip(g:Listing){
  const loop=g.video.replace('.mp4','-loop.mp4')
  return __MEDIA__.includes(loop)?loop:g.slug==='court'||g.slug==='table'?'/art/court.mp4':''
}
const brand='<a href="/" class="brand" aria-label="Jink home">'+logo+'JINK</a>'
const qr='<aside id="ticket"><img alt="Scan to pair"><div><h2>Scan to play</h2><span>Or enter at <a href="/pad/">/pad/</a></span><strong>····</strong></div></aside><div id="chips"></div>'
const nav='<nav class="top">'+brand+'<a href="/#games">Games</a><a href="/#how">How to play</a><a class="night" href="/#night">Game Night</a></nav>'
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
const help=`<section id="how"><h2>How to play</h2><ol><li><b>Open on a big screen</b>Use a laptop, desktop or TV browser with WebGL. Turn up the sound.</li><li><b>Scan with your phone</b>Use the camera or enter the four letters at /pad/. Allow motion and hold tight.</li><li><b>Pick a game</b>Point at the screen, then tap Choose. Clear space for small movements. Keep hold of your phone.</li></ol></section>
<section id="faq"><div><h2>What you need</h2><p>One big screen, an internet connection and one phone per player. Use a recent Safari or Chrome browser over HTTPS. Try the keyboard on a computer if you’re playing solo.</p></div>
<div><h2>FAQ</h2>
<details><summary>Do I need an app or an account?</summary>No. Open the link and join. Court uses a separate racket QR. Keep the arcade tab open to come back.</details>
<details><summary>What if my phone won’t tilt?</summary>Allow motion in the browser, reload and tap Recentre. If sensors are unavailable, drag the touch control. iPhones may flash and play a sound instead of vibrating.</details>
<details><summary>Can I play with friends?</summary>Share one screen. Up to eight phones can join a room. Check each game's player limit. Court also supports online matches.</details>
<details id="privacy"><summary>Where does my data go?</summary>The arcade calculates motion on your phone. Game inputs travel directly to the host when possible, otherwise through our relay. Names, animals and controls pass through the relay. Rooms are temporary. Your nickname, animal and best scores stay in browser storage. Court’s optional diagnostics and recordings are separate. Keep the room code private.${statsAnswer}</details></div></section>`
function sign(g:Listing){
  return '<a class="sign" href="'+g.path+'" style="--stripe:'+g.colors[0]+';--bg:'+g.colors[1]+'" data-slug="'+g.slug+'" data-video="'+clip(g)+'"><img alt="" data-src="'+poster(g)+'"><div><span>'+g.players.join('–')+' players</span><h3>'+esc(g.name)+'</h3><small>'+esc(g.tool)+'</small></div></a>'
}
function wall(){
  return '<section id="games"><div class="rail"><h2>Pick a game</h2><div class="filters">'+['Phone','Players','Mood'].map((name,i)=>{
    const values=i===0?[...new Set(list.map(g=>g.tool))]:i===1?['1','2','3','4','5','6','7','8']:['Sport','Fast','Chill','Party']
    return '<button data-filter="'+i+'" aria-expanded="false">'+name+' ▾</button><div hidden class="choices"><button data-value="">All</button>'+values.map(v=>'<button data-value="'+v+'">'+v+'</button>').join('')+'</div>'
  }).join('')+'</div></div><div id="list">'+list.map(sign).join('')+'</div><p id="empty" hidden>Nothing fits that combination. <button>Reset filters</button></p></section>'
}
function mobile(g?:Listing){
  return '<section class="handoff">'+brand+'<img alt="" src="'+(g?poster(g):'/art/jink.webp')+'"><h1>Open this on your laptop or TV</h1><p>Your phone becomes '+(g?'a '+esc(g.tool.toLowerCase()):'the controller')+'. Send the game to the big screen, then scan its code.</p><div><button id="copy">Copy link</button> <button id="share">Share</button></div><a href="/pad/">Join with a code</a></section>'
}
export function site(root:HTMLElement,g:Listing|undefined,available:boolean,lead:()=>Player|undefined,night:(n:number)=>void){
  let stop=()=>{}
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
    return stop
  }
  const game=g?`<section id="lobby" style="--bg:${g.colors[1]}">
  <div class="scene"><img src="${poster(g)}" alt=""></div>
  ${__MEDIA__.includes(g.video)?'<button id="watch" aria-haspopup="dialog"><span aria-hidden="true">▶</span> Watch gameplay</button>':''}
  <article><a href="/#games">‹ All games</a><h1>${esc(g.name)}</h1><p>${esc(g.pitch)}</p><b>${g.players.join('–')} players &nbsp; · &nbsp; ${g.minutes} min &nbsp; · &nbsp; ${esc(g.tool)}</b><div id="gesture"></div>
  ${available?'<button class="primary" id="start">Play</button> <button id="try">Try with keyboard</button><p class="keys">'+esc(g.keys)+'</p>':''}</article><div class="pair">${qr}</div></section>
  <section id="how"><h2>How to play</h2><p>${esc(g.mode)}</p><ol>${[...g.steps.slice(0,2),g.goal].map(t=>'<li><b>'+esc(t)+'</b></li>').join('')}</ol></section>
  <section id="games"><h2>Play next</h2><div id="list">${list.filter(x=>x.slug!==g.slug).sort((a,b)=>Number(b.mood===g.mood)-Number(a.mood===g.mood)).slice(0,3).map(sign).join('')}</div></section>`:''
  root.innerHTML=nav+(game||`<header id="hero"><div class="sun"></div>${skyline()}<div class="haze"></div>
    <div class="bill"><h1>Your phone is<br>the controller.</h1><p>Turn, swing and aim together on one big screen.</p>${qr}<a href="#games" class="browse">Explore the games ↓</a></div>
    <div id="live"></div><span class="prop">Steering wheel</span></header>
    ${wall()}<section id="night"><div><h2>Game Night</h2><p>Vote on your phones. Win rounds. Take the trophy.</p></div><div>${[3,5,7].map(n=>'<button data-rounds="'+n+'">'+n+' rounds</button>').join(' ')}</div><p id="nightHelp" role="status"></p></section>${help}`)+footer+'<i id="cursor" hidden></i>'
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
    void import('./stage').then(({hero})=>{
      if(!signal.aborted){stop=hero(el,lead);el.classList.add('ready')}
    }).catch(()=>{el.style.backgroundImage='url(/art/jink.webp)'})
    root.querySelectorAll<HTMLButtonElement>('[data-rounds]').forEach(b=>b.onclick=()=>night(Number(b.dataset.rounds)))
    const filters=[...root.querySelectorAll<HTMLButtonElement>('[data-filter]')]
    const names=['Phone','Players','Mood']
    const values=['','','']
    function filter(){
      let count=0
      root.querySelectorAll<HTMLElement>('.sign').forEach((a,i)=>{
        const g=list[i]
        a.hidden=!!((values[0]&&g.tool!==values[0])||(values[1]&&(+values[1]>g.players[1]||+values[1]<g.players[0]))||(values[2]&&g.mood!==values[2]))
        if(!a.hidden)count++
      })
      root.querySelector<HTMLElement>('#empty')!.hidden=count>0
      filters.forEach((b,i)=>b.textContent=(values[i]||names[i])+' ▾')
    }
    function close(){
      for(const b of filters){b.setAttribute('aria-expanded','false');(b.nextElementSibling as HTMLElement).hidden=true}
    }
    filters.forEach((b,i)=>{
      const choices=b.nextElementSibling as HTMLElement
      b.onclick=()=>{const open=choices.hidden;close();choices.hidden=!open;b.setAttribute('aria-expanded',String(open))}
      choices.querySelectorAll('button').forEach(v=>v.onclick=()=>{values[i]=v.dataset.value!;close();filter();b.focus()})
    })
    document.addEventListener('click',e=>{if(!(e.target as HTMLElement).closest('.filters'))close()},{signal})
    document.addEventListener('keydown',e=>{if(e.key==='Escape')close()},{signal})
    root.querySelector<HTMLButtonElement>('#empty button')!.onclick=()=>{values.fill('');filter()}
  }
  const visible=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries)if(isIntersecting){
      const img=target as HTMLImageElement
      img.onerror=()=>{img.onerror=null;img.src='/art/'+img.closest<HTMLElement>('.sign')!.dataset.slug+'.webp'}
      img.src=img.dataset.src!
      visible.unobserve(img)
    }
  })
  for(const img of root.querySelectorAll('img[data-src]'))visible.observe(img)
  signal.addEventListener('abort',()=>visible.disconnect())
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
  return ()=>{abort.abort();stop()}
}
