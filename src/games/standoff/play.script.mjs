import assert from 'node:assert/strict'
export default async function play({host,phones,n,shot,sample,tap,wait,pair,touch,noSensors,command,out}){
  const state=()=>host.evaluate(()=>{
    const {game:g}=window.arcade.session
    return {left:g.at-performance.now(),rule:g.rule,round:g.round,hands:g.hands,result:g.result}
  })
  const busy=command==='busy'
  let measurement
  if(busy)await host.evaluate(async()=>{for(let i=0;i<130;i++)await new Promise(requestAnimationFrame)})
  else await shot('tutorial')
  if(n&&!busy){
    await pair(0,true);await host.waitForSelector('#overlay button:enabled')
    await host.evaluate(()=>window.arcade.pause(false));await wait(300)
    await phones[0].setViewportSize({width:844,height:390})
  }
  for(let j=0;j<12;j++){
    if(n)await Promise.all(phones.map((_,i)=>noSensors?touch(i,'hip',.5,.5):sample(i,{beta:-76})))
    else await host.keyboard.down('Space')
    await host.waitForFunction(()=>window.arcade.session.game.at>0)
    const {rule,hands}=await state()
    if(!j&&busy)measurement=host.evaluate(async()=>{
      const times=[]
      let prev=await new Promise(requestAnimationFrame),start=prev
      do{
        const now=await new Promise(requestAnimationFrame)
        times.push(now-prev);prev=now
      }while(prev-start<10000)
      times.sort((a,b)=>a-b)
      const fps=q=>Math.round(100000/times[Math.floor(q*times.length)])/100
      return {frames:times.length,median:fps(.5),low:fps(.99),mean:1000*times.length/(prev-start)}
    })
    if(!j&&!busy){
      await shot('mid')
      if(n)await phones[0].setViewportSize({width:390,height:844})
      if(n>=2){
        await host.waitForFunction(()=>performance.now()>window.arcade.session.game.at-2450)
        await host.screenshot({path:out+'/eyes.jpg'})
      }
    }
    if(!busy){
      await host.waitForFunction(()=>performance.now()>window.arcade.session.game.at-1450)
      await host.screenshot({path:out+'/paw'+j+'.jpg'})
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
    if(busy&&j){console.log('Busy draw',await measurement);return}
    if(!busy&&j)await host.screenshot({path:out+'/score'+j+'.jpg'})
    if(!busy&&!j){assert.ok(scored.hands[0].time>0&&scored.hands[0].time<2500);await wait(600);await shot('peak')}
    await host.waitForFunction(r=>document.querySelector('#overlay')||window.arcade.session.game.round>r,scored.round)
    if(await host.locator('#overlay').isVisible()){await shot('results')
      if(n){
        await tap(0,'again')
        await host.waitForFunction(()=>window.arcade.session.game.round===0&&!document.querySelector('#overlay'))
        await phones[0].waitForSelector('[data-id=fire]')
      }
      return}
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
