import assert from 'node:assert/strict'
let meter
export async function busy({measure}){meter=measure}
export default async function play({out,host,phones,n,shot,touch,wait,pair,tap,command,noSensors,sample}){
  const skip=seconds=>host.evaluate(s=>window.arcade.session.advance(s),seconds)
  if(command==='review'){
    await host.addStyleTag({content:'#pause{display:none}'})
    for(let j=0;j<37;j++){
      const k=await host.evaluate(i=>window.arcade.session.game.kites[i],j%3)
      await sample(0,{alpha:(1-k.x/800)*33.8,beta:(1-(k.y-23)/450)*25.2})
      await touch(0,'draw',.5,.96);await wait(145);await skip(.46)
      await touch(0,'draw',.5,.96,'pointerup');await wait(55);await skip([.12,.32,.7][j%3])
      await host.screenshot({path:out+'/review'+j+'.jpg'})
      await skip(4.35-[.12,.32,.7][j%3])
    }
    await skip(12);await host.waitForSelector('#overlay.results');await shot('end')
    return
  }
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
    if(meter){
      await Promise.all(phones.map((phone,i)=>phone.evaluate(i=>{
        const b=document.querySelector('[data-id=draw]'),r=b.getBoundingClientRect()
        let tick=i*3
        window.drive=setInterval(()=>{
          const part=tick++%23
          window.sample({alpha:[24,-24,2,-4][i]+6*Math.sin(tick*.13),beta:[12,10,2,-4][i]})
          if(part<=15)b.dispatchEvent(new PointerEvent(part===0?'pointerdown':part===15?'pointerup':'pointermove',
            {pointerId:5,pointerType:'touch',clientX:r.x+r.width/2,clientY:r.y+r.height*part/15}))
        },42)
      },i)))
      try{await meter(10)}finally{
        await Promise.all(phones.map(p=>p.evaluate(()=>clearInterval(window.drive))))
      }
      const stats=await host.evaluate(()=>window.arcade.session.game.bows.map(b=>[b.shots,b.hits]))
      console.log('Shots and hits',stats);assert.ok(stats.every(([count])=>count>6))
    }
    await phones[0].setViewportSize({width:844,height:390})
    await wait(250)
    await shot('peak')
    await phones[0].setViewportSize({width:390,height:844})
    if(n===1){
      for(let i=0;i<14;i++){
        const aim=await host.evaluate(()=>{
          const {game,ctx}=window.arcade.session,k=game.kites.find(v=>v.kind==='dragon')
          if(!k||k.hp===0)return null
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
        const boss=window.arcade.session.game.kites.find(v=>v.kind==='dragon')
        return !boss||boss.hp===0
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

// Play the closing seconds. Skip the quiet lead-in before the offline mix starts.
export async function frame({host,phones,sample,touch},i){
  if(!i){
    // Reserve headroom for the short transients in the offline AAC mix.
    await host.evaluate(()=>{
      const {fx,music,context}=window.arcade.session.ctx.audio
      const compressor=context.createDynamicsCompressor()
      compressor.threshold.value=-31;compressor.knee.value=8
      compressor.ratio.value=6;compressor.attack.value=.001;compressor.release.value=.12
      fx.disconnect();music.disconnect()
      fx.connect(compressor);music.connect(compressor);compressor.connect(context.destination)
    })
    await touch(0,'draw',.5,.16);await touch(0,'draw',.5,.16,'pointerup')
    await host.waitForFunction(()=>window.arcade.session.ctx.players[0].buttons.draw?.down===false)
    await host.evaluate(()=>{
      const s=window.arcade.session,{audio}=s.ctx,{step,tone,hit}=audio
      audio.step=audio.tone=audio.hit=()=>{}
      s.advance(165,false)
      Object.assign(audio,{step,tone,hit})
    })
  }
  const tick=i%82
  if(tick===0&&i<875){
    const aim=await host.evaluate(j=>{
      const {game,ctx}=window.arcade.session
      const wanted=[1,3,4,4,0,4,4,1,4,4,0][j]
      const k=game.kites[wanted]??game.kites[0],t=ctx.now()+.83
      const wind=2.16*Math.sin(t*.57+.6)+.3*Math.sin(t*1.67)
      const phase=t*(1.16+k.i*.031)+k.i*3
      const x=k.homeX+Math.sin(phase)*(k.kind==='dragon'?286:62)+wind*5
      const y=k.homeY+Math.sin(phase*1.57)*(k.i?41:22)-23
      return {alpha:(1-x/800)*33.8,beta:(1-y/450)*25.2}
    },i/82)
    await sample(0,aim)
    await touch(0,'draw',.5,.07)
  }
  if(i<875&&tick>0&&tick<=32&&tick%2===0)await touch(0,'draw',.5,.07+tick*.028,'pointermove')
  if(i<875&&tick===34){
    await touch(0,'draw',.5,.965,'pointerup')
    await host.waitForFunction(()=>window.arcade.session.ctx.players[0].buttons.draw?.down===false)
  }
  if(i<=225&&i%3===0){
    const src=await phones[0].evaluate(()=>document.querySelector('canvas.face').toDataURL('image/jpeg',.92))
    await host.evaluate(async({src,i})=>{
      const img=document.getElementById('handset')||document.body.appendChild(new Image())
      img.id='handset'
      img.style.cssText='position:fixed;z-index:10;left:3%;bottom:5%;height:44vh;border:.75vh solid #171830;border-radius:3vh;box-shadow:0 0 0 .22vh #fff2ce,0 1vh 2vh #130c4270'
      img.style.opacity=String(Math.min(1,(225-i)/25));img.src=src;await img.decode()
      if(i===225)img.remove()
    },{src,i})
  }
}
