import assert from 'node:assert/strict'
export default async function play({host,phones,n,shot,wait,touch,tap,sample,command,pair,noSensors}){
  await shot('attract')
  if(noSensors){
    await phones[0].waitForSelector('[data-id=substitute]')
    await touch(0,'substitute',.5,.85)
    await touch(0,'throttle',.5,.5,'pointerdown',2)
    await host.waitForFunction(()=>window.arcade.session.game.cars[0].v>6)
    return shot('fallback')
  }
  if(n){
    await sample(0,{alpha:-36})
    await host.waitForFunction(()=>window.arcade.session.game.cars[0].steer>.15)
  }else await host.keyboard.down('ArrowRight')
  await shot('tutorial')
  if(n){
    await sample(0,{alpha:0})
    for(let i=0;i<n;i++)await touch(i,'gas',.88,.5)
  }else{
    await host.keyboard.up('ArrowRight')
    await host.keyboard.down('ArrowUp')
  }
  await host.waitForFunction(()=>window.arcade.session.game.cars[0].v>24)
  await shot('race')
  if(n){
    await sample(0,{alpha:-32})
    await touch(0,'mode',.5,.5,'pointerdown',2)
    await host.waitForFunction(()=>window.arcade.session.game.cars[0].longest>2)
    await wait(310)
    await shot('slide')
    await touch(0,'mode',.5,.5,'pointerup',2)
    await sample(0,{alpha:0})
    await tap(0,'push')
    await shot('peak')
    await phones[0].setViewportSize({width:844,height:390})
    await wait(220)
    await shot('landscape')
    if(command==='check'){
      await pair(0,true)
      await host.waitForSelector('#overlay')
      await tap(0,'pauseGame')
      await host.waitForSelector('#overlay',{state:'detached'})
      await phones[0].waitForSelector('[data-id=gas]')
      await touch(0,'gas',.5,.2)
      await host.waitForFunction(()=>window.arcade.session.ctx.players[0].buttons.gas?.down)
      await host.evaluate(()=>window.arcade.session.advance(186,false))
      assert.ok(await host.evaluate(()=>window.arcade.session.game.cars[0].finish))
      await host.waitForSelector('#overlay')
      await shot('results')
      await tap(0,'again')
      await phones[0].waitForSelector('[data-id=gas]')
    }
  }
}
export async function frame({host,sample,touch,tap},i){
  if(i===0){await touch(0,'gas',.92,.5);await host.waitForFunction(()=>window.arcade.session.ctx.players[0].buttons.gas?.down)}
  if(i===110){await sample(0,{alpha:-33});await touch(0,'mode',.5,.5,'pointerdown',2)}
  if(i===178){await sample(0,{alpha:12});await touch(0,'mode',.5,.5,'pointerup',2)}
  if(i===202){await sample(0,{alpha:0});await tap(0,'push')}
  if(i>230&&i%8===0){
    const x=await host.evaluate(()=>window.arcade.session.game.cars[0].x)
    await sample(0,{alpha:x*6})
  }
}
