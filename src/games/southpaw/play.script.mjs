export async function strike(phone,a){
 await phone.evaluate(a=>new Promise(resolve=>{
 let i=0
 function swing(){window.sample({a});if(++i<7)requestAnimationFrame(swing);else resolve()}
 swing()
 }),a)
}
export default async function play({host,n,phones,wait,shot,tap,noSensors,pair,command,measure,out}){
  if(process.argv.includes("--tour"))return tour({host,tap,phones,out})
  const state=()=>host.evaluate(()=>window.arcade.session.game.state)
  await shot('tutorial')
  if(!n){await host.keyboard.down('Space');await wait(100);await host.keyboard.up('Space')}
  else for(const [i,p] of phones.entries())if(noSensors)await tap(i,'cross');else await strike(p,[0,0,-8])
  await wait(440)
  if((await state()).phase==='practice')for(let i=0;i<n;i++)await tap(i,'cross')
  await host.waitForFunction(()=>window.arcade.session.game.state.phase==='fight')
  await shot('fight')
  if(n)await tap(0,'star');else await host.keyboard.down('KeyU')
  await wait(115)
  await shot('peak')
  if(n){
    await phones[0].setViewportSize({width:844,height:390})
    await wait(180)
    await shot('wide')
    await phones[0].setViewportSize({width:390,height:844})
  }
  if(measuring){
    const timer=measure(10)
    const start=Date.now()
    for(let i=0;Date.now()-start<10000;i++){
      await Promise.all(phones.map(async(_,j)=>{
        if((i+j)%4===1)await strike(phones[j],[7,2,0])
        else await tap(j,(i+j)%3?'cross':'star')
      }))
      await wait(335)
    }
    await timer
  }
  if(command!=='check')return
  if(!n){
    await host.evaluate(()=>window.arcade.session.advance(200,false))
    await shot('results')
    return
  }
  await pair(0,true)
  await host.waitForSelector('#overlay')
  await tap(0,'pauseGame')
  await host.waitForSelector('#overlay',{state:'detached'})
  await phones[0].waitForSelector('[data-id=cross]')
  await tap(0,'cross')
  await wait(350)
  await host.evaluate(()=>window.arcade.session.advance(200,false))
  await host.waitForSelector('#overlay')
  await phones[0].waitForSelector('[data-id=again]')
  await shot('results')
  await tap(0,'again')
  await phones[0].waitForSelector('[data-id=cross]')
  if(n===1&&!noSensors){
    await tap(0,'bag')
    await host.waitForFunction(()=>window.arcade.session.game.state.bag)
    await shot('bag')
  }
}
let measuring=false
export async function busy(){measuring=true}
export async function frame({host,phones,sample,tap,touch,out},i){
  if(!i)await host.addStyleTag({content:'#pause{visibility:hidden}'})
  if(i===12||i===85||i===183)await touch(0,'cross',.5,.5,'pointerup',7)
  if(i===129||i===155){
    await sample(0,{gamma:i===129?29:0})
    await host.waitForFunction(lean=>Math.abs(window.arcade.session.ctx.players[0].input.roll)>.2===lean,i===129)
  }
  if(!i||i%49===24){
    const {state,stats}=await host.evaluate(()=>{const {state,stats}=window.arcade.session.game;return {state,stats}})
    if(!i||state.phase==='fight'){
      const star=stats[0].stars===3
      if(i===24||i===122||i===367)await strike(phones[0],[8,0,1])
      else if(i<192)await touch(0,'cross',.5,.5,'pointerdown',7)
      else await tap(0,star?'star':'cross')
      if(!await host.evaluate(()=>window.arcade.session.ctx.players[0].events.some(e=>e.down||e.type==='swing')))await tap(0,'cross')
      await host.waitForFunction(()=>window.arcade.session.ctx.players[0].events.length>0)
    }
    console.log(i,state.phase,stats[1].hp)
  }
  if(i<192&&i%4===0)await phones[0].screenshot({path:out+'/hand'+i/4+'.png'})
}
async function tour({host,tap,phones,out}){
  let frame=0
  for(let k=0;k<210;k++){
    const {state:s,stats:[a]}=await host.evaluate(()=>{const {state,stats}=window.arcade.session.game;return {state,stats}})
    if(s.phase==='done')break
    if(s.phase==='practice'||s.phase==='fight'||s.down===0&&s.phase==='down'){
      if(s.phase==='fight'&&s.level===1&&k%2===0&&a.stars<3)await strike(phones[0],[1,-8,0])
      else await tap(0,a.stars===3||s.phase==='fight'&&s.level===2&&k%2?'star':'cross')
      if(!await host.evaluate(()=>window.arcade.session.ctx.players[0].events.length))await tap(0,"cross")
      await host.waitForFunction(()=>window.arcade.session.ctx.players[0].events.length)
    }
    await host.evaluate(()=>window.arcade.session.advance(.72))
    if(k%5===0){
      console.log(k,s.level,s.phase)
      await host.screenshot({path:out+'/tour'+(frame++)+'.jpg',quality:90})
    }
  }
  await host.waitForSelector('#overlay')
  await host.screenshot({path:out+'/ending.jpg'})
}
