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
   for(let i=0;i<15;i++){
     if(i===0){await skip(1.35);await shot('master')}
     let d=await state()
     const sign=d.enemy%2?-1:1
     await swing(sign*23)
     d=await state()
     await skip(Math.max(0,2.6-d.level*.245-d.beat+Math.max(0,d.rest)-.22))
     // Hold the guard the strike asks for, sometimes leaning much too far.
     const {ask}=await state()
     await sample(0,{alpha:-ask*(i%2?60:23)})
     await host.waitForFunction(ask=>ask?window.arcade.session.game.tip.x*ask>1:Math.abs(window.arcade.session.game.tip.x)<.15,ask)
     await skip(.27)
     if(!(await state()).open)throw Error('No opening '+JSON.stringify(await state()))
     await swing((ask||-sign)*23)
     await host.waitForFunction(i=>window.arcade.session.game.cuts>i,i)
     if(i===0)await shot('parry')
     if(i===10)await shot('dragon')
   }
   await host.waitForSelector('#overlay.results')
   await shot('folds')
   await tap(0,'again')
   await phones[0].waitForSelector('[data-id=origin]')
   assert.equal(await host.evaluate(()=>window.arcade.session.game.cuts),0)
   assert.equal(await host.evaluate(()=>window.arcade.session.game.mode),'The Five Folds','A rematch keeps the mode')
 }
}

// Phone angles timed to the opening three phrases. Cross back before the crane rises.
const rushMoves=[[0,12],[10,55],[35,-58],[99,-52],[129,52],[162,21],[191,-32],[233,-25],[274,-66],[286,-32],[300,-28],[328,65],[414,73],[439,12],[521,13],[551,-75],[610,-54]]
const foxMoves=[[0,24],[28,35],[47,0],[53,0],[65,-48],[103,-58]]
function tilt(moves,i){
  const j=moves.findIndex(([f])=>f>=i)
  if(j<=0)return moves[j===0?0:moves.length-1][1]
  const [a,x]=moves[j-1],[b,y]=moves[j]
  return x+(y-x)*(i-a)/(b-a)
}
async function skipQuietly(host,seconds){
  await host.evaluate(seconds=>{
    const s=window.arcade.session,{audio}=s.ctx
    const {step,tone,hit}=audio
    audio.step=audio.tone=audio.hit=()=>{}
    try{s.advance(seconds,false)}finally{Object.assign(audio,{step,tone,hit})}
  },seconds)
}

// Record a second take with --fox for the Five Folds insert.
let neutral=0
async function aim({host,sample},angle){
  // A captured frame can take longer than the phone’s automatic recentre delay.
  for(let attempt=0;attempt<3;attempt++){
    await sample(0,{alpha:angle+neutral,g:[60,0,0]})
    const aligned=await host.waitForFunction(a=>Math.abs(window.arcade.session.ctx.players[0].input.q[2]-Math.sin(a*Math.PI/360))<.0001,angle,{timeout:350})
      .catch(e=>{if(e.name!=='TimeoutError')throw e})
    if(aligned)return
    const current=await host.evaluate(()=>Math.asin(window.arcade.session.ctx.players[0].input.q[2])*360/Math.PI)
    neutral+=angle-current
  }
  throw Error('Phone did not reach '+angle+' degrees')
}

export async function frame({host,phones,sample,tap},i){
  const fox=process.argv.includes('--fox')
  if(!i){
    await host.evaluate(()=>window.arcade.session.advance(.1))
    if(fox){
      await tap(0,'folds')
      await host.waitForFunction(()=>window.arcade.session.ctx.players[0].events.some(e=>e.id==='folds'))
      await host.evaluate(()=>window.arcade.session.advance(.05))
    }
  }
  if(!fox&&i===598){
    assert.equal(await host.evaluate(()=>window.arcade.session.game.cuts),13)
    await skipQuietly(host,85)
    await host.waitForSelector('#overlay.results')
    assert.match(await host.locator('#overlay').innerText(),/13 in a row/)
    return
  }
  if(!fox&&i>=598)return
  const angle=tilt(fox?foxMoves:rushMoves,i)
  await aim({host,sample},angle)
  if(fox){
    if(i===0)await skipQuietly(host,1.76)
    if(i===95)assert.equal(await host.evaluate(()=>window.arcade.session.game.cuts),1)
    return
  }
  if(i===521||i===550){
    const state=await host.evaluate(()=>window.arcade.session.game.targets.map(k=>[k.kind,k.mark]))
    assert.ok(state.some(([kind])=>kind==='crane'))
    assert.equal(state.some(([,mark])=>mark!==null),i===521)
  }
  if(i%2===0&&i<=214){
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
