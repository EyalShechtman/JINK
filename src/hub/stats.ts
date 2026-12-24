export type Play={game:string,mode:'arcade'|'night',players:number,input:'phone'|'keyboard',seconds:number,finished:boolean,score:number|null}
const key='jink-stats'
const refused=()=>navigator.doNotTrack==='1'||(navigator as {globalPrivacyControl?:boolean}).globalPrivacyControl===true
// Automated, harness and capture runs stay out unless a local check adds ?stats.
function testing(){
  const query=new URLSearchParams(location.search)
  if(query.has('stats')&&['localhost','127.0.0.1'].includes(location.hostname))return false
  return navigator.webdriver||query.has('harness')||query.has('capture')
}
export function savePlay(play:Play){
  try{
    if(refused()||testing()||localStorage.getItem(key)==='off')return
    // A beacon survives the tab closing. Nobody waits for the answer.
    navigator.sendBeacon('/play',new Blob([JSON.stringify(play)],{type:'application/json'}))
  }catch{/* Stats never get in the way of a game. */}
}
export const statsAnswer=`<p>When a game ends or you leave it, we save the day, which game it was, whether it was part of Game Night, how many players, phone or keyboard, how long it lasted, the score and whether it finished. We never save names, motion or anything that identifies you or your device. Play stats are deleted after 90 days.</p><label class="stats"><input type="checkbox"> <span>Share anonymous play stats</span></label>`
export function statsSwitch(root:HTMLElement){
  const box=root.querySelector<HTMLInputElement>('.stats input')!
  if(refused()){
    box.disabled=true
    box.nextElementSibling!.textContent+=' (off, as your browser asks)'
    return
  }
  // Without storage the choice cannot be kept, and nothing is sent either.
  try{box.checked=localStorage.getItem(key)!=='off'}catch{box.disabled=true}
  box.onchange=()=>{
    try{if(box.checked)localStorage.removeItem(key);else localStorage.setItem(key,'off')}catch{box.checked=!box.checked}
  }
}
