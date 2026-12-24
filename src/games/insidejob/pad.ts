import type {FaceAPI,Face} from '../../sdk/face'
import type {FaceState} from '../../sdk/types'
import {ink,mint,gold,paper,green,shade,red,tools,wheel,wires,turnPhone} from './ink'
import {dial,tick,distance,wrap} from './dial'
import {path,roles,jobs,names,clamp} from './rules'

export function face(a:FaceAPI):Face{
 const d=dial()
 let echo=0
 let e:FaceState={v:0,role:0,job:0,angle:0,gate:4,dir:1,count:0,hold:0,n:1},prev=0,flash=0,rim=0,quiet=0,gate=0,mode=2,t=0,sync=0
 const held=new Set<string>()
 function press(id:string){
  const down=!!a.buttons[id]?.down,edge=down&&!held.has(id)
  if(down)held.add(id);else held.delete(id)
  return edge
 }
 return {
  event(state){
   if(state.v!==e.v||state.sync){d.centre(a.motion.dial);sync=+state.angle-d.advance(a.motion.dial).value}
   if(state.pop){a.tone(550,.21,.18,1100);a.haptic([18,40,35])}
   e=state
  },
  frame(dt){
   const {width:w,height:h,ctx:c,buttons:b}=a
   const {box,text,eye,line}=tools(c)
   const wide=w>h,r=Math.min(w*(wide?.203:.402),h*(wide?.396:.21)),x=wide?w*.748:w*.5,y=wide?h*.51:h*.506
   const cx=wide?w*.244:w*.5,W=wide?w*.445:w*.94
   const v=+e.v,role=+e.role,n=+e.n,job=+e.job
   t+=dt;flash=Math.max(0,flash-dt)
   if(press('sense'))mode=(mode+1)%3
   if(press('centre')){a.recentre();d.centre(0);a.send('zero',true);a.tone(470)}
   const local=d.advance(a.motion.dial)
   const angle=e.touch&&role===0&&b.trace?.down?b.trace.x*7:role===0&&!e.touch?local.value+sync:+e.angle
   const step=Math.round(angle),dist=distance(step,+e.gate),click=v===0&&role===0
   if(prev!==step&&click){
    if(mode!==1){a.noise(.024,.13);a.tone(dist===0?1460:dist===1?920:770,dist===0?.16:.065,.3,dist===0?1100:520)}
    // At most three rim flashes in a second, however fast the dial turns or trembles.
    if(mode!==0&&t>=(dist?quiet:gate)){
     flash=dist===0?.39:dist===1?.146:.05;rim=dist;quiet=t+(dist?.5:1)
     if(!dist)gate=quiet
    }
    a.haptic(dist===0?[25,30,28]:8)
   }
   if(click&&dist===0&&mode!==1&&step!==prev)echo=.065
   if(echo>0&&(echo-=dt)<=0)a.tone(1120,.096,.26,910)
   prev=step
   box(0,0,w,h,ink)
   box(7,7,w-14,h-14,shade,21)
   for(let i=0;i<w;i+=25)line('#ffffff08',7,i,18,i,h-18)
   const button=(id:string,s:string,X:number,Y:number,width:number,color:string,H=44)=>{
    box(X-width/2,Y-H/2+4,width,H,ink,12)
    box(X-width/2,Y-H/2,width,H,b[id]?.down?red:color,12)
    text(s,X,Y,Math.min(21,H*.44),color===paper||color===gold||color===mint?ink:paper,width-8)
    a.zone(id,X-width/2,Y-H/2,width,H)
   }
   button('centre','Recentre',cx-W*.327,38,W*.302,ink)
   button('sense',['Sound','Light','Both'][mode],cx,38,W*.301,gold)
   button('pauseGame','Pause',cx+W*.327,38,W*.302,ink)
   const head=wide?h*.29:h*.15
   text(roles[role].toUpperCase()+'   /   '+names[v],cx,head-15,19,mint,W)
   let help=['Turn '+(+e.dir===1?'right':'left')+' slowly','Tilt to balance','Tilt to the pin','Trace in order','Tilt slowly','Stay very still','Run!','Extra!'][v]
   const guide=role===1&&(v===2||v===4)
   if(role===1)help=v===0?'Set on their call':guide?'Call the direction':'Hold cover for Hands'
   if(role===2)help='Tilt into the light'
   if(role===3)help='Keep it in the green'
   if(e.touch)help=help.replace('Turn','Drag').replace('Tilt','Drag')
   if(v>=6)help=v===6?'Back to the city':e.failed?'Foiled!':'Read all about it'
   text(help,cx,head+18,29,paper,W)
   if(!e.active)turnPhone(c,cx,wide?h*.51:h*.241,a.reduced?0:t,.55)
   if(v>=6){
    eye(x,y,r,ink);eye(x,y,r*.91,gold);text(jobs[job].loot,x,y,35,ink,1.65*r)
   }else if(v===0&&role<2){
    wheel(c,x,y,r,angle*tick,role===1||n===1,click&&mode!==0&&dist===0)
    if(role===1)text(String(wrap(step)),x,y,r*.24,paper)
   }else if(role===0&&v===3){
    wires(c,x,y,r,path(job,+e.count),+e.hold)
    const z=b.trace
    if(z?.down)eye(x+r*z.x,y+r*z.y,13,red)
   }else if(role===0&&v===1){
    eye(x,y,r,ink);eye(x,y,r*.88,green);eye(x,y,r*.47,shade)
    line(paper,3,x-r,y,x+r,y);line(paper,3,x,y-r,x,y+r)
    eye(x+r*(+e.x),y+r*(+e.y),r*.14,gold)
   }else if(guide||role===2||role===3||role===0&&(v===2||v===4)){
    const val=guide?+e.x:role===3?+e.pressure*2-1:e.touch?b.trace?.x||0:clamp(a.motion.roll*1.9)
    const target=role===2?+e.goal:role===3?0:+e.tx
    const blind=n>1&&role===0
    const span=role===2?.31:role===3?.76:.15
    eye(x,y,r,ink);eye(x,y,r*.9,shade)
    box(x-r,y-22,2*r,44,ink,9);if(!blind)box(x+(target-span)*r,y-22,2*span*r,44,mint,7)
    box(x+val*r-7,y-35,14,70,gold,5)
    text(blind?e.ready?'Steady':'Ask Spotter':role===3?'Pressure':val<target-span?'Right':val>target+span?'Left':'Steady',x,y+r*.52,24,paper)
   }else{
    eye(x,y,r,ink);eye(x,y,r*.85,e.ready?mint:gold)
    text(role===1?(e.signal?'Covered':'Hold below'):v===5?'Hush':jobs[job].loot,x,y,34,ink,r*1.55)
   }
   a.zone('trace',x-r,y-r,2*r,2*r)
   const cmd=v>=6?'Job complete':role===1?v===0?'Set':'Hold cover':role===2?'Follow the light':role===3?'Hold to pump':v===0?n===1?'Set':'Call the click':v===2?'Set pin':v===3?'Trace above':v===4?'Move slowly':'Hold steady'
   button('action',cmd,cx,h-(wide?108:123),W*.91,role===1||role===3||role===0&&(v===0||v===2)?gold:green,wide?56:70)
   if(!e.active&&e.leader)button('job',jobs[job].loot+'   ›',cx,h-43,W*.91,paper)
   else text(e.wait?String(e.wait):jobs[job].place,cx,h-42,21,mint,W)
   if(flash){
    c.strokeStyle=rim===0?mint:rim===1?gold:paper;c.lineWidth=rim===0?32:13;c.strokeRect(0,0,w,h)
   }
  }
 }
}
