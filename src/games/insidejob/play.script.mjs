import assert from 'node:assert/strict'
import {path,jobs} from './rules.ts'
const probe=host=>host.evaluate(()=>window.arcade.session.game.probe())
export default async function play({host,phones,n,shot,touch,wait,pair,sample,command,noSensors}){
 const skip=dt=>host.evaluate(dt=>window.arcade.session.advance(dt),dt)
 const press=async(i,id='action')=>{
  await touch(i,id,.5,.5,'pointerdown');await wait(42);await touch(i,id,.5,.5,'pointerup');await wait(68)
 }
 const drag=async(i,x,y=0)=>{
  await touch(i,'trace',.5+x/2,.5+y/2,'pointerdown')
  await touch(i,'trace',.5+x/2,.5+y/2,'pointerup')
 }
 const pose=(i,x,y=0)=>noSensors?drag(i,x,y):sample(i,{gamma:Math.round(30*x),beta:Math.round(30*y)})
 if(noSensors){await skip(2.5);await wait(250)}
 await shot('tutorial')
 if(!n){
  for(let stage=0;stage<7;stage++){
   const result=await host.evaluate(({stage,targets,paths})=>{
    const {game,advance}=window.arcade.session
    const fire=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code}))
    const pointer=(type,x=0,y=0)=>window.dispatchEvent(new PointerEvent(type,{clientX:(795+x*284)/1600*innerWidth,clientY:(431+y*284)/900*innerHeight}))
    let was=false,x=0,y=0
    for(let j=0;j<4000;j++){
     const s=game.probe()
     if(s.stage!==stage)break
     const keys=[],v=s.v
     if(v===0){
      const delta=targets[s.count]-s.angle
      if(Math.abs(delta)>.2)keys.push(delta>0?'ArrowRight':'ArrowLeft')
      else if(!s.pop)keys.push('Space')
     }
     if(v===1||v===2||v===4){
      const dx=v===1?s.tx-s.x-s.vx*.19-x:s.tx-x,dy=s.ty-s.y-s.vy*.19-y
      if(Math.abs(dx)>.012){keys.push(dx>0?'ArrowRight':'ArrowLeft');x+=Math.sign(dx)*.016}
      if(v===1&&Math.abs(dy)>.012){keys.push(dy>0?'ArrowDown':'ArrowUp');y+=Math.sign(dy)*.016}
      if(v===2&&s.hold>.46)keys.push('Space')
     }
     if(v===3){
      if(!was)pointer('pointerdown')
      was=true;pointer('pointermove',...paths[s.count][s.hold])
     }
     for(const key of keys)fire('keydown',key)
     advance(1/60,false)
     for(const key of keys)fire('keyup',key)
    }
    if(was)pointer('pointerup')
    advance(.017);return game.probe()
   },{stage,targets:jobs[0].gates,paths:Array.from({length:5},(_,i)=>path(0,i))})
   assert.equal(result.stage,stage+1,JSON.stringify(result))
   if(stage===0||stage===5||stage===6)await shot(['balance','getaway','paper'][stage===0?0:stage-4])
  }
  await skip(9);await shot('results');return
 }
 let prev=-1,cover=-1,pump=-1,pumping=false
 const taken=new Set()
 for(let iter=0;iter<660;iter++){
  const s=await probe(host),i=s.stage%n,j=(i+1)%n
  if(s.failed)throw Error('Alarm '+JSON.stringify(s))
  if(prev!==s.stage){
   console.log('Stage',s.stage,'at',Math.floor(s.total),'alarm',Math.floor(s.alarm))
   if(cover>=0)await touch(cover,'action',.5,.5,'pointerup')
   if(pumping)await touch(pump,'action',.5,.5,'pointerup')
   pumping=false;pump=(i+3)%n
   cover=s.v>0&&s.v<6&&n>1?j:-1
   if(cover>=0)await touch(cover,'action',.5,.5,'pointerdown')
   prev=s.stage
   if(s.v===1&&command==='check'){
    await pair(0,true);await host.click('#overlay button:enabled');await wait(350)
    if(cover>=0)await touch(cover,'action',.5,.5,'pointerdown')
   }
  }
  if(s.v===7){await wait(380);await shot('paper');await skip(9);break}
  if(s.v===6){await shot('getaway');await skip(6.12);continue}
  if(n>2)await pose((i+2)%n,.42*Math.sin((s.age+.28)*.56+s.job))
  if(n>3&&(pumping?s.pressure>.62:s.pressure<.35)){
   pumping=!pumping;await touch(pump,'action',.5,.5,pumping?'pointerdown':'pointerup')
  }
  if(s.v===0){
   const target=jobs[s.job].gates[s.count]
   const angle=s.angle+Math.max(-3,Math.min(3,target-s.angle))
   if(noSensors)await drag(i,angle/7)
   else await sample(i,{alpha:-Math.round(15*angle)})
   await wait(102)
   await skip(.18)
   const now=await probe(host)
   if(now.near&&now.lamp&&now.pump){
    if(!taken.has(0)){await shot('dial');taken.add(0)}
    await press(n===1?i:j)
   }
  }
  if(s.v===1){
   await pose(i,.26*Math.sin((s.age+.22)*.91)-s.x-.21*s.vx,.23*Math.cos((s.age+.22)*.75)-s.y-.21*s.vy)
   await wait(66);await skip(.39)
  }
  if(s.v===2||s.v===4){
   await pose(i,s.tx);await wait(82);await skip(.46)
   if(s.v===2&&(await probe(host)).hold>.45)await press(i)
  }
  if(s.v===3){
   const pts=path(s.job,s.count),[x,y]=pts[s.hold]
   if(s.pop>0){await skip(.35);continue}
   await touch(i,'trace',.5+x/2,.5+y/2,s.hold?'pointermove':'pointerdown')
   await wait(78)
   if((await probe(host)).count!==s.count)await touch(i,'trace',.5,.5,'pointerup')
   await skip(.12)
  }
  if(s.v===5){await wait(52);await skip(.64)}
  if(s.v>0&&!taken.has(s.v)&&s.age>1){
   taken.add(s.v);await shot(['dial','balance','picks','wires','lasers','guard'][s.v])
   if(s.v===2&&n===1){
    await phones[0].setViewportSize({width:844,height:390});await wait(160);await shot('wide')
    await phones[0].setViewportSize({width:390,height:844})
   }
  }
 }
 const s=await probe(host)
 assert.equal(s.stage,7,JSON.stringify(s))
 await host.waitForSelector('#overlay')
 await Promise.all(phones.map(p=>p.waitForSelector('[data-id=again]')))
 await shot('results')
}

export async function frame({host,n,sample,touch,wait},i){
 if(!n||i%3)return
 const s=await probe(host)
 if(n>2)await sample((s.stage+2)%n,{gamma:13*Math.sin(s.age*.56)})
 if(n>3&&i%120===0)await touch((s.stage+3)%n,'action',.5,.5,i%480?'pointerup':'pointerdown')
 if(s.v===0){
  const target=jobs[s.job].gates[s.count],lead=n>1?1:0
  if(s.near&&s.ready&&s.pop===0&&i%60===0){
   await touch(lead,'action',.5,.5,'pointerdown')
   await wait(40);await touch(lead,'action',.5,.5,'pointerup')
  }else if(!s.near)await sample(0,{alpha:-15*(s.angle+Math.sign(target-s.angle)*Math.min(.18,Math.abs(target-s.angle)))})
 }else if(s.v===1){
  if(n>1)await touch(2%n,'action',.5,.5,'pointerdown')
  await sample(1%n,{gamma:30*(s.tx-s.x),beta:30*(s.ty-s.y)})
 }
}
