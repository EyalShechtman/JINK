import assert from 'node:assert/strict'
export default async function play({host,phones,n,shot,touch,wait,pair,sample,command,noSensors}){
 const read=()=>host.evaluate(()=>window.arcade.session.game.probe())
 const skip=dt=>host.evaluate(dt=>window.arcade.session.advance(dt),dt)
 const until=async state=>{
  for(let i=0;i<80;i++){
   if((await read())[0].state===state)return
   await skip(.14)
  }
  throw Error(state+' missed, now '+(await read())[0].state)
 }
 if(noSensors){await skip(2.5);await wait(260)}
 await shot('tutorial')
 const id='spool'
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
  await hand('pointerdown')
 }else await host.keyboard.down('Space')
 await until('fight');await wait(170);await shot('fight')
 if(n){
  await hand('pointerdown')
  for(let j=1;j<=175;j++){
   await hand('pointermove',.5+.37*Math.cos(j*.39),.5+.37*Math.sin(j*.39))
   await wait(39)
   if(j%4===0){
    const list=await read()
    if(!list.some(x=>x.state==='fight'))break
    if(list.some(x=>x.state==='fight'&&x.stress>.58))await skip(1.8)
   }
  }
  await hand('pointerup')
 }else {await skip(1.6);await until('landed');await host.keyboard.up('Space')}
 assert.ok((await read())[0].count)
 await wait(760);await shot('peak')
 await skip(3.2)
 if(n===1){
  await phones[0].tap('[data-id=journal]');await wait(215);await shot('logbook')
  await phones[0].tap('[data-id=journal]');await wait(160)
  await phones[0].setViewportSize({width:844,height:390});await wait(220);await shot('wide')
  await phones[0].tap('[data-id=contest]')
 }else if(n>1)await skip(181)
 else {await host.keyboard.down('KeyF');await skip(.04);await host.keyboard.up('KeyF')}
 await host.waitForSelector('#overlay');await Promise.all(phones.map(p=>p.waitForSelector('[data-id=again]')));await shot('results')
}

export async function frame({host,sample,touch,n,wait},i){
 const fish=await host.evaluate(()=>window.arcade.session.game.probe())
 for(let j=0;j<n;j++){
  const f=fish[j]
  if(i===2)await touch(j,'spool',.8,.5)
  if(i===16||f.state==='bite'){
   for(let k=0;k<5;k++){await sample(j,{a:[1,10,4]});await wait(15)}
   if(i===16)await touch(j,'spool',.8,.5,'pointerup')
  }
  if(f.state==='fight'&&i%3===0){
   await sample(j,{gamma:-f.run*27})
   const a=f.age*8
   await touch(j,'spool',.5+.36*Math.cos(a),.5+.36*Math.sin(a),f.age<.08?'pointerdown':'pointermove')
  }
  if(f.state==='landed'&&f.age<.03)await touch(j,'spool',.8,.5,'pointerup')
 }
}
