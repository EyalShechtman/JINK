import {truck,drive,collide,type Input} from './drive.ts'
export const modes=['Last Truck Standing','Crown','Paint the Roof']
export const goals=['Stay on the roof','Hold the crown','Claim the most tiles']
export const items=['Air horn','Soap','Anvil','Popcorn','Spring','Paint bomb']
export const missions=['Dash 3 times','Hop 4 times','Grab 2 crates','Dodge a fall for 30s']
export const size=2.4
export const spots=Array.from({length:63},(_,i)=>({x:(i%9-4)*size,z:(Math.floor(i/9)-3)*size}))
export function tile(x:number,z:number){
  const i=Math.floor(x/size+4.5),j=Math.floor(z/size+3.5)
  return i<0||i>=9||j<0||j>=7?-1:i+j*9
}
function racer(i:number,n:number){
  return {...truck(i,n),i,score:0,points:0,ram:0,hops:0,boxes:0,alive:0,falls:0,item:-1,flash:0,slip:0,
    heavy:0,fall:0,bird:false,hit:-1,tag:0,mission:i%4,bonus:false,}
}
export type Racer=ReturnType<typeof racer>
export function arena(humans:number,random:()=>number){
  const n=Math.max(humans,4),cars=Array.from({length:n},(_,i)=>racer(i,n))
  const panels=spots.map(()=>({paint:-1,fall:0,warn:0}))
  const crates=[11,15,47,51].map(id=>({id,wait:0}))
  const drops:{x:number,z:number,time:number,by:number}[]=[]
  let phase='practice',mode=0,time=0,wear=0,hat=-1,hold=0,winner=0,kick=0
  let ramps=[21,41],spray=10,tanker=52
  function reset(){
    time=65;phase='race';wear=5;hat=-1;hold=0
    ramps=[[21,41],[29,33],[12,50]][mode];spray=[10,16,46][mode];tanker=[52,46,16][mode]
    drops.length=0
    panels.forEach(p=>Object.assign(p,{paint:-1,fall:0,warn:0}))
    crates.forEach(c=>c.wait=0)
    cars.forEach((t,i)=>Object.assign(t,racer(i,n),{score:t.score,mission:(mode+i)%4}))
  }
  function finish(){
    const order=[...cars].sort((a,b)=>b.points-a.points||b.ram-a.ram||a.falls-b.falls)
    winner=order[0].i
    order.forEach((t,i)=>t.score+=[5,3,2,1][i]||0)
    phase=mode===2?'done':'break';time=4
  }
  const lapse=cars.map(()=>0)
  function ai(t:Racer):Input{
    const targets=cars.filter(c=>c!==t&&!c.fall&&!c.bird)
    const dist=(c:{x:number,z:number})=>Math.hypot(c.x-t.x,c.z-t.z)
    const predicted=tile(t.x+t.vx*.38,t.z+t.vz*.38)
    const danger=predicted<0||panels[predicted].fall||panels[predicted].warn
    // Computer drivers mostly drive on into danger, and only now and then catch it in time.
    if(danger&&lapse[t.i]<=0&&random()<.6)lapse[t.i]=2
    lapse[t.i]-=1/60
    const edge=danger&&lapse[t.i]<=0
    let goal=targets.sort((a,b)=>dist(a)-dist(b))[0] as {x:number,z:number}|undefined
    if(!mode&&goal&&dist(goal)<1.8){
      const angle=t.i*1.6+time*.75
      goal={x:Math.cos(angle)*6,z:Math.sin(angle)*4}
    }
    if(mode===1)goal=hat<0?spots[31]:hat===t.i?spots[31+Math.round(2*Math.sin(time))]:cars[hat]
    if(mode===2)goal=spots.filter((_,i)=>panels[i].paint!==t.i&&!panels[i].fall).sort((a,b)=>dist(a)-dist(b))[0]
    if(!goal||edge)goal=spots[31]
    const d=Math.max(.3,dist(goal))
    // They drive at less than full stick, and ease off again when they hunt the crown.
    const m=mode===1?.48:.8
    return {x:m*(goal.x-t.x)/d,z:m*(goal.z-t.z)/d,dash:!edge&&d>2&&d<5&&random()<(mode===1?.006:.018),hop:!!edge&&random()<.02,brake:false}
  }
  function paint(t:Racer,r:number){
    for(const [i,s] of spots.entries())if(Math.hypot(s.x-t.x,s.z-t.z)<r&&!panels[i].fall)panels[i].paint=t.i
  }
  function use(t:Racer){
    const item=t.item;t.item=-1;t.flash=.3
    if(item===2)t.heavy=5
    if(item===4)t.vy=11
    if(item===5){if(mode===2)paint(t,5);for(const b of cars)if(b!==t&&Math.hypot(b.x-t.x,b.z-t.z)<5)b.slip=.85}
    if(item===1)drops.push({x:t.x,z:t.z,by:t.i,time:7})
    if(item===0||item===3)for(const b of cars){
      const dx=b.x-t.x,dz=b.z-t.z,d=Math.hypot(dx,dz)
      if(d>0&&d<5){
        if(item===0){b.vx+=14*dx/d;b.vz+=14*dz/d}
        else{b.vy=10;b.spin=12}
        b.hit=t.i;b.tag=2
      }
    }
  }
  function step(dt:number,inputs:Input[]){
    if(phase==='done')return
    if(phase==='break'){if((time-=dt)<=0){mode++;reset()}return}
    if(phase==='practice'){
      if(time>0||inputs.some(c=>c.dash||c.hop||Math.hypot(c.x,c.z)>.25))time+=dt
      if(time>2.6)reset()
    }else{
      time-=dt
      if((wear-=dt)<=0){
        const edge=panels.map((p,i)=>({p,i,rank:Math.max(Math.abs(i%9-4)/4,Math.abs(Math.floor(i/9)-3)/3)+random()*.19}))
          .filter(({p,i})=>!p.fall&&!p.warn&&i!==31).sort((a,b)=>b.rank-a.rank)
        for(const {p} of edge.slice(0,mode===0?3:1))p.warn=2
        wear=mode===0?3.35:4.5
      }
    }
    hold-=dt;kick=Math.max(0,kick-dt)
    for(const p of panels){
      if(p.warn>0&&(p.warn-=dt)<=0){p.fall=.01;p.paint=-1}
      if(p.fall)p.fall=Math.min(3,p.fall+dt)
    }
    crates.forEach(c=>c.wait=Math.max(0,c.wait-dt))
    for(let i=drops.length-1;i>=0;i--)if((drops[i].time-=dt)<=0)drops.splice(i,1)
    for(const t of cars){
      const c=inputs[t.i]||(phase==='practice'?{x:0,z:0,dash:false,hop:false,brake:false}:ai(t))
      if(t.fall){
        if((t.fall-=dt)<=0){
          Object.assign(t,truck(t.i,n),{fall:0,bird:mode===0&&phase==='race',x:0,z:0,y:3,tag:0,flash:.6})
        }
        continue
      }
      if(t.bird){
        t.x=Math.max(-10,Math.min(10,t.x+c.x*dt*9));t.z=Math.max(-8,Math.min(8,t.z+c.z*dt*9))
        t.cool=Math.max(0,t.cool-dt)
        if((c.dash||c.hop)&&!t.cool){drops.push({x:t.x,z:t.z,by:t.i,time:5});t.cool=1.5}
        continue
      }
      t.alive+=dt;t.tag-=dt;t.flash=Math.max(0,t.flash-dt);t.heavy-=dt;t.slip-=dt
      t.mass=(1+t.i%3*.1)*(t.heavy>0?2.8:1)
      if(c.dash&&!t.cool&&t.item>=0)use(t)
      if(c.hop&&!t.y)t.hops++
      const old=t.boost
      drive(t,t.slip>0?{...c,brake:true}:c,dt)
      if(t.boost>old)t.ram++
      const id=tile(t.x,t.z)
      if(id<0||panels[id].fall){
        if(!t.y){
          t.fall=1.15;t.falls++;t.flash=.34;t.item=-1
          if(t.tag>0&&t.hit!==-1)cars[t.hit].points+=mode===0?2:0
          if(hat===t.i)hat=-1
        }
        continue
      }
      if(!t.y){
        if(ramps.includes(id)&&Math.hypot(t.vx,t.vz)>4)t.vy=6.4
        if(id===spray&&Math.sin(time*2)>.35)t.slip=.23
        if(id===tanker){if(mode===2)paint(t,3);else t.cool=0}
        if(mode===2)panels[id].paint=t.i
        if(mode===1&&hat<0&&id===31)hat=t.i
        for(const box of crates)if(!box.wait&&box.id===id&&t.item<0){
          box.wait=6;t.item=Math.floor(random()*items.length);t.boxes++;t.flash=.32
        }
        for(const d of drops)if(t.i!==d.by&&Math.hypot(t.x-d.x,t.z-d.z)<1.1){t.slip=.65;d.time=0}
      }
      if(mode===0)t.points+=dt
      if(mode===1&&hat===t.i)t.points+=dt
      if(!t.bonus&&[t.ram>=3,t.hops>=4,t.boxes>=2,t.alive>=30&&!t.falls][t.mission]){
        t.bonus=true;t.score++
      }
    }
    for(const a of cars)for(const b of cars){
      if(a.i>=b.i||a.fall||b.fall||a.bird||b.bird)continue
      const force=collide(a,b)
      if(force>3){
        kick=Math.min(.23,force*.017);a.flash=b.flash=.21
        a.hit=b.i;b.hit=a.i;a.tag=b.tag=1.8
        if(mode===1&&hold<=0&&(hat===a.i||hat===b.i)){hat=hat===a.i?b.i:a.i;hold=.85}
      }
    }
    if(mode===2)for(const t of cars)t.points=panels.filter(p=>p.paint===t.i).length
    const alive=cars.filter(t=>!t.bird&&!t.fall)
    if(phase==='race'&&(time<=0||(!mode&&alive.length<=1))){
      if(!mode&&alive.length===1)alive[0].points+=80
      finish()
    }
  }
  return {cars,panels,crates,drops,step,get state(){return {phase,mode,time,hat,winner,kick,ramps,spray,tanker}}}
}
export type Arena=ReturnType<typeof arena>
