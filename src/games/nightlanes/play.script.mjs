import assert from 'node:assert/strict'
export default async function play({host,n,shot,touch,sample,wait,phones,pair,tap,command,noSensors}){
  const game=fn=>host.evaluate(fn)
  if(process.env.SWING_FPS){
    const {measure}=await import('../nightlanes/measure.mjs')
    return measure({slug:'nightlanes',host,phones,touch,tap,wait})
  }
  const ready=()=>host.waitForFunction(()=>window.arcade.session.game.state==='roll')
  if(noSensors){
    await phones[0].waitForSelector('[data-id=substitute]')
    await touch(0,'substitute',.55,.95);await wait(120);await touch(0,'substitute',.55,.95,'pointerup')
    await ready();await shot('fallback');return
  }
  if(n===1&&process.env.SWING_VARIANT){
    const id=process.env.SWING_VARIANT==='pass'?'people':'mode'
    for(let j=0;j<(id==='people'?3:2);j++){await tap(0,id);await wait(160)}
    await shot('variant')
  }
  await shot('tutorial')
  if(n){
    await touch(0,'aim',.56,.5);await touch(0,'aim',.56,.5,'pointerup')
    await touch(0,'grip',.5,.5)
    for(const beta of [-15,-32,-37,-24,-4,15,27]){
      await sample(0,{beta,a:[0,0,11]});await wait(41)
    }
    await touch(0,'grip',.5,.5,'pointerup')
  }else{await host.keyboard.down('Space');await wait(470);await host.keyboard.up('Space')}
  await ready()
  await host.waitForFunction(()=>window.arcade.session.game.depth>7)
  await shot('roll')
  await host.evaluate(()=>{
    const s=window.arcade.session
    while(s.game.depth<25.5&&s.game.state==='roll')s.advance(1/60,false)
    s.advance(1/60);s.pause(true)
  })
  await shot('peak');await host.evaluate(()=>window.arcade.session.pause(false))
  if(n){
    await phones[0].setViewportSize({width:844,height:390})
    await wait(180);await shot('wide')
    await phones[0].setViewportSize({width:390,height:844})
  }
  await host.waitForFunction(()=>window.arcade.session.game.state==='sweep')
  await shot('payoff')
  if(command!=='check'&&!process.env.SWING_FULL)return
  if(n){
    await pair(0,true)
    await host.waitForSelector('#overlay');await tap(0,'pauseGame')
    await host.waitForSelector('#overlay',{state:'detached'})
    assert.equal(await game(()=>window.arcade.session.ctx.players[0].seat),1)
  }
  for(let i=0;i<50;i++){
    const seat=await game(()=>{
      const s=window.arcade.session
      if(s.game.state!=='aim')s.advance(7,false)
      return document.querySelector('#overlay')?-1:s.game.turn%s.ctx.players.length
    })
    if(seat<0)break
    await wait(180) // Keep accelerated haptic acknowledgements below the relay budget.
    if(n){
      await touch(seat,'grip',.5,.5)
      await host.waitForFunction(i=>window.arcade.session.ctx.players[i].buttons.grip?.down,seat)
      await touch(seat,'grip',.5,.5,'pointerup')
    }
    else await host.keyboard.press('Space',{delay:65})
    await ready()
  }
  await host.getByText('Rematch').waitFor()
  await shot('results')
  if(n){await tap(0,'again');await phones[0].waitForSelector('[data-id=grip]')}
  else await host.getByText('Rematch').click()
}
export async function frame({host,sample,touch},i){
  const t=i%320
  if(t===28)await touch(0,'grip',.5,.5)
  if(t>=29&&t<=74)await sample(0,{beta:-32*Math.sin((t-29)/10),a:[0,0,t>50?12:3]})
  if(t===74)await touch(0,'grip',.5,.5,'pointerup')
  if(t===75)await sample(0,{beta:0})
}
