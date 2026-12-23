import assert from 'node:assert/strict'
export default async function play({host,phones,n,shot,sample,tap,pair,wait,noSensors}){
  async function seek(t){
    await host.evaluate(async t=>{
      const s=window.arcade.session
      for(let step=0;t-s.game.time>.32 && s.game.time<324.9;step++){
        if(step%18===0)await new Promise(resolve=>setTimeout(resolve,220))
        if(step>1100)throw Error("Simulation paused")
        // Stream a synthetic party through the quiet stretches between physical phone checks.
        s.ctx.players.forEach((p,i)=>{
          const a=s.game.crew[i],b=s.game.targets[i]||s.game.targets[0]
          if(!b||!p.seat||s.game.time<228)return
          const control=(id,down)=>p.accept({type:'control',id,down,x:0,y:0})
          p.input.x=b.x;p.input.y=b.y
          if(!a.ammo){control('reload',true);control('reload',false)}
          else control('fire',!a.held)
        })
        s.advance(.32,false)
      }
      s.advance(Math.max(0,t-s.game.time))
    },t)
    await wait(100)
  }
  if(n&&noSensors)await phones[0].waitForSelector('[data-id=fire]')
  await shot('tutorial')
  if(n&&noSensors){
    await tap(0,'fire');await wait(200)
    await host.waitForFunction(()=>window.arcade.session.game.crew[0].shots>0)
  }
  if(n&&!noSensors){
    await tap(0,'fire');await wait(250)
    await host.waitForFunction(()=>window.arcade.session.game.crew[0].shots>0)
    await sample(0,{beta:70})
    await host.waitForFunction(()=>window.arcade.session.game.crew[0].shield>0)
    await sample(0,{beta:0})
    await phones[0].evaluate(async()=>{
      for(let i=0;i<7;i++){
        window.sample({a:[0,0,-15],beta:-18})
        await new Promise(requestAnimationFrame)
      }
      window.sample({beta:0})
    })
    await wait(330)
    const flicked=await host.evaluate(()=>window.arcade.session.game.crew[0].ammo===8)
    console.log('Flick reload',flicked)
    if(!flicked)await tap(0,'reload')
    await host.waitForFunction(()=>window.arcade.session.game.crew[0].ammo===8)
  }else if(!n){
    await host.mouse.down();await wait(100);await host.mouse.up()
  }
  await seek(14);await shot('platform')
  await seek(71);await shot('route')
  if(n&&!noSensors){await sample(0,{alpha:-12});await wait(350);await tap(0,'fire');await wait(150);await sample(0,{alpha:0})}
  await seek(104)
  if(n){
    await pair(0,true)
    await host.waitForSelector('#overlay button:enabled')
    await host.evaluate(()=>window.arcade.pause(false));await wait(400)
    await phones[0].setViewportSize({width:844,height:390})
  }
  await shot('mid')
  if(n)await phones[0].setViewportSize({width:390,height:844})
  await seek(187);await shot('torch')
  await seek(262);await shot('peak')
  await seek(321);await shot('map')
  await seek(326)
  assert.ok(await host.locator('#overlay').isVisible())
  await shot('results')
}
export async function frame({host,phones,n,sample,tap},i){
  if(!i)await host.evaluate(()=>window.arcade.session.advance(20,false))
  const a=await host.evaluate(()=>window.arcade.session.game.targets[0])
  if(!a)return
  if(n){
    if(i%5===0)await sample(0,{alpha:-34*a.x,beta:-25*a.y})
    if(i%36===25)await tap(0,i%324===313?'reload':'fire')
  }else{
    const {width,height}=host.viewportSize()
    await host.mouse.move((1+a.x)*width/2,(1+a.y)*height/2)
    if(i%324===313)await host.keyboard.down('KeyR')
    else if(i%36===25)await host.mouse.down()
    if(i%324===315)await host.keyboard.up('KeyR')
    if(i%36===27)await host.mouse.up()
  }
}
