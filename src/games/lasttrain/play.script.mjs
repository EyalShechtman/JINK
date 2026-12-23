import assert from 'node:assert/strict'
export default async function play({host,phones,n,shot,sample,tap,pair,wait,noSensors,command,out,touch}){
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
  if(command==='busy'){
    await host.evaluate(async()=>{for(let i=0;i<130;i++)await new Promise(requestAnimationFrame)})
    await tap(0,'level')
    await seek(168)
    const measure=host.evaluate(async()=>{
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
    for(let i=0;i<16;i++){
      const targets=await host.evaluate(()=>window.arcade.session.game.targets)
      await Promise.all(phones.map(async(_,j)=>{
        const b=targets[j]||{x:0,y:0}
        await sample(j,{alpha:-34*b.x,beta:-25*b.y})
        await wait(250)
        const key=i===7?'reload':'fire'
        await touch(j,key,.5,.5);await wait(60);await touch(j,key,.5,.5,'pointerup')
      }))
      await wait(285)
    }
    console.log('Busy tunnel',await measure)
    return
  }
  if(command==='review'){
    for(let t=-5;t<325;t+=5){
      await seek(t)
      const b=await host.evaluate(()=>window.arcade.session.game.targets.find(b=>b.k===0)||window.arcade.session.game.targets[0])
      if(b){
        await sample(0,{alpha:-34*b.x,beta:-25*b.y})
        await wait(175)
        await tap(0,t%40===0?'reload':'fire')
        await wait(120)
      }
      await host.screenshot({path:out+'/ride'+(t+5)+'.jpg'})
    }
    await seek(326);await shot('results')
    return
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
  await seek(321)
  await seek(326)
  assert.ok(await host.locator('#overlay').isVisible())
  await shot('results')
  if(n){
    await tap(0,'again')
    await host.waitForFunction(()=>window.arcade.session.game.time<0&&!document.querySelector('#overlay'))
    await phones[0].waitForSelector('[data-id=fire]')
  }
}
// Play the parts between highlight shots off camera. Keep the offline mixer
// on the film timeline and avoid flooding the pad with the skipped rolls.
async function leadIn(host,until){
  await host.evaluate(until=>{
    const {game,ctx}=window.arcade.session,p=ctx.players[0],a=game.crew[0]
    const {tone,hit}=ctx.audio,send=p.send
    ctx.audio.tone=ctx.audio.hit=p.send=()=>{}
    const control=(id,down)=>p.accept({type:'control',id,down,x:0,y:0})
    try{
      let frame=0
      while(game.time<until){
        const boss=game.targets.find(b=>b.k===3)
        const target=boss&&boss.hp>32?boss:!boss?game.targets[0]:null
        if(target){
          p.input.x=target.x;p.input.y=target.y-.1
          if(!a.ammo){control('reload',true);control('reload',false)}
          else if(frame%48===0)control('fire',true)
          else if(frame%48===39)control('fire',false)
        }
        if(game.time>69.5&&game.time<70.5){
          p.input.x=.35;p.input.y=0
          if(frame%25===0)control('fire',true)
          if(frame%25===9)control('fire',false)
        }
        p.input.pitch=game.targets.some(b=>b.attack-game.time<.25)?.85:0
        if(until-game.time<1){
          control('fire',false);control('reload',true);control('reload',false)
        }
        game.step(1/60);p.events.length=p.custom.length=0;frame++
      }
    }finally{ctx.audio.tone=tone;ctx.audio.hit=hit;p.send=send}
    p.face({ammo:a.ammo,practice:false,down:false,warn:false,leader:true,hard:false})
    console.log('Next stop',game.time)
  },until)
}
export async function frame({host,n,sample,touch},i){
  if(i===0){
    await host.addStyleTag({content:'#filmPad{width:10.5vw!important;bottom:12vh!important;right:1.8vw!important}'})
    await leadIn(host,9.15)
  }
  if(i===246)await leadIn(host,306.8)
  const boss=i>=246,local=boss?i-246:i,period=boss?55:41
  const state=await host.evaluate(()=>{
    const g=window.arcade.session.game
    return {t:g.time,a:g.targets.find(b=>b.k===3)||g.targets.find(b=>b.k===0)||g.targets[0],ammo:g.crew[0].ammo,won:g.time>=325}
  })
  if(i%120===0)console.log('Highlight',i,state.t,state.a?.hp,state.ammo)
  if(!n||state.won||boss&&!state.a)return
  if(i===2||i===164||i===246||i===371)await host.evaluate(show=>{
    const pad=document.querySelector('#filmPad')
    if(pad)pad.style.opacity=show?'1':'0'
  },i===2||i===246)
  if(state.t>=320)return
  if(i%2===0&&state.a){
    const b=state.a
    await sample(0,{alpha:-33.8*b.x,beta:-25.2*(b.y-(b.k===3?.08:0))})
  }
  if(!state.ammo){
    await touch(0,'reload',.5,.5)
    await touch(0,'reload',.5,.5,'pointerup')
  }
  if(local%period===3)await touch(0,'fire',.5,.5)
  if(local%period===(boss?44:18))await touch(0,'fire',.5,.5,'pointerup')
}
