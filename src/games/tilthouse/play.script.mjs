import assert from 'node:assert/strict'
export default async function play({host,n,shot,wait,sample,command,pair,phones,tap,touch,noSensors}){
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
export async function frame({host,sample},i){
  if(i%6)return
  const [gamma,beta]=await host.evaluate(()=>{
    const lane=window.arcade.session.game.lanes[0]
    const {x,z,vx,vz}=lane.position
    let target=[4.23,-2.24]
    if(lane.level===0){
      if(x< -1.3)target=[-.3,1.12]
      else if(z>-.92)target=[-.32,-1.55]
    }else{
      if(x< -2.7&&z> -1.95)target=[-4,-2.25]
      else if(x< -.5)target=[.25,-2.2]
      else if(z<1.25&&x<1.1)target=[.4,1.85]
      else if(x<2.4)target=[2.44,1.32]
    }
    const drive=(d,v)=>Math.round(Math.max(-21,Math.min(21,31*d-11*v)))
    return [drive(target[0]-x,vx),drive(target[1]-z,vz)]
  })
  await sample(0,{gamma,beta})
  await host.waitForFunction(([g,b])=>{
    const {roll,pitch}=window.arcade.session.ctx.players[0].input
    return Math.abs(roll-Math.asin(Math.sin(g)*Math.cos(b)))<.002&&Math.abs(pitch-b)<.002
  },[gamma*Math.PI/180,beta*Math.PI/180])
}
