import type {Face,FaceAPI} from '../../sdk/face'
import {painter,ink,gold,ivory,mint,red} from './paint'
import {signature,bait,modes} from './rules'
export function face(a:FaceAPI):Face{
 let state='ready',lure=0,mode=0,t=0,flash=0,angle=0,last=-1,held=false,centre=false,stress=0,left=0,run=0,book=false,id=0
 let touch=false,solo=true,started=false,finish=false
 let pulses:number[]=[],timer=0
 return {
  event(e){
   touch=!!e.touch;solo=!!e.solo;started=!!e.started;finish=!!e.finish;state=String(e.state);mode=+e.mode;lure=+e.lure;stress=+e.stress;left=+e.left;run=+e.run;book=!!e.book
   if(e.bite){id=+e.id;pulses=signature(id);timer=0;flash=pulses.reduce((a,b)=>a+b)/1000+.08}
  },
  frame(dt){
   t+=dt;flash=Math.max(0,flash-dt);timer-=dt
   if(pulses.length&&timer<=0){
    const len=pulses.shift()!
    timer=(len+(pulses.shift()||0))/1000
    a.tone(550+id*34,len/500,.38,270)
   }
   const {ctx:c,width:w,height:h,buttons:b}=a,{box,dot,text,phone}=painter(c)
   const wide=w>h,r=Math.min(w*.408,h*.216)*(wide?1.65:1),x=w*(wide?.74:.5),y=h*(wide?.52:.535),cx=w*(wide?.245:.5)
   const reel=b.spool,active=!!reel?.down
   if(active){
    if(Math.hypot(reel.x,reel.y)>.12)angle=Math.atan2(reel.y,reel.x)
    const step=Math.round(angle*4)
    if(!held||step!==last){a.noise(.026,.11);a.haptic(8)}
    last=step
   }
   held=active
   if(b.centre?.down&&!centre){a.recentre();a.tone(560)}
   centre=!!b.centre?.down
   box(0,0,w,h,flash?gold:'#0a3047')
   for(let i=0;i<22;i++)box(x-r*.29,i*h/22,r*.58,h/22-2,i%4?'#a15134':'#cd7540',4)
   const button=(key:string,s:string,x:number,y:number,width:number,color=ink)=>{
    box(x-width/2,y-22,width,44,b[key]?.down?red:color,14);text(s,x,y,18,ivory,width-10);a.zone(key,x-width/2,y-22,width,44)
   }
   const width=wide?w*.44:w*.93
   button('centre','Recentre',cx-width*.27,36,width*.44)
   button('pauseGame','Pause',cx+width*.27,36,width*.44)
   const msg=book?'Sticker book':({ready:active?touch?'Drag and release':'Flick and release':'Hold the reel',flight:'Casting',wait:'Feel for a bite',bite:touch?'Tap now!':'Lift now!',fight:stress>.72?'Ease off!':'Circle + lean '+(run>0?'left':'right'),lost:'Got away',landed:'On deck!'})[state]||''
   const cy=wide?h*.49:h*.2
   box(cx-width*.49,cy-46,width*.98,92,ink,22)
   text(msg,cx,cy-13,30,state==='bite'?gold:ivory,width*.94)
   text(state==='ready'?touch?'Drag out for power':'Short flick · Hold tight':state==='fight'?left<.23?'Almost there!':left<.6?'Keep reeling':'Reel it in!':'NIGHT CATCH',cx,cy+21,18,mint)
   if(state==='ready')phone(wide?cx+width*.4:cx,wide?cy-76:cy+79,a.reduced?0:t,wide?.5:.72)
   a.zone('spool',x-r,y-r,2*r,2*r)
   c.save();c.translate(x,y)
   ;[ink,'#527586',ivory,'#1b455c',ink,'#376e79',ink].forEach((v,i)=>dot(0,i?0:9,r*(1-i*.064),v))
   c.strokeStyle=stress>.72?red:mint;c.lineWidth=9;c.beginPath();c.arc(0,0,r*.93,-1.57,-1.57+6.28*(state==='fight'?stress:1));c.stroke()
   c.rotate(angle)
   for(let i=0;i<36;i++){c.rotate(Math.PI/18);box(-2,-.85*r,4,i%3?8:16,ivory,2);if(i%3===0)dot(0,-.49*r,r*.074,'#376e79')}
   box(-.29*r,-.09*r,r*.97,.18*r,gold,12);dot(0,0,.26*r,gold);dot(0,0,.18*r,ink);dot(0,0,.1*r,a.color)
   dot(.68*r,6,.17*r,ink);dot(.68*r,0,.16*r,active?mint:red);dot(.64*r,-6,.045*r,ivory);c.restore()
   if(state==='ready'){
   button('change',bait[lure],cx-width*.26,h-94,width*.46,'#146661')
   if(solo)button('journal',book?'Close':'Logbook',cx+width*.26,h-94,width*.46,'#146661')
   if(solo)button('contest',finish?'Head home':started?modes[mode]:modes[mode]+'  ›',cx,h-41,width*.98)
   }else text(state==='fight'?'Ease off on red':bait[lure],cx,h-62,24,mint)
  }
 }
}
