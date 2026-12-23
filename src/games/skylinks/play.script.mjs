import assert from 'node:assert/strict'
export default async function play({host,n,shot,touch,sample,wait,phones,pair,tap,command,noSensors}){
  if(process.env.SWING_FPS){
    const {measure}=await import('../nightlanes/measure.mjs')
    return measure({slug:'skylinks',host,phones,touch,tap,wait})
  }
  const ready=i=>host.waitForFunction(i=>window.arcade.session.game.status[i].flying,i)
  if(noSensors){
    await phones[0].waitForSelector('[data-id=substitute]')
    await touch(0,'substitute',.51,.88);await wait(120);await touch(0,'substitute',.51,.88,'pointerup')
    await ready(0);await shot('fallback');return
  }
  const step=dt=>host.evaluate(t=>window.arcade.session.advance(t),dt)
  if(n===1&&(command==='check'||process.env.SWING_VARIANT)){
    await tap(0,'mode')
    await host.waitForFunction(()=>window.arcade.session.game.mode===1)
    if(process.env.SWING_VARIANT==='daily'){
      await tap(0,'mode')
      await host.waitForFunction(()=>window.arcade.session.game.mode===2)
    }
  }
  await step(2.6)
  await shot('tutorial')
  const grip=async i=>{
    await touch(i,'hold',.5,.5)
    await host.waitForFunction(i=>window.arcade.session.ctx.players[i].buttons.hold?.down,i)
  }
  const lift=i=>touch(i,'hold',.5,.5,'pointerup')
  if(n){
    for(let i=0;i<12;i++)await sample(0,{beta:-20+i*2,a:[0,0,9]})
    await sample(0,{beta:0});await wait(140)
    assert.equal(await host.evaluate(()=>window.arcade.session.game.status[0].shots),0)
    if(n===3){
      for(let j=1;j<=2;j++){await tap(0,'mode');await host.waitForFunction(m=>window.arcade.session.game.mode===m,j)}
      await step(2.6);await shot('rush')
      for(let i=1;i<n;i++)await grip(i)
    }
    await grip(0)
    for(const beta of [-7,-13,-21,-27,-39,-46,-37,-19,1,12]){
      await sample(0,{beta,a:[0,0,beta>=-19?10:1]});await wait(beta< -19?54:36)
    }
    await lift(0)
    if(n===3)for(let i=1;i<n;i++)await lift(i)
  }else{await host.keyboard.down('Space');await wait(780);await host.keyboard.up('Space')}
  await ready(0);await wait(320);await shot('flight')
  await step(.55);await shot('peak')
  if(n){
    await sample(0,{beta:0})
    await phones[0].setViewportSize({width:844,height:390})
    await wait(150);await shot('wide')
    await phones[0].setViewportSize({width:390,height:844})
  }
  if(command!=='check'&&!process.env.SWING_FULL)return
  if(n&&process.env.SWING_VARIANT!=='daily'){
    await pair(0,true)
    await host.waitForSelector('#overlay');await tap(0,'pauseGame')
    await host.waitForSelector('#overlay',{state:'detached'})
    assert.equal(await host.evaluate(()=>window.arcade.session.ctx.players[0].seat),1)
  }
  const seen=new Set([0])
  for(let j=0;j<85;j++){
    const [seat,hole]=await host.evaluate(()=>{
      const s=window.arcade.session
      if(s.game.status.some(a=>a.flying))s.advance(9,false)
      return [document.querySelector('#overlay')?-1:s.game.mode===2?s.game.status.findIndex(a=>!a.done):s.game.turn,s.game.hole]
    })
    if(seat<0)break
    await wait(180) // Keep accelerated haptic acknowledgements below the relay budget.
    if(!seen.has(hole)){seen.add(hole);await shot('hole'+(hole+1))}
    if(n){
      const a=await host.evaluate(i=>window.arcade.session.game.status[i],seat)
      if(hole===2&&!a.shots){
        await touch(seat,'aim',.71,.5);await touch(seat,'aim',.71,.5,'pointerup')
      }
      const strength=a.club===0?a.distance/11:[.76,.64,.59,.8,.59,.71,.8,.71,.58][hole]
      await grip(seat);await step(Math.max(.016,(strength-.12)/.78-.035));await lift(seat)
    }else await host.keyboard.press('Space',{delay:80})
    await ready(seat)
  }
  await host.getByText('Rematch').waitFor();await shot('results')
  if(n){await tap(0,'again');await phones[0].waitForSelector('[data-id=hold]')}
  else await host.getByText('Rematch').click()
}
import {film} from '../nightlanes/film.mjs'
// Play the first four holes in order. Time the last drive to catch the moving car.
const shots=[
  {frame:100,aim:.4842,arc:60},
  {frame:427,aim:.49,arc:45.5},
  {frame:806,aim:.728,arc:43.5},
  {frame:1288,aim:.516,arc:54.5},
]
export const cuts=[[30,392],[810,1140],[1165,1560]]
export async function frame(api,i){
  if(!i){
    await api.tap(0,'mode')
    await api.host.waitForFunction(()=>window.arcade.session.ctx.players[0].buttons.mode?.down===false)
  }
  const hole=shots.findIndex(s=>s.frame===i)
  if(hole>=0)assert.equal(await api.host.evaluate(()=>window.arcade.session.game.hole),hole)
  await film(api,i,shots)
}
