export const modes=['Post Run','Ring Race','Free Glide']
export const clamp=(v:number,m=1)=>Math.max(-m,Math.min(v,m))
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
export type Point={x:number,y:number,z:number}
export type Controls={bank:number,nose:number,tuck:boolean,flap:boolean}
export function plane(i=0){
  return {x:i?2:-2,y:42,z:0,v:17,bank:0,nose:0,heading:0,vertical:0,stall:false,flap:0,
    impact:0,lift:0,whoosh:1,peak:1,points:0,mail:0,gold:0,ring:0,done:0,landed:false,seen:new Set<number>()}
}
export type Plane=ReturnType<typeof plane>
export function fly(p:Plane,u:Controls,dt:number,lift=0){
  p.bank=clamp(u.bank,1);p.nose=clamp(u.nose,.85)
  p.flap=Math.max(0,p.flap-dt);p.impact=Math.max(0,p.impact-dt)
  if(u.flap&&!p.flap){p.flap=1.28;p.v=Math.sqrt(p.v*p.v+138)}
  p.heading=wrap(p.heading+dt*Math.sin(p.bank)*1.74*(p.stall?.6:1))
  const flap=Math.max(0,p.flap-.78)*17
  // Exchange specific kinetic energy for altitude. Rising air supplies external work.
  const slope=clamp((u.tuck?-.68:p.nose)-.044,.8)
  const glide=p.v*Math.sin(slope),stall=clamp((10-p.v)/4)
  p.stall=p.v<8.8
  const climb=glide>0?glide*(1-Math.max(0,stall)):glide
  const air=lift+flap
  p.vertical=climb-Math.max(0,stall)*5.6+air
  p.lift=lift
  p.y+=p.vertical*dt
  const drag=.0026*p.v*p.v*(1+p.bank*p.bank*.44)*(u.tuck?.7:1)
  p.v=Math.min(38,Math.sqrt(Math.max(16,p.v*p.v-2*dt*(9.81*(p.vertical-air)+drag*p.v))))
  const advance=p.v*Math.cos(slope)*dt
  p.x+=Math.sin(p.heading)*advance;p.z-=Math.cos(p.heading)*advance
}
export type Block=Point&{w:number,d:number,garden:boolean}
export const blocks:Block[]=[],boxes:Point[]=[],letters:Point[]=[],thermals:Point[]=[]
for(let j=-2;j<=18;j++)for(const side of [-1,1])for(let k=0;k<5;k++){
  const x=side*(39+k*50),z=-50*j
  const garden=k===0&&j>=1&&j<=13&&j%2===1&&side===(j%4===1?1:-1)
  const y=garden?34-(j%7)*2:k===0?14+12*Math.sin(j*1.7+side):20+Math.abs(Math.sin(j*37+side*k*13))*65
  blocks.push({x,y,z,w:14+k%3,d:16,garden})
  if(garden)boxes.push({x,y:y+4,z})
  if(k===1&&j>0&&j%4===0&&side===1)letters.push({x:x-22,z,y:36+j*1.8})
  if(k===0&&j%3===1)thermals.push({x:side*13,z:z-15,y:0})
}
// Per second left on the clock. Loitering to skim earns at most 56 a second, but arriving at a mailbox
// with full whoosh earns up to 2,000 more, so a daring flight can beat a slightly quicker plain one.
const early=(time:number)=>Math.max(0,180-time)*60
export const landing={x:0,y:12,z:-780}
export const rings=Array.from({length:18},(_,i)=>({x:Math.sin(i*.95)*11,y:39-i*1.4+Math.sin(i*1.35)*4,z:-38-i*40}))
export const distance=(p:Point,q:Point)=>Math.hypot(p.x-q.x,p.z-q.z)
export const range=(p:Point,q:Point)=>Math.hypot(distance(p,q),p.y-q.y)
export function target(p:Plane,mode:number){
  if(mode===1)return rings[p.ring]
  if(mode===2||p.mail===boxes.length)return landing
  return boxes.filter((_,i)=>!p.seen.has(i)).sort((a,b)=>range(a,p)-range(b,p))[0]
}
export function journey(p:Plane,u:Controls,dt:number,mode:number,time:number){
  if(p.done)return
  const warm=thermals.some(t=>distance(t,p)<8)
  const ribbon=Math.abs(p.x)<10&&p.z< -115&&p.z> -250&&Math.abs(p.y-32)<9
  const lift=p.y>86?-10:((warm?9:0)+(ribbon?2:0))
  if(ribbon)p.v=Math.min(35,p.v+dt*7)
  const before={x:p.x,y:p.y,z:p.z}
  fly(p,u,dt,lift)
  // A blocked descent cannot keep paying out dive speed at water or roof level.
  const airborne=p.y
  let clearance=p.y
  for(const b of blocks){
    const dx=Math.abs(p.x-b.x)-b.w,dz=Math.abs(p.z-b.z)-b.d
    if(dx>6||dz>6)continue
    clearance=Math.min(clearance,Math.max(dx,dz,p.y-b.y))
    if(dx>.6||dz>.6||p.y>b.y+.65)continue
    if(before.y>b.y+.58||b.y-p.y<1.8){p.y=b.y+.7;continue}
    if(dx>dz){p.x=b.x+Math.sign(p.x-b.x)*(b.w+.8);p.heading=-p.heading}
    else{p.z=b.z+Math.sign(p.z-b.z)*(b.d+.8);p.heading=wrap(Math.PI-p.heading)}
    if(!p.impact){p.v*=.82;p.impact=.6}
  }
  if(p.y<1){p.y=1;p.impact=.3}
  if(p.y>airborne){
    p.v=Math.sqrt(Math.max(16,p.v*p.v-19.62*(p.y-airborne)))
    p.vertical=0
  }
  if(Math.abs(p.x)>242||p.z>115||p.z< -910){
    p.heading=Math.atan2(-p.x,p.z+360);p.impact=.3
    p.x=clamp(p.x,242);p.z=Math.min(115,Math.max(-910,p.z))
  }
  p.whoosh=Math.min(5,Math.max(1,p.whoosh+dt*(clearance<5&&p.v>12?1.3:-.63)))
  p.peak=Math.max(p.peak,p.whoosh)
  p.points+=dt*(p.whoosh-1)*14
  letters.forEach((a,i)=>{
    if(!p.seen.has(i+100)&&range(p,a)<7){p.seen.add(i+100);p.gold++;p.points+=1000}
  })
  if(mode===1){
    if(range(p,rings[p.ring])<8.5){
      p.ring++;p.points+=250*p.whoosh;p.v=Math.min(36,p.v+2)
      if(p.ring===rings.length){p.done=time;p.points+=early(time)}
    }
  }else{
    if(!mode)boxes.forEach((a,i)=>{
      if(!p.seen.has(i)&&range(p,a)<12){p.seen.add(i);p.mail++;p.points+=500*p.whoosh}
    })
    if(distance(p,landing)<16&&p.y<=landing.y+2){
      p.y=landing.y+1
      if(mode===2||p.mail===boxes.length){
        p.landed=true;p.done=time;p.points+=1800+(mode===2?0:early(time))
      }
    }
  }
}
