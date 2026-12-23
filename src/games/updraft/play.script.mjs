import assert from 'node:assert/strict'
export default async function play({host,phones,n,sample,shot,tap,pair,command,wait,touch,noSensors}){
  await shot('attract')
  if(noSensors){
    await phones[0].waitForSelector('[data-id=substitute]')
    await tap(0,'lift')
    await touch(0,'substitute',.8,.6)
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].heading>.1)
    return shot('fallback')
  }
  if(n){
    await sample(0,{gamma:28,beta:-11})
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].bank>.32)
  }else await host.keyboard.down('ArrowRight')
  await shot('tutorial')
  if(n){
    await sample(0,{gamma:0,beta:-7})
    await tap(0,'flap')
  }else{
    await host.keyboard.up('ArrowRight');await host.keyboard.press('Space',{delay:90})
  }
  await host.waitForFunction(()=>window.arcade.session.game.planes[0].z< -26)
  await shot('glide')
  if(n){
    await sample(0,{gamma:0,beta:-11})
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].flap===0)
    for(let j=0;j<6;j++){await sample(0,{a:[0,0,11]});await wait(9)}
    await sample(0,{gamma:0,beta:0})
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].flap>.1)
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].z< -123)
    await shot('peak')
    await phones[0].setViewportSize({width:844,height:390})
    await wait(240)
    await shot('landscape')
    if(command==='check'){
      await phones[0].setViewportSize({width:390,height:844})
      await pair(0,true)
      await host.waitForSelector('#overlay')
      await tap(0,'pauseGame')
      await host.waitForSelector('#overlay',{state:'detached'})
      await phones[0].waitForSelector('[data-id=flap]')
      await wait(350)
      await sample(0,{gamma:21})
      await host.waitForFunction(()=>window.arcade.session.game.planes[0].bank>.1)
      await host.evaluate(()=>window.arcade.session.advance(181,false))
      await host.waitForSelector('#overlay')
      assert.equal(await host.evaluate(()=>window.arcade.session.ctx.players[0].seat),1)
      await shot('results')
      await tap(0,'again')
      await phones[0].waitForSelector('[data-id=flap]')
      // Replay controller packets on a fresh rematch, steering only by the visible objective.
      const end=await host.evaluate(()=>{
        const s=window.arcade.session,p=s.ctx.players[0],f=s.game.planes[0]
        for(let k=0;k<10800&&!f.done;k++){
          const goal=s.game.goal,x=goal.x-f.x,z=f.z-goal.z
          const delta=Math.atan2(x,z)-f.heading
          const limit=(v,m)=>Math.min(m,Math.max(-m,v))
          p.accept({type:'motion',seq:p.seq+1,roll:limit(Math.atan2(Math.sin(delta),Math.cos(delta))*2.7,.8),
            pitch:limit((goal.y-f.y)/Math.max(12,Math.hypot(x,z))+.044-f.lift/f.v,.45)})
          if(!k||!f.flap&&(f.v<13||f.y<goal.y-14))p.accept({type:'flick',direction:[0,0,1],power:.8})
          s.advance(1/60,false)
        }
        return {mail:f.mail,landed:f.landed,ring:f.ring,done:f.done}
      })
      console.log('Route',end)
      assert.ok(n===1?end.landed&&end.mail===7:end.ring===18)
      await shot('finish')
      await tap(0,'again')
      await phones[0].waitForSelector('[data-id=flap]')
    }
  }
}
export async function frame({host,sample,tap},i){
  if(i===0){
    await tap(0,'flap')
    await host.waitForFunction(()=>window.arcade.session.ctx.players[0].events.some(e=>e.id==='flap'))
  }
  if(i%6===0)await sample(0,{gamma:Math.round(6*Math.cos(i*.031)),beta:i<110?-10:i<210?-3:0})
  if(i===195)await tap(0,'flap')
}
