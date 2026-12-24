import {distance} from './dial.ts'
export const jobs=[
 {loot:'Train bell',place:'Union Station',headline:'The 8:05 rings again!',route:[0,1,2,3,4,5],gates:[4,-2,3]},
 {loot:'Fox trophy',place:'Rooftop Court',headline:'Fox gets the cup back!',route:[0,2,4,1,5,3],gates:[5,-3,2,-4]},
 {loot:'Billboard sun',place:'Market Square',headline:'Sunrise after midnight!',route:[0,3,5,4,2,1],gates:[3,-5,4,-2]},
 {loot:'Ferry horn',place:'North Pier',headline:'Ferry sings for the city!',route:[0,4,2,5,1,3],gates:[6,-3,5,-1,4]},
 {loot:'Tower clock',place:'Civic Hall',headline:'City takes back time!',route:[0,5,3,1,4,2],gates:[5,-4,3,-6,2]}
]
export const names=['The safe','Porcelain alley','The picks','Cut the circuit','Laser hall','Night watch','Getaway','City edition']
export const roles=['Hands','Spotter','Light','Air pump']
export const clamp=(v:number,l=-1,h=1)=>Math.max(l,Math.min(h,v))
export function create(job=0){
 return {job,stage:0,age:0,total:0,active:false,alarm:0,mistakes:0,progress:0,count:0,hold:0,
  x:0,y:0,vx:0,vy:0,tx:0,ty:0,detent:0,angle:0,gate:0,dir:1,near:false,ready:false,
  lamp:true,pump:true,pressure:.5,signal:true,warning:0,pop:0,streak:0,clean:0,calm:1,failed:false}
}
export type Safe=ReturnType<typeof create>
export type Hand={angle:number,detent:number,x:number,y:number,shake:number,steady:number,down:boolean,tap:boolean,u:number,v:number}
export const verb=(s:Safe)=>jobs[s.job].route[s.stage]??s.stage
export function path(job:number,round:number){
 const pts=round%2?[[.71,-.69],[.69,.02],[-.7,.04],[-.69,.72],[.1,.7],[.1,.35]]:[[-.72,-.65],[-.12,-.62],[-.12,.14],[.62,.14],[.63,.72],[-.6,.72]]
 return pts.map(([x,y])=>[x*((job+round)%2?-1:1),y*(round%3===2?-1:1)])
}
export function marks(s:Safe){
 const v=verb(s)
 return v===0?jobs[s.job].gates.length:v===2?7+s.job:v===3?5+s.job%3:v===4?5+2*s.job:v===5?5:1
}
export function advance(s:Safe,hands:Hand[],dt:number){
 const [a,b,light,pump]=hands,n=hands.length,v=verb(s),j=s.job
 s.age+=dt
 if(v===7)return
 s.warning=Math.max(0,s.warning-dt);s.pop=Math.max(0,s.pop-dt)
 const next=()=>{
  Object.assign(s,{stage:s.stage+1,age:0,signal:true,lamp:true,pump:true,progress:0,count:0,hold:0,pop:.58,warning:0,near:false,x:0,y:0,vx:0,vy:0,pressure:.5,ready:false})
 }
 if(v===6){if(s.age>6)next();return}
 s.detent=a.detent;s.angle=a.angle
 s.gate=jobs[j].gates[s.count]??0
 s.dir=s.count%2?-1:1
 if(!s.active){
  if(a.tap||Math.abs(a.angle)>.55)s.active=true
  else return
 }
 s.total+=dt
 const t=s.age
 function fault(cost:number){
  if(s.warning>0)return
  s.warning=1.15;s.streak=0;s.mistakes++;s.alarm+=cost
 }
 function win(){
  s.clean=Math.max(s.clean,++s.streak)
  s.count++;s.hold=0;s.pop=.34
  s.alarm=Math.max(0,s.alarm-.42)
  s.progress=s.count/marks(s)
  if(s.count>=marks(s))next()
 }
 const lightGoal=.42*Math.sin(t*.56+j)
 s.lamp=!light||Math.abs(light.x-lightGoal)<.31
 if(pump)s.pressure=clamp(s.pressure+dt*(pump.down?.31:-.093),0,1)
 s.pump=s.pressure>.12&&s.pressure<.91
 s.signal=!b||b.down
 const supported=s.lamp&&s.pump
 if(!supported&&t>4)s.alarm+=dt*.92
 s.alarm+=dt*(.18+.018*j)
 if(s.alarm>=100){s.failed=true;s.stage=7;s.age=0;return}
 if(v===0){
  s.near=distance(a.detent,s.gate)<1
  s.ready=s.near&&supported
  if((n===1?a:b).tap&&s.pop<=0){
   if(s.ready)win()
   else if(!s.near)fault(5)
  }
 }else if(v===1){
  // A damped, unstable tray. Small corrections beat sweeping movements.
  s.tx=.26*Math.sin(t*.91+j);s.ty=.23*Math.cos(t*.75)
  s.vx+=dt*(7*(a.x-s.tx)+.55*s.x-3.9*s.vx)
  s.vy+=dt*(7*(a.y-s.ty)+.55*s.y-3.9*s.vy)
  s.x=clamp(s.x+s.vx*dt);s.y=clamp(s.y+s.vy*dt)
  const drift=Math.hypot(s.x,s.y)
  if(drift>.92){fault(4);s.vx=s.vy=s.x=s.y=0}
  s.ready=drift<.54&&s.signal&&supported
  if(s.ready)s.progress+=dt/(33+j)
  if(s.progress>=1)win()
 }else if(v===2){
  s.tx=(s.count%2?-1:1)*(.22+((s.count*3+j)%5)*.098)
  s.x=a.x;s.near=Math.abs(s.x-s.tx)<.15-.012*j
  s.ready=s.near&&supported&&s.signal
  s.hold=s.ready?s.hold+dt:0
  if(a.tap&&s.pop<=0){
   if(s.ready&&s.hold>=.44)win()
   else if(!s.near)fault(4)
  }
 }else if(v===3){
  const points=path(j,s.count),nextPin=points[s.hold]
  s.x=a.u;s.y=a.v
  const d=Math.hypot(a.u-nextPin[0],a.v-nextPin[1])
  s.ready=s.signal&&supported
  if(a.down&&s.ready&&s.pop<=0){
   if(d<.215){
    if(++s.hold===points.length)win()
   }else if(s.hold){
    const prev=points[s.hold-1],dx=nextPin[0]-prev[0],dy=nextPin[1]-prev[1]
    const u=clamp(((a.u-prev[0])*dx+(a.v-prev[1])*dy)/(dx*dx+dy*dy),0,1)
    if(Math.hypot(a.u-prev[0]-u*dx,a.v-prev[1]-u*dy)>.32){fault(3);s.hold=0}
   }
  }
 }else if(v===4){
  s.tx=(s.count%2?1:-1)*(.32+((j+s.count)%4)*.085)
  const velocity=Math.abs(a.x-s.x)/dt
  s.x=a.x
  if(a.shake>.62&&velocity>1.8)fault(4)
  s.near=Math.abs(s.x-s.tx)<.165
  s.ready=s.near&&s.signal&&supported&&velocity<1.1
  s.hold=clamp(s.hold+(s.ready?dt:-dt*.5),0,4)
  if(s.hold>3.25)win()
 }else{
  const seen=t%8>2
  // Judge a moment, not one twitch, and be gentler on the first job.
  s.calm+=(a.steady-s.calm)*(1-Math.exp(-dt*6))
  s.ready=!seen||s.calm>(j?.36:.3)&&a.shake<.35
  if(seen&&!s.ready)fault(4)
  if(seen&&s.ready&&supported&&s.signal)s.hold+=dt
  if(s.hold>=5.55)win()
 }
}
