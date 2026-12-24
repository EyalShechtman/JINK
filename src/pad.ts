import {surface,localMotion,localButtons} from './sdk/face'
import './pad.css'
import {createMotionTracker} from '../public/motion-core.js'
import {animals,roundMotion} from '../remote/protocol.js'
import {circle,polarity,sensor} from './sdk/motion'
import {gesture,logo,meta} from './sdk/catalog'
import {connect} from './sdk/link'
import {cues} from './sdk/cue'
import type {Animal,Control,Layout,Motion,EventFrame,Mode} from './sdk/types'

const main=document.querySelector('main')!, form=document.querySelector('form')!
const code=form.querySelector('input')!, name=form.querySelectorAll('input')[1], pet=form.querySelector('select')!
const [room,secret]=location.hash.slice(1).split('.')
history.replaceState(null,'',location.pathname+location.search)
code.value=room||JSON.parse(sessionStorage.getItem('party-phone')||'null')?.code||''
animals.forEach(a=>pet.add(new Option(a,a)))
pet.value=localStorage.getItem('animal')||'Fox'
name.value=localStorage.getItem('nickname')||''
let face:ReturnType<typeof surface>
const tracker=createMotionTracker(),sign=polarity()
let link:ReturnType<typeof connect>, audio:AudioContext, lock:WakeLockSentinel|undefined
let layout:Layout|undefined, read=sensor(), orientation:DeviceOrientationEvent|undefined
let last=0,seq=0,missing=false,enabled=false,flash=0
const send=(e:EventFrame)=>link.send(0,e)
const has=(mode:Mode)=>layout?.modes.includes(mode)
const rotated=()=>!!layout?.landscape&&innerHeight>innerWidth
function center(){read=sensor();tracker.reset()}
const cue=cues()
function tone(hz:number,duration:number,delay=0){
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay
  o.frequency.value=hz
  g.gain.setValueAtTime(.28,t)
  g.gain.exponentialRampToValueAtTime(.001,t+duration)
  o.connect(g).connect(audio.destination)
  o.start(t);o.stop(t+duration)
}
async function wake(){
  try{if(!lock||lock.released) lock=await navigator.wakeLock.request('screen')}catch{}
  void audio.resume()
}
document.addEventListener('visibilitychange',()=>{if(enabled&&!document.hidden){void wake();center()}})
addEventListener('contextmenu',e=>e.preventDefault())
addEventListener('deviceorientation',e=>{orientation=e})
addEventListener('devicemotion',e=>{
  if(!enabled||!orientation||!layout) return
  const now=performance.now(),sample=tracker.sample(e,now,orientation)
  if(!sample) return
  if(missing){missing=false;draw()}
  const way=sign(sample.q,e.acceleration,e.accelerationIncludingGravity)
  const {state:s,hit}=read({...sample,a:sample.a.map((v:number)=>v*way)},rotated()?90:screen.orientation?.angle??Number(window.orientation||0))
  Object.assign(localMotion,s)
  if(hit){
    if(has('swing')) send(hit)
    if(has('flick')&&hit.duration<270) send({...hit,type:'flick'})
  }
  if(now-last<14) return
  last=now
  const wheel=main.querySelector<HTMLElement>('.wheel')
  if(wheel)wheel.style.transform='rotate('+(-s.wheel*78)+'deg)'
  const fields:Partial<Motion>={}
  if(has('tilt')) Object.assign(fields,{roll:s.roll,pitch:s.pitch})
  if(has('wheel')) fields.wheel=s.wheel
  if(has('pointer')) Object.assign(fields,{x:s.x,y:s.y})
  if(has('orientation')) fields.q=s.q
  if(has('dial')) Object.assign(fields,{dial:s.dial,detent:s.detent})
  if(has('swing')||has('flick')) Object.assign(fields,{wind:s.wind,spin:s.spin})
  if(has('reelCircle')) fields.reel=s.reel
  for(const key of ['steady','shake','jolt'] as const) if(has(key)) fields[key]=s[key]
  if(Object.keys(fields).length) motion(fields)
})
function motion(values:Partial<Motion>){
  send({type:'motion',seq:++seq,...roundMotion(values)})
}
const releases=new Set<()=>void>()
function control({id,label,kind,color,region,width,height,hidden}:Control){
  const b=document.createElement('button')
  b.dataset.id=id
  b.className=kind
  if(region){
    b.classList.add('placed')
    b.style.width=(width??28)+'%';b.style.height=(height??24)+'%'
    b.style.left=region.includes('left')?'5%':region.includes('right')?95-(width??28)+'%':50-(width??28)/2+'%'
    b.style.top=region.includes('top')?'6%':region.includes('bottom')?94-(height??24)+'%':50-(height??24)/2+'%'
  }
  if(hidden)b.classList.add('hit')
  b.textContent=label
  if(id==='leaveNight'){
    b.onclick=()=>{
      link.stop();face.stop();layout=undefined
      main.className=''
      main.replaceChildren(form)
      form.querySelector('small')!.textContent='Rejoin within a minute to keep your wins.'
    }
    return b
  }
  if(color)b.style.background=color
  else if(id==='home')b.style.background='var(--cream)'
  const knob=document.createElement('i')
  const analog=!['button','hold'].includes(kind)
  if(analog) b.append(knob)
  const reel=circle()
  let pointer=-1,x=0,y=0,stamp=0,origin=0,repeat=0
  function update(down:boolean){
    if(id==='substitute'){
      const turns=reel(x,y),d=turns*2*Math.PI,n=Math.hypot(x,y)||1
      motion({roll:down?x*.48:0,pitch:down?y*.48:0,wheel:down?x:0,x,y,dial:d,detent:Math.round(turns*24),reel:turns,
        wind:down?Math.min(1,n):0,q:[y*.5,x*.5,0,Math.sqrt(1-(x*x+y*y)*.25)],
        shake:+down,jolt:+down,steady:+!down})
      if(!down&&layout){
        const current=layout
        window.setTimeout(()=>{if(layout===current&&pointer<0)motion({roll:0,pitch:0,wheel:0,wind:0,jolt:0,shake:0})},55)
      }
      if(!down) for(const type of ['swing','flick'] as const) if(has(type))
        send({type,onset:origin,duration:Math.min(4999,performance.now()-origin),direction:[x/n,y/n,0],peak:14,power:Math.min(1,n),spin:x})
    }else send({type:'control',id,down,x,y})
  }
  function move(e:PointerEvent){
    if(e.pointerId!==pointer)return
    const r=b.getBoundingClientRect()
    const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height
    const clamp=(v:number)=>Math.max(-1,Math.min(1,v))
    x=clamp(2*(rotated()?v:u)-1)
    y=clamp(2*(rotated()?1-u:v)-1)
    if(kind==='d-pad'){if(Math.abs(x)>Math.abs(y)){x=Math.sign(x);y=0}else{x=0;y=Math.sign(y)}}
    if(kind==='slider') y=0
    if(kind==='trigger')y=(1-y)/2
    if(kind==='pull-string'){x=0;y=(y+1)/2}
    knob.style.left=(x+1)*50+'%'
    knob.style.top=(kind==='trigger'?(1-y)*100:kind==='pull-string'?y*100:(y+1)*50)+'%'
    localButtons[id]={down:true,x,y}
    if(stamp===0||performance.now()-stamp>=32){stamp=performance.now();update(true)}
  }
  function release(){
    if(pointer<0)return
    pointer=-1
    localButtons[id]={down:false,x,y}
    clearInterval(repeat)
    update(false)
    b.classList.remove('pressed')
    knob.style.left=knob.style.top='50%'
    releases.delete(release)
  }
  b.onpointerdown=e=>{
    if(pointer!==-1)return
    pointer=e.pointerId
    origin=performance.now()
    stamp=0
    if(e.isTrusted)b.setPointerCapture(pointer)
    b.classList.add('pressed')
    releases.add(release)
    move(e)
    if(id==='substitute')repeat=window.setInterval(()=>update(true),70)
  }
  b.onpointermove=e=>{if(analog)move(e)}
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{if(pointer===e.pointerId)release()}
  return b
}
declare const __MEDIA__:string[]
let preview=''
function showPoster(slug:string){
  const art=main.querySelector<HTMLImageElement>('.padArt')
  if(!art)return
  const g=meta(slug)
  const fallback='/art/'+(g?.slug||(slug==='table'?'table':'jink'))+'.webp'
  art.onerror=()=>{art.onerror=null;art.src=fallback}
  const poster=g?.poster||(slug==='table'?'/media/table.jpg':'')
  art.src=__MEDIA__.includes(poster)?poster:fallback
  if(layout?.slug==='arcade'&&has('pointer')){
    const title=g?.name||{table:'Table Tennis',night:'Game Night'}[slug]
    main.querySelector('header span')!.textContent=title||'Jink City'
    main.querySelector('[data-id=select]')!.textContent=title?'Choose '+title:'Choose'
  }
}
function draw(){
  if(!layout)return
  releases.forEach(f=>f())
  const game=meta(layout.slug)
  main.classList.toggle('wide',!!layout.landscape)
  main.style.setProperty('--base',game?.colors[1]||'#263365')
  main.style.setProperty('--accent',layout.color||game?.colors[0]||'#ff6945')
  main.innerHTML='<header>'+logo+'<span></span><b></b></header><div id="status"></div><div id="private"></div><section></section><footer><button>Recentre</button></footer>'
  main.querySelector('span')!.textContent=game?.name||'Jink City'
  main.querySelector('b')!.textContent=layout.icon||pet.value
  const zone=main.querySelector('section')!
  const menu=layout.controls.some(c=>['start','again','select','home'].includes(c.id)||/^vote[0-9]/.test(c.id))
  const standby=!layout.bare&&!layout.controls.length&&!layout.modes.length
  main.classList.toggle('menu',menu||standby)
  if(menu||standby){
    main.querySelector('header b')!.textContent=name.value&&name.value!==pet.value?name.value+' · '+pet.value:pet.value
    const art=document.createElement('img')
    art.className='padArt';art.alt=''

    zone.before(art)
    if(standby)zone.textContent='Keep this tab open.'
  }
  if(!standby&&!layout.controls.some(c=>c.id==='again'||c.id.startsWith('vote')))zone.before(gesture(layout.slug,layout.gesture))
  if(missing&&layout.modes.length){
    zone.before('No motion. Allow sensors in site settings and reload, or drag below.')
    zone.append(control({kind:'stick',label:'Drag',id:'substitute'}))
  }
  if(has('wheel')&&!missing)zone.insertAdjacentHTML('beforebegin','<div class="wheel">'+logo+'</div>')
  main.classList.toggle('driving',!!has('wheel')&&!missing)
  const playing=layout.slug==='tilthouse'&&has('tilt')&&!missing
  main.classList.toggle('house',playing)

  for(const c of layout.controls)(c.region?main:c.id==='pauseGame'&&!menu&&layout.controls.length>1?main.querySelector('footer')!:zone).append(control(c))
  main.querySelector('footer button:first-child')!.addEventListener('click',()=>{center();tone(500,.1)})
  if((menu||standby)&&!layout.modes.length)main.querySelector('footer button')!.setAttribute('hidden','')
  if(!lock) main.querySelector('footer')!.append('Tap to stay awake')
  statusText()
  showPoster(layout.slug==='arcade'&&has('pointer')?preview:layout.slug)
  void face.show(layout,missing)
}
function statusText(){
  document.getElementById('status')!.textContent=layout?.status||''
  document.getElementById('private')!.textContent=layout?.private||''
}
function receive(_:number,e:EventFrame){
  if(e.type==='layout'){
    const {status,private:info,...next}=e
    const changed=layout?.slug!==e.slug||layout.landscape!==e.landscape
    const same=layout&&JSON.stringify({...layout,status:undefined,private:undefined})===JSON.stringify(next)
    layout=e
    if(changed){preview='';center()}
    if(same){statusText();void face.show(e,missing)}else draw()
  }
  if(e.type==='face'){
    if(layout?.slug==='arcade'&&typeof e.state.preview==='string')showPoster(preview=e.state.preview)
    else face.event(e.state)
  }
  if(e.type==='sound')tone(e.hz,e.duration)
  if(e.type==='haptic'&&buzz(e.pattern)){
    main.classList.add('flash')
    clearTimeout(flash)
    flash=window.setTimeout(()=>main.classList.remove('flash'),100)
  }
}
// Vibrates, or plays the same rhythm where the phone cannot. Says whether the border may flash.
function buzz(pattern:number[],border=true){
  const {flash:lit,tones}=cue(pattern,performance.now(),!!navigator.vibrate?.(pattern),border)
  for(const t of tones)tone(t.hz,t.duration,t.at)
  return lit
}
form.onsubmit=e=>{
  e.preventDefault()
  if(!enabled){
    enabled=true
    audio=new AudioContext()
    void wake()
    tone(550,.14)
    for(const api of [window.DeviceOrientationEvent,window.DeviceMotionEvent] as {requestPermission?:()=>Promise<string>}[])
      try{void api?.requestPermission?.().catch(()=>{})}catch{}
    main.addEventListener('pointerdown',()=>void wake())
    setInterval(()=>{if(layout&&!missing&&performance.now()-last>1800){missing=true;draw()}},1800)
  }
  const nickname=name.value.replace(/[^-\p{L}\p{N} ._]/gu,'').trim()||pet.value
  localStorage.setItem('nickname',nickname)
  localStorage.setItem('animal',pet.value)
  const value=code.value.toUpperCase()
  link?.stop()
  main.className=''
  main.textContent='Finding the TV…'
  face?.stop()
  face=surface(main,pet.value as Animal,audio,(id,value)=>send({type:'custom',id,value}),
    // A phone screen draws its own answer to its own touches, so those never add a border flash.
    pattern=>void buzz(typeof pattern==='number'?[pattern]:pattern,false),center,control)
  link=connect({role:'phone',code:value,secret:value===room?secret:undefined,name:nickname,animal:pet.value},seats=>{
    if(!seats.some(s=>!s.seat&&s.connected)){face.stop();layout=undefined;main.textContent='Waiting for the TV…'}
  },receive,(expired,reason)=>{
    face.stop();layout=undefined;main.className=''
    if(expired){
      main.replaceChildren(form)
      form.querySelector('small')!.textContent=reason==='full'?"Room’s full. Ask someone to leave.":
        reason==='held'?'A seat is reserved for a disconnected phone. Try again in a minute.':'Check the TV code and try again.'
    }
    else main.textContent='Reconnecting…'
  })
}
