export const routes=['Moon Pass','City Express','Lantern Harbour']
export const lengths=[4220,2980,2470]
export const clamp=(v:number,limit=1)=>Math.min(limit,Math.max(-limit,v))
export function heading(s:number,route:number){
  const d=s/[1,1.28,.86][route]
  return (.68*Math.sin((d-45)/86)+.41*Math.sin(d/47)+.19*Math.cos(d/29))*
    [1,.74,.79][route]*Math.min(1,Math.max(0,d/100))
}
export const bend=(s:number,r:number)=>clamp((heading(s+9,r)-heading(s-9,r))*2.7)
export function car(i=0){
  return {x:(i%2?2:-2),s:Math.floor(i/2)*8,v:0,lateral:0,steer:0,slip:0,load:0,
    slide:0,charge:0,drift:0,longest:0,top:0,points:0,boost:0,reserve:1,
    draft:false,impact:0,finish:0,near:0,rank:6,snap:0}
}
export type Car=ReturnType<typeof car>
export type Drive={wheel:number,gas:number,brake:boolean,push:boolean}
export function drive(c:Car,u:Drive,dt:number,curve:number,assist=.53){
  const {brake,push}=u,gas=Math.max(0,clamp(u.gas)),wheel=clamp(u.wheel*1.07)
  const turn=wheel*(.75+.25*Math.abs(wheel))
  c.snap=Math.max(Math.abs(turn-c.steer),c.snap-dt*1.7)
  c.steer+=(turn-c.steer)*(1-Math.exp(-dt*15))
  c.load+=(clamp(c.steer*c.v/30)-c.load)*(1-Math.exp(-dt*6))
  if(brake&&c.v>13&&Math.abs(c.steer)>.14&&!c.slide){
    c.slide=Math.sign(c.steer)
    c.slip=c.slide*(.26+.2*c.snap)
  }
  c.boost=Math.max(0,c.boost-dt)
  c.reserve=Math.min(1,c.reserve+dt*(.032+(c.draft?.06:0)))
  if(push&&c.reserve>=1){c.boost=2.3;c.reserve=0}
  if(c.slide){
    c.drift+=dt*c.v
    c.longest=Math.max(c.longest,c.drift)
    c.charge=Math.min(3,c.charge+dt*(1.18+Math.abs(c.load)))
    c.points+=dt*c.v*(1+c.charge)
    if(c.v<9||c.steer*c.slide<-.09||(!brake&&c.steer*c.slide<.105)){
      c.boost=Math.max(c.boost,Math.floor(c.charge)*.59)
      c.slide=c.charge=c.drift=0
    }
  }
  c.slip+=((c.slide?c.slide*.34+c.load*.43:c.load*.12)-c.slip)*(1-Math.exp(-dt*(c.slide?5:10)))
  const target=(c.boost?55:gas*(40+(c.draft?4:0)))-Math.abs(c.load)*2
  c.v=Math.max(0,c.v+dt*(brake&&!c.slide?-27:c.slide&&brake?-4:
    clamp((target-c.v)*1.35,c.boost?24:gas?13:7)))
  c.top=Math.max(c.top,c.v)
  // In the road frame, unbalanced cornering force carries the car outwards.
  const force=(c.steer*(c.slide?.72:1)-curve*(1-assist)*c.v/40)*c.v*.48
  c.lateral+=(force-c.lateral)*(1-Math.exp(-dt*(c.slide?3.8:6)))
  c.x+=dt*c.lateral
  c.impact=Math.max(0,c.impact-dt);c.near=Math.max(0,c.near-dt)
  if(Math.abs(c.x)>6){
    c.x=clamp(c.x,6)
    if(!c.impact){c.v*=.65;c.impact=.42}
    c.lateral=-Math.sign(c.x)*3
    c.charge=c.slide=c.drift=0
  }
  c.s+=dt*c.v*(1-.1*Math.abs(c.slip))
}
// Rival throttle on a straight, slowest first, and a small correction per course.
const paces=[.92,.95,.98,1,.98],tempo=[.025,-.02,.005]
export function race(cars:Car[],controls:Drive[],route:number,time:number,dt:number){
  const lead=Math.max(...cars.slice(0,controls.length).map(c=>c.s))
  for(const [i,c] of cars.entries()){
    if(c.finish)continue
    c.draft=cars.some(o=>!o.finish&&o.s>c.s+3&&o.s<c.s+18&&Math.abs(o.x-c.x)<1.55)
    const curve=bend(c.s,route),difficulty=c.s/lengths[route]
    // A wide sweeper, a rail hugger, a late apex cutter, a drafter and a sprinter.
    const lane=i===1?3*Math.sin(time*.72):i===2?-3.6:i===3?bend(c.s+24,route)*4:
      i===4?cars.find(o=>o.s>c.s+6&&o.s<c.s+30)?.x??1.8:-1.6*Math.cos(time)
    const pace=paces[i-1]+tempo[route]+clamp((lead-c.s)/140)*.03+.034*difficulty
    const cpu={wheel:clamp((lane-c.x)*.16+curve*.58-c.lateral*.025),
      gas:pace-.03*Math.abs(curve),brake:false,push:i>2&&c.v>31&&Math.abs(curve)<.23}
    drive(c,controls[i]??cpu,dt,curve,.66-.28*difficulty)
    if(c.s>=lengths[route])c.finish=time
  }
  for(const [i,c] of cars.entries()){
    c.rank=1+cars.filter(o=>o.finish?(!c.finish||o.finish<c.finish):!c.finish&&o.s>c.s).length
    for(const o of cars.slice(i+1)){
      const dx=c.x-o.x,ds=c.s-o.s
      if(c.finish||o.finish||Math.abs(ds)>3.89||Math.abs(dx)>3.57)continue
      if(Math.abs(dx)<2.62){
        const dir=dx>0?1:-1
        for(const [a,d] of [[c,dir],[o,-dir]] as const){
          a.lateral=d*4;a.x=clamp(a.x+d*(2.64-Math.abs(dx))*.5,6)
          if(!a.impact){a.impact=.42;a.v*=.94}
        }
      }else if(Math.abs(ds)<.52){
        for(const a of [c,o])if(!a.near){a.points+=150;a.near=1.8}
      }
    }
  }
}
