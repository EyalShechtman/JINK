import assert from 'node:assert/strict'
let meter
export async function busy({measure}){meter=measure}
export default async function play({out,host,n,sample,wait,shot,phones,command,pair,tap,noSensors,touch}){
 const skip=s=>host.evaluate(t=>window.arcade.session.advance(t),s)
 const cut=()=>host.waitForFunction(()=>window.arcade.session.game.cuts>0)
 const swing=async alpha=>{
   await sample(0,{alpha})
   await host.waitForFunction(a=>window.arcade.session.game.tip.x*Math.sign(a)<-1,alpha)
 }
 if(command==='review'){
   await host.addStyleTag({content:'#pause{display:none}'})
   await skip(.2)
   for(let i=0;i<19;i++){
     await sample(0,{alpha:34});await wait(72);await skip(.21)
     await sample(0,{alpha:-34});await wait(72);await skip(.25)
     await host.screenshot({path:out+'/review'+i+'.jpg'})
     await skip(4.6)
   }
   await skip(5);await host.waitForSelector('#overlay.results');await shot('end')
   return
 }
 await shot('tutorial')
 if(noSensors){
   await phones[0].waitForSelector('[data-id=substitute]')
   await touch(0,'swipe',.25,.4);await wait(110)
   await touch(0,'swipe',.75,.4,'pointermove')
   await cut();await shot('fallback');return
 }
 if(!n){
   await host.mouse.move(430,350);await host.mouse.down();await host.mouse.move(980,350);await cut();await host.mouse.up()
 }else{
   await swing(29);await swing(-29)
   if(n===1)await cut()
 }
 await wait(120)
 await shot('peak')
 if(command==='check'&&n){
   await pair(0,true)
   await host.waitForSelector('#overlay')
   await tap(0,'pauseGame')
   await host.waitForSelector('#overlay',{state:'detached'})
   await phones[0].waitForSelector('[data-id=origin]')
   await wait(210)
 }
 if(n===2){
   if(meter){
     await Promise.all(phones.map((phone,i)=>phone.evaluate(i=>{
       const t=performance.now()
       window.drive=setInterval(()=>{
         const x=(performance.now()-t)*.0058
         window.sample({alpha:40*Math.sin(x*(i?1.05:1)+i),beta:6*Math.cos(x)})
       },28)
     },i)))
     try{await meter(10)}finally{
       await Promise.all(phones.map(p=>p.evaluate(()=>{clearInterval(window.drive);window.sample({alpha:0,beta:0})})))
     }
     assert.equal(await host.locator('#overlay').count(),0,'Duel must still be live after the sample')
     await wait(180)
   }
   await skip(2)
   await shot('mid')
   for(let i=0;i<24&&!await host.locator('#overlay').count();i++){
     await swing(28);await skip(.3);await swing(-28);await skip(i%4===3?1.65:.52)
   }
 }else{
   await skip(41)
   if(n)await phones[0].setViewportSize({width:844,height:390})
   await wait(160);await shot('mid')
   if(n)await phones[0].setViewportSize({width:390,height:844})
   await skip(52)
 }
 await host.waitForSelector('#overlay.results')
 await wait(400);await shot('results')
 if(n){
   if(!noSensors){await sample(0,{alpha:0,beta:0});await wait(120)}
   await tap(0,'again')
   await phones[0].waitForSelector('[data-id=origin]')
 }
 if(n===1){
   await wait(230);await tap(0,'folds')
   await host.waitForFunction(()=>window.arcade.session.game.mode==='The Five Folds')
   await swing(23)
   const state=()=>host.evaluate(()=>window.arcade.session.game.duelState)
   for(let i=0;i<12;i++){
     if(i===0){await skip(1.35);await shot('master')}
     let d=await state()
     const sign=d.enemy%2?-1:1
     await swing(sign*23)
     d=await state()
     await skip(Math.max(0,2.6-d.level*.245-d.beat+Math.max(0,d.rest)-.22))
     await sample(0,{alpha:0})
     await host.waitForFunction(()=>Math.abs(window.arcade.session.game.tip.x)<.15)
     await skip(.27)
     if(!(await state()).open)throw Error('No opening '+JSON.stringify(await state()))
     await swing(-sign*23)
     await host.waitForFunction(i=>window.arcade.session.game.cuts>i,i)
     if(i===0)await shot('parry')
     if(i===8)await shot('dragon')
   }
   await host.waitForSelector('#overlay.results')
   await shot('folds')
   await tap(0,'again')
   await phones[0].waitForSelector('[data-id=origin]')
   assert.equal(await host.evaluate(()=>window.arcade.session.game.cuts),0)
 }
}

// Use the live phone for the final phrases. Leave the offline music clock at zero during pre-roll.
export async function frame({host,phones,sample},i){
  if(!i){
    await host.evaluate(()=>window.arcade.session.advance(.1))
    await host.evaluate(()=>{
      const {audio}=window.arcade.session.ctx
      const {step,tone,hit}=audio
      window.startMix=()=>Object.assign(audio,{step,tone,hit})
      audio.step=audio.tone=audio.hit=()=>{}
    })
    for(let n=0;n<24;n++){
      const alpha=n%2?-34:34
      await sample(0,{alpha})
      await host.waitForFunction(sign=>window.arcade.session.ctx.players[0].input.q[2]*sign>.19,Math.sign(alpha))
      await host.evaluate(()=>window.arcade.session.advance(1.02,false))
    }
    await host.evaluate(()=>{
      const s=window.arcade.session
      s.advance(52.3,false)
      window.startMix()
    })
  }
  const angle=39*Math.sin(i*.092+2.2)+9*Math.sin(i*.038)
  if(i%2===0){
    await sample(0,{alpha:angle,beta:-5+6*Math.sin(.06*i)})
    if(i<=214){
      const src=await phones[0].evaluate(()=>document.querySelector('canvas.face').toDataURL('image/jpeg',.92))
      await host.evaluate(async({src,i,angle})=>{
        const img=document.getElementById('handset')||document.body.appendChild(new Image())
        img.id='handset'
        img.style.cssText='position:fixed;z-index:10;left:3%;bottom:6%;height:38vh;border:.75vh solid #171830;border-radius:3vh;box-shadow:0 0 0 .22vh #fff2ce,0 1vh 2vh #130c4270'
        img.style.transform='rotate('+(-angle*.27)+'deg)'
        img.style.opacity=String(Math.min(1,(214-i)/25));img.src=src;await img.decode()
        if(i===214)img.remove()
      },{src,i,angle})
    }
  }
}
