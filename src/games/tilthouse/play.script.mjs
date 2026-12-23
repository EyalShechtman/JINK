import {board} from './physics.ts'
import assert from 'node:assert/strict'
export default async function play({host,n,shot,wait,sample,command,pair,phones,tap,touch,noSensors}){
  if(command==='tour'){
    console.log('expected',ends)
    for(let i=0;i<route.length;i+=6){
      await steer({host,sample},i)
      await host.evaluate(n=>window.arcade.session.advance(n/60),Math.min(6,route.length-i))
      if(i%180===0){
        console.log(i,await host.evaluate(()=>{const l=window.arcade.session.game.lanes[0];return [l.level,l.position.time]}))
        await shot('tour'+i)
      }
    }
    await host.waitForSelector('#podium canvas')
    await shot('victory')
    assert.match(await host.innerText('#overlay'),/6 floors/)
    return
  }
  await shot('tutorial')
  if(noSensors){
    await phones[0].waitForSelector('[data-id=substitute]')
    await touch(0,'substitute',.95,.45)
    await host.waitForFunction(()=>window.arcade.session.game.lanes[0].position.x>-3.8)
    await shot('fallback')
    await touch(0,'substitute',.95,.45,'pointerup')
    return
  }
  if(n){
    await sample(0,{gamma:20,beta:-8})
    await host.waitForFunction(()=>window.arcade.session.game.lanes[0].position.x>-3.8)
  }else await host.keyboard.down('ArrowRight')
  await wait(420)
  await shot('roll')
  if(n===1){
    const style=await host.addStyleTag({content:'#stage>*:not(canvas),#pause{visibility:hidden}'})
    await shot('poster')
    await style.evaluate(s=>s.remove())
  }
  if(command==='check'&&n){
    await pair(0,true)
    await host.waitForSelector('#overlay')
    await tap(0,'pauseGame')
    await host.waitForSelector('#overlay',{state:'detached'})
    assert.equal(await host.evaluate(()=>window.arcade.session.ctx.players[0].seat),1)
    await phones[0].waitForSelector('[data-id=brake]')
    await sample(0,{gamma:25})
    await host.waitForFunction(()=>window.arcade.session.ctx.players[0].input.roll>.1)
    await host.evaluate(()=>window.arcade.session.advance(181,false))
    await host.locator('#overlay.results').waitFor()
    await shot('results')
    await tap(0,'again')
    await phones[0].waitForSelector('[data-id=brake]')
  }
}
const paths=[
  [[-.4,1],[-.4,-1.35],[4.23,-2.24]],
  [[-4,-2.2],[0,-2.2],[0,1.4],[2.45,1.4],[2.45,-2.24],[4.23,-2.24]],
  [[-.9,1.1],[-.45,-.6],[-.45,-2.55],[4.23,-2.24]],
  [[-4,-1.7],[-1.8,-1.7],[-1.8,2.6],[3,2.6],[4.23,2],[4.23,-2.24]],
  [[-2.45,1.1],[-2.45,-2.4],[-.5,-2.4],[-.5,1],[2.5,1],[2.5,-2.24],[4.23,-2.24]],
  [[-4,-2.25],[-1.9,-2.25],[-1.9,2],[-.12,2],[-.12,-2.25],[4.23,-2.24]]
]
// Preflight the same steering trace with the physics model. Playback goes through real pad pages.
const route=[],ends=[]
let roll=0,pitch=0
function tilt({beta,gamma}){
  const rad=Math.PI/180,round=v=>Math.round(v*10000)/10000
  roll+=(round(Math.asin(Math.sin(gamma*rad)*Math.cos(beta*rad)))-roll)*(1-Math.exp(-.4))
  pitch+=(round(beta*rad)-pitch)*(1-Math.exp(-.4))
}
for(const [level,path] of paths.entries()){
  const b=board(level)
  let point=0
  while(b.position.time<30){
    const {x,z,vx,vz}=b.position
    if(route.length%6===0){
      let [a,c]=path[point]
      if(point<path.length-1&&Math.hypot(x-a,z-c)<.46)[a,c]=path[++point]
      const drive=(d,v)=>Math.round(Math.max(-26,Math.min(26,50*d-14*v)))
      route.push({beta:drive(c-z,vz),gamma:drive(a-x,vx)})
    }else route.push(route.at(-1))
    tilt(route.at(-1))
    if(b.step(1/60,roll,pitch,false).clear){
      ends.push(route.length)
      for(let i=0;i<49;i++){route.push(route.length%6?route.at(-1):{beta:0,gamma:0});tilt(route.at(-1))}
      break
    }
  }
}
async function steer({host,sample},i){
  const {gamma,beta}=route[i]
  await sample(0,{gamma,beta})
  await host.waitForFunction(([g,b])=>{
    const {roll,pitch}=window.arcade.session.ctx.players[0].input
    return Math.abs(roll-Math.asin(Math.sin(g)*Math.cos(b)))<.002&&Math.abs(pitch-b)<.002
  },[gamma*Math.PI/180,beta*Math.PI/180])
}
export async function busy({phones,measure}){
  await Promise.all(phones.map((p,k)=>p.evaluate(({route,k})=>{
    const start=performance.now()
    window.drive=setInterval(()=>window.sample(route[Math.floor((performance.now()-start)*.06)+k*2]),32)
  },{route,k})))
  try{await measure(10)}finally{
    await Promise.all(phones.map(p=>p.evaluate(()=>{clearInterval(window.drive);window.sample({gamma:0,beta:0})})))
  }
}
export async function frame(api,i){
  if(!(i%6)&&i<route.length)await steer(api,i)
}
export const cuts=[[12,222],[432,612],[678,846],[1182,1338],[1524,1680],[1872,2142]]
