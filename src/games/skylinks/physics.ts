import {clamp} from './swing.ts'
export const holes=[
  {name:'Glasshouse',length:26,x:2,tip:'Carry the glass'},
  {name:'High Wire',length:33,x:-3,tip:'Land on the crane'},
  {name:'Ad Break',length:29,x:0,tip:'Bank off the right wall'},
  {name:'The Local',length:38,x:3,tip:'Catch the flatcar'},
  {name:'Down the Drain',length:30,x:0,tip:'Feed the funnel'},
  {name:'Wash Day',length:32,x:-4,tip:'The net kills speed'},
  {name:'Overtime',length:35,x:0,tip:'Cross on the minute hand'},
  {name:'The Collection',length:29,x:-2,tip:'Roll off the dome'},
  {name:'Pier Nine',length:48,x:1,tip:'Ride the stairs'}
]
export const clubs=['Putter','Wedge','Iron','Driver']
export const ranges=[11,19,32,46]
export const train=(t:number)=>Math.sin(t*1.35)*5
export const hand=(t:number)=>Math.sin(t*.8)*1.2
export const green=(i:number)=>i===8?-10:0
export function daily(date:string){
  let seed=11
  for(const c of date)seed=(seed*31+c.charCodeAt(0))>>>0
  return {hole:seed%9,wind:(seed%101-50)/75}
}
export function floor(i:number,x:number,z:number,t:number){
  const {length:l,x:cx}=holes[i],d=z-l/2
  if(z>=-4&&z<8&&Math.abs(x)<6)return 0
  if(z>l-9&&z<l+6&&Math.abs(x-cx)<8){
    const r=Math.hypot(x-cx,z-l)
    return green(i)+(i===4?.043*Math.min(6,r)**2-.9:.017*(x-cx))
  }
  if(i===3)return Math.abs(x-train(t))<3&&Math.abs(d)<6?0:-50
  if(i===6)return Math.abs(x*Math.cos(hand(t))-d*Math.sin(hand(t)))<1.22&&Math.hypot(x,d)<11?0:-50
  if(i===8)return Math.abs(x)<5&&z>=8&&z<=l-9?-.5*Math.ceil((z-8)*20/(l-17)):-50
  if(i===7)return Math.hypot(x,d)<7?Math.sqrt(49-x*x-d*d)*.59-1:-50
  if(i===5&&Math.abs(d)<5&&Math.abs(x)<6)return -1.6+.038*(x*x+d*d)
  if(i===2&&z>=8&&z<=l-9&&Math.abs(x)<6)return 0
  if(Math.abs(d)<4&&Math.abs(x)<(i===1?3:5))return 0
  return -50
}
export function start(){return {x:0,y:0,z:0,vx:0,vy:0,vz:0,spin:0,rolling:true,sunk:false,lip:false}}
export type Ball=ReturnType<typeof start>
export function distance(b:Ball,i:number){return Math.hypot(holes[i].x-b.x,holes[i].length-b.z)}
// The line a shot starts on. Straight at the flag, except where the billboard stands in the way:
// there it passes the open right side, which is playable but leaves more to do than the bank shot.
export function bearing(b:{x:number,z:number},i:number){
  if(i===2&&b.z<13)return Math.atan2(2.9-b.x,Math.max(4,13-b.z))
  return Math.atan2(holes[i].x-b.x,holes[i].length-b.z)
}
export function choose(d:number){return d<8?0:d<16?1:d<29?2:3}
// The club handed over on each tee. Over a gap or past the billboard, 60 and 100 percent swings carry from the front to the back of the green.
export const tees:[number,number?,number?][]=[[2],[3,.76,1.02],[3,.6,.9],[3,.92,1.14],[3,.71,.98],[3,.74,1],[3,.83,1.07],[2],[2]]
export function carry(i:number,club:number,power:number,onTee:boolean){
  const [pick,low,high]=tees[i]
  if(!onTee||club!==pick||!low||!high)return power
  return power<.6?power*low/.6:low+(power-.6)/.4*(high-low)
}
export function strike(b:Ball,club:number,aim:number,power:number,face:number){
  const speed=club?Math.sqrt(18*ranges[club]*power*.69/Math.sin([0,1.48,1.1,.86][club])):Math.sqrt(2*4.1*ranges[0]*power)
  const a=[0,.74,.55,.43][club],v=speed*Math.cos(a)
  b.spin=face;b.vx=Math.sin(aim+face*.035)*v;b.vz=Math.cos(aim+face*.035)*v
  b.vy=speed*Math.sin(a);b.rolling=!club;b.lip=false
}
export function move(b:Ball,i:number,t:number,dt:number,wind:number){
  let bounce=0
  const h=dt/4,{length:l,x:cx}=holes[i]
  for(let k=0;k<4;k++){
    if(b.sunk)return {bounce,stop:true}
    if(i===3&&b.rolling&&Math.abs(b.z-l/2)<6)b.x+=6.75*Math.cos(t*1.35)*h
    const prev=b.z,old=b.y
    if(!b.rolling){
      b.vy-=18*h;b.vx+=(wind+b.spin*b.vz*.16)*h
    }
    b.x+=b.vx*h;b.z+=b.vz*h;b.y+=b.vy*h
    if(i===2&&b.y<6&&b.y>-.5&&b.z>8&&b.z<20){
      if(b.x>5.55&&b.vx>0){b.vx*=-.87;bounce=4}
      if(prev<13&&b.z>=13&&b.x<1.8){b.vz*=-.45;bounce=5}
    }
    const g=floor(i,b.x,b.z,t)
    if(b.y<green(i)-5||b.z>l+9||b.z< -6||Math.abs(b.x)>17)return {bounce,lost:true,stop:true}
    if(b.y<=g+.05&&old>=g-.58&&b.vy<=0){
      const net=i===5&&Math.abs(b.z-l/2)<5
      if(!b.rolling){
        bounce=Math.max(bounce,-b.vy)
        const keep=net?.35:b.z>l-9&&b.vy<-6?.3:.68
        b.vy*=(net?-.07:-.29)
        b.vx*=keep;b.vz*=keep
        b.rolling=b.vy<1.15
      }
      b.y=g
      if(b.rolling){
        b.vy=0
        for(const axis of ['x','z'] as const){
          const slope=(floor(i,b.x+(axis==='x'?.05:0),b.z+(axis==='z'?.05:0),t)-g)/.05
          if(Math.abs(slope)<1.6)b[axis==='x'?'vx':'vz']-=slope*12*h
        }
        const speed=Math.hypot(b.vx,b.vz),d=distance(b,i)
        if(d<.45){
          if(speed<3.65||d<.2&&speed<5.1){b.sunk=true;b.x=cx;b.z=l;b.y=g-.19;return {bounce,stop:true}}
          if(!b.lip){
            b.lip=true;b.rolling=false;b.vy=1.48
            const sign=(b.x-cx)*b.vz>(b.z-l)*b.vx?1:-1
            ;[b.vx,b.vz]=[.6*b.vx+sign*.41*b.vz,.6*b.vz-sign*.41*b.vx]
          }
        }
        const friction=net?9:i===8&&b.z<l-9?1.1:b.z<l-9?5.7:4.1
        if(speed<.09)return {bounce,stop:true}
        const drag=Math.max(0,1-h*friction/speed)
        b.vx*=drag;b.vz*=drag
      }
    }else b.rolling=false
  }
  return {bounce,stop:false}
}
