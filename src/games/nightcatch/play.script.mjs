import assert from 'node:assert/strict'
export default async function play({host,phones,n,shot,touch,wait,pair,sample,command,noSensors}){
 const read=()=>host.evaluate(()=>window.arcade.session.game.probe())
 const skip=dt=>host.evaluate(dt=>window.arcade.session.advance(dt),dt)
 const until=async state=>{
  for(let i=0;i<80;i++){
   if((await read())[0].state===state)return
   await skip(.14)
  }
  throw Error(state+JSON.stringify(await read()))
 }
 await shot('tutorial')
 const id=noSensors?'substitute':'spool'
 const hand=async(phase,x=.84,y=.5)=>Promise.all(phones.map((_,i)=>touch(i,id,x,y,phase)))
 if(n){
  await hand('pointerdown')
  if(!noSensors)for(let j=0;j<5;j++){await Promise.all(phones.map((_,i)=>sample(i,{a:[8,6,2]})));await wait(13)}
  await hand('pointerup')
 }else {await host.keyboard.down('Space');await wait(120);await host.keyboard.up('Space')}
 await wait(320);await until('wait')
 await shot('water')
 if(command==='check'&&n){
  await pair(0,true);await host.click('#overlay button:enabled');await wait(360)
 }
 await until('bite')
 if(n){
  if(!noSensors)for(let j=0;j<4;j++){await Promise.all(phones.map((_,i)=>sample(i,{a:[0,11,4]})));await wait(15)}
  else await hand('pointerdown')
 }else await host.keyboard.down('Space')
 await until('fight');await wait(170);await shot('fight')
 if(n){
  await hand('pointerdown')
  for(let j=1;j<=175;j++){
   await hand('pointermove',.5+.37*Math.cos(j*.39),.5+.37*Math.sin(j*.39))
   await wait(39)
   if(j%4===0){
    const f=(await read())[0]
    if(f.state!=='fight')break
    if(f.stress>.58)await skip(1.8)
   }
  }
  await hand('pointerup')
 }else {await skip(1.6);await until('landed');await host.keyboard.up('Space')}
 assert.ok((await read())[0].count)
 await shot('peak')
 await skip(3.2)
 if(n===1&&!noSensors){
  await phones[0].setViewportSize({width:844,height:390});await wait(220);await shot('wide')
  await phones[0].tap('[data-id=contest]')
 }else if(n>1)await skip(181)
 else {await host.keyboard.down('KeyF');await skip(.04);await host.keyboard.up('KeyF')}
 await host.waitForSelector('#overlay');await shot('results')
}
