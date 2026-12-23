import assert from 'node:assert/strict'
export default async function play({host,n,shot,wait,sample,command,pair,phones,tap}){
  await shot('tutorial')
  if(n){
    await sample(0,{gamma:20,beta:-8})
    await host.waitForFunction(()=>window.arcade.session.game.lanes[0].position.x>-3.8)
  }else await host.keyboard.down('ArrowRight')
  await wait(420)
  await shot('roll')
  if(command==='check'&&n){
    await pair(0,true)
    await host.waitForSelector('#overlay')
    await tap(0,'pauseGame')
    await host.waitForSelector('#overlay',{state:'detached'})
    assert.equal(await host.evaluate(()=>window.arcade.session.ctx.players[0].seat),1)
    await phones[0].waitForSelector('[data-id=brake]')
  }
}
export async function frame({sample},i){
  if(i%60===0)await sample(0,{gamma:i<120?22:-16,beta:i%120===0?-16:14})
}
