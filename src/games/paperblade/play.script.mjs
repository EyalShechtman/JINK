import assert from 'node:assert/strict'
export default async function play({host,n,sample,wait,shot,phones,command,pair,tap,noSensors,touch}){
 const skip=s=>host.evaluate(t=>window.arcade.session.advance(t),s)
 const cut=()=>host.waitForFunction(()=>window.arcade.session.game.cuts>0)
 const swing=async alpha=>{
   await sample(0,{alpha})
   await host.waitForFunction(a=>window.arcade.session.game.tip.x*Math.sign(a)<-1,alpha)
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
   await skip(2)
   await shot('mid')
   for(let i=0;i<16&&!await host.locator('#overlay').count();i++){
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
export async function frame({sample},i){
  await sample(0,{alpha:32*Math.sin(i*.079),beta:5*Math.sin(i*.063)})
}
