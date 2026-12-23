export async function strike(phone,a){
 await phone.evaluate(a=>new Promise(resolve=>{
 let i=0
 function swing(){window.sample({a});if(++i<7)requestAnimationFrame(swing);else resolve()}
 swing()
 }),a)
}
export default async function play({host,n,phones,wait,shot,tap,noSensors,pair,command}){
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
export async function frame({phones,tap,sample},i){
  if(i===0||i===58||i===216)await Promise.all(phones.map(p=>strike(p,i===0?[0,0,-9]:[9,0,0])))
  if(i===116)await sample(0,{gamma:28})
  if(i===142)await sample(0,{gamma:0})
  if([149,252,292].includes(i))await tap(0,'star')
}
