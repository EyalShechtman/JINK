import assert from 'node:assert/strict'
export default async function play({host,phones,n,shot,touch,wait,pair,tap,command,noSensors,sample}){
  const skip=seconds=>host.evaluate(s=>window.arcade.session.advance(s),seconds)
  await shot('tutorial')
  if(noSensors){
    await phones[0].waitForSelector('[data-id=substitute]')
    await touch(0,'substitute',.53,.47)
    await touch(0,'string',.5,.9,'pointerdown',2)
    await touch(0,'string',.5,.9,'pointerup',2)
    await host.waitForFunction(()=>window.arcade.session.game.bows[0].shots===1)
    await shot('fallback')
    return
  }
  if(n){
    for(let i=0;i<n;i++){
      await sample(i,{alpha:i*7,beta:2+i})
      await touch(i,'draw',.5,.94)
    }
    await host.waitForFunction(()=>window.arcade.session.game.bows.every(b=>b.power>.85))
    await shot('draw')
    for(let i=0;i<n;i++)await touch(i,'draw',.5,.94,'pointerup')
  }else{
    await host.keyboard.down('KeyR');await wait(100);await host.keyboard.up('KeyR')
    await host.mouse.down();await wait(600)
    const {x,y}=await host.evaluate(()=>window.arcade.session.game.kites[0])
    const {width,height}=host.viewportSize()
    await host.mouse.move(x*width/1600,(y-20)*height/900);await wait(40);await host.mouse.up()
  }
  await host.waitForFunction(()=>window.arcade.session.game.bows.every(b=>b.shots===1))
  await wait(415)
  await shot('impact')
  assert.ok(await host.evaluate(()=>window.arcade.session.game.bows[0].hits>0))
  await skip(n?68:26)
  await shot('mid')
  if(n){
    if(command==='check'){
      await pair(0,true)
      await host.waitForSelector('#overlay')
      await tap(0,'pauseGame')
      await host.waitForSelector('#overlay',{state:'detached'})
      await phones[0].waitForSelector('[data-id=draw]')
      await sample(0,{alpha:350})
      await host.waitForFunction(()=>window.arcade.session.game.bows[0].x>925)
    }
    await skip(59)
    await phones[0].setViewportSize({width:844,height:390})
    await wait(250)
    await shot('peak')
    await phones[0].setViewportSize({width:390,height:844})
    if(n===1){
      for(let i=0;i<14;i++){
        const aim=await host.evaluate(()=>{
          const {game,ctx}=window.arcade.session,k=game.kites[0]
          if(k.kind!=='dragon'||k.hp===0)return null
          const t=ctx.now()+.44
          return {alpha:-286*Math.sin(t*1.16)*33.8/800,beta:3.4}
        })
        if(!aim)break
        await sample(0,aim);await touch(0,'draw',.5,.96)
        await wait(180)
        await touch(0,'draw',.5,.96,'pointerup')
        await wait(365)
      }
      assert.ok(await host.evaluate(()=>{
        const boss=window.arcade.session.game.kites[0]
        return boss.hp===0||boss.kind!=='dragon'
      }))
      await shot('dragon-down')
    }
  }
  await skip(65)
  await host.waitForSelector('#overlay')
  await shot('results')
  if(n){
    await tap(0,'again')
    await phones[0].waitForSelector('[data-id=draw]')
  }
}
export async function frame({host,sample,touch},i){
  if(i%75===0){
    const {x,y}=await host.evaluate(i=>window.arcade.session.game.kites.filter(k=>!k.fall)[i%4],i/75)
    await sample(0,{alpha:(1-x/800)*33.8,beta:(1-(y-18)/450)*25.2})
    await touch(0,'draw',.5,.05)
  }
  if(i%75<35&&i%3===0)await touch(0,'draw',.5,.05+i%75/38,'pointermove')
  if(i%75===38)await touch(0,'draw',.5,.94,'pointerup')
}
