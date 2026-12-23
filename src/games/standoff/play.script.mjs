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
// Keep phone performance.now on the same 60 Hz film timeline as the TV.
export async function frame({host,phones,n,sample,touch},i){
  if(!i){
    await host.addStyleTag({content:'#filmPad{width:11vw!important;bottom:17vh!important;right:2.5vw!important}'})
    await Promise.all(phones.map(async phone=>{
      const start=new Date('2026-01-01T00:00:00Z')
      await phone.clock.install({time:start})
      await phone.clock.pauseAt(new Date(start.getTime()+500))
    }))
  }
  const {left,round,result,rule,out}=await host.evaluate(()=>{
    const s=window.arcade.session,g=s.game
    return {left:g.at?g.at-s.ctx.now()*1000:1e6,round:g.round,result:g.result,rule:g.rule,out:g.hands.map(h=>h.out)}
  })
  if(!n){
    if(left>500)await host.keyboard.down('Space')
    if(left< -120&&left>=-137)await host.keyboard.up('Space')
    if(left< -270&&left>=-287)await host.mouse.down()
    if(left< -360&&left>=-377)await host.mouse.up()
    return
  }
  const step=Math.floor((i+1)*1000/60)-Math.floor(i*1000/60)
  await Promise.all(phones.map(async(phone,j)=>{
    await phone.clock.runFor(step)
    if(out[j]||result)return
    const ms=-left-246*j
    const beta=ms<0?-76:Math.min(0,-76+Math.max(0,ms-80)*.47)
    if(i<28)await sample(j,{beta:-76*i/27})
    else if(i===28||left>100000||ms>=0&&ms<320)await sample(j,{beta})
    const key=rule===3?'bottle':'fire'
    if(ms>=315&&ms<332)await touch(j,key,.5,.5)
    if(ms>=405&&ms<422)await touch(j,key,.5,.5,'pointerup')
  }))
  await host.evaluate(({left,result,round})=>{
    const pad=document.querySelector('#filmPad')
    if(pad)pad.style.opacity=result||left>1050&&left<2700||round>0?'0':'1'
  },{left,result,round})
  if(i%60===0)console.log(i,round,left,result)
}
