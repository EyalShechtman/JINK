import assert from 'node:assert/strict'
export default async function play({host,phones,n,shot,sample,tap,wait,pair,touch,noSensors}){
  const state=()=>host.evaluate(()=>{
    const {game:g}=window.arcade.session
    return {left:g.at-performance.now(),rule:g.rule,round:g.round,hands:g.hands,result:g.result}
  })
  await shot('tutorial')
  if(n){
    await pair(0,true);await host.waitForSelector('#overlay button:enabled')
    await host.evaluate(()=>window.arcade.pause(false));await wait(300)
    await phones[0].setViewportSize({width:844,height:390})
  }
  for(let j=0;j<12;j++){
    if(n)await Promise.all(phones.map((_,i)=>noSensors?touch(i,'hip',.5,.5):sample(i,{beta:-76})))
    else await host.keyboard.down('Space')
    await host.waitForFunction(()=>window.arcade.session.game.at>0)
    const {rule,hands}=await state()
    if(!j){
      await shot('mid')
      if(n)await phones[0].setViewportSize({width:390,height:844})
      if(n===2||n===3){
        await host.waitForFunction(()=>performance.now()>window.arcade.session.game.at-2450)
        await shot('eyes')
      }
    }
    await host.waitForFunction(()=>performance.now()>window.arcade.session.game.at+80)
    if(n)await Promise.all(phones.map(async(_,i)=>{
      if(hands[i].out)return
      await wait(i*265)
      if(noSensors)await touch(i,'hip',.5,.5,'pointerup')
      else await sample(i,{beta:0})
      await wait(85)
      await tap(i,rule===3?'bottle':'fire')
    }))
    else{
      await host.keyboard.up('Space')
      await host.mouse.move(host.viewportSize().width*.64,350)
      await host.mouse.down();await wait(90);await host.mouse.up()
    }
    await host.waitForFunction(()=>window.arcade.session.game.result>0)
    const scored=await state()
    console.log('Round',j+1,scored.hands.map(h=>h.time))
    if(!j){assert.ok(scored.hands[0].time>0&&scored.hands[0].time<2500);await wait(600);await shot('peak')}
    await host.waitForFunction(r=>document.querySelector('#overlay')||window.arcade.session.game.round>r,scored.round)
    if(await host.locator('#overlay').isVisible()){await shot('results');return}
  }
  throw Error('No winner')
}
export async function frame({host,n,sample,tap},i){
  const left=await host.evaluate(()=>{const s=window.arcade.session;return s.game.at?s.game.at-s.ctx.now()*1000:1e6})
  if(!i){
    if(n)await sample(0,{beta:-74})
    else await host.keyboard.down('Space')
  }
  if(left< -120&&left>=-137){if(n)await sample(0,{beta:0});else await host.keyboard.up('Space')}
  if(left< -270&&left>=-287){if(n)await tap(0,'fire');else await host.mouse.down()}
  if(left< -360&&left>=-377&&!n)await host.mouse.up()
}
