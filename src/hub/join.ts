import {escape as esc,type Listing} from './content'
import type {Player} from '../sdk/player'
export type Room={players:Player[],code:string,qr:string,noQr:boolean,rounds:number}
export type Actions={play(keys:boolean):void,rounds(n:number):void}
const nth=['Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth']
export function chips(el:Element,players:Player[],max=8){
  el.replaceChildren(...players.map((p,i)=>{
    const span=document.createElement('span')
    span.textContent=p.name+(i>=max?' is watching':players.length<3?' is in':'')
    return span
  }))
}
// One card, one step at a time. Game Night has no listing and asks for the rounds first.
export function card(g?:Listing){
  return `<section id="join" aria-labelledby="step"><div id="chips"></div><h2 id="step" tabindex="-1">Scan to play</h2>
  ${g?'<ul id="keys">'+g.keys.split(' · ').map(k=>'<li>'+esc(k)+'</li>').join('')+'</ul>':'<div id="rounds">'+[3,5,7].map(n=>'<button data-rounds="'+n+'">'+n+'</button>').join('')+'</div>'}
  <button id="start">Play</button>
  <div id="scan"><img alt="QR code to join with a phone"><p class="how"><span class="qr">Point your phone camera here, or<br></span>go to <a href="/pad/">/pad/</a> and enter <strong></strong></p><p class="more"><b></b><br><span class="qr">Scan to join too.<br></span><small>Code <strong></strong></small></p></div>
  <button id="try" class="key"></button><p class="sr" role="status"></p></section>`
}
export function join(root:HTMLElement,g:Listing|undefined,act:Actions){
  const el=root.querySelector<HTMLElement>('#join')!
  const find=<T extends HTMLElement>(s:string)=>el.querySelector<T>(s)!
  const title=find('#step'),start=find<HTMLButtonElement>('#start'),swap=find('#try'),img=find<HTMLImageElement>('img')
  const max=g?.players[1]??8
  let keys=false,room:Room|undefined,said=''
  function update(next:Room){
    const first=!room,before=room?.players.length??0
    room=next
    const {players,code,qr,noQr,rounds}=room,n=players.length
    const ready=n>=(g?1:2),step=!g&&!rounds?'rounds':ready?'in':g&&keys?'keys':'scan'
    const inside=el.contains(document.activeElement)
    el.className=step
    chips(find('#chips'),players,max)
    title.textContent=step==='rounds'?'How many rounds?':step==='keys'?'Keyboard':ready?'Ready?':n?'One more to start':noQr?'Join with your phone':'Scan to play'
    start.hidden=step!=='in'&&step!=='keys'
    find('#scan').hidden=step==='rounds'||step==='keys'||n>=max
    find('.how').hidden=ready
    find('.more').hidden=!ready
    find('.more b').textContent=(nth[n-1]||'Another')+' player?'
    el.querySelectorAll('strong').forEach(s=>s.textContent=code)
    // Hold the space while the code is drawn. If it cannot be, the typed code stands alone.
    if(qr&&img.src!==qr)img.src=qr
    img.style.visibility=qr?'':'hidden'
    img.hidden=noQr
    el.querySelectorAll<HTMLElement>('.qr').forEach(e=>e.hidden=noQr)
    find(g?'#keys':'#rounds').hidden=step!==(g?'keys':'rounds')
    swap.hidden=g?step==='in':!rounds
    swap.textContent=!g?rounds+' rounds · Change':step==='keys'?'Use a phone instead':'No phone? Use the keyboard'
    if(inside&&!(document.activeElement as HTMLElement)?.offsetParent)(start.hidden?title:start).focus()
    const say=(n<before?'Phone disconnected. ':'')+(n?players.map(p=>p.name).join(', ')+(n>1?' are in. ':' is in. '):'')+title.textContent
    if(!first&&title.textContent+n!==said)find('.sr').textContent=say
    said=title.textContent!+n
  }
  start.onclick=()=>act.play(!room?.players.length)
  swap.onclick=()=>{if(g){keys=!keys;if(room)update(room)}else act.rounds(0)}
  el.querySelectorAll<HTMLButtonElement>('[data-rounds]').forEach(b=>b.onclick=()=>act.rounds(Number(b.dataset.rounds)))
  return update
}
