import assert from 'node:assert/strict'
let benchmark=false
export async function busy(){benchmark=true}
export default async function play({host,phones,n,shot,touch,wait,pair,sample,command,noSensors,measure}){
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
 if(n){
  // Let each person strike on their own nibble. Skipping to the first bite
  // can otherwise leave the slower fish behind.
  const hooked=new Set()
  for(let k=0;k<65&&hooked.size<n;k++){
   const list=await read()
   await Promise.all(list.map(async(f,i)=>{
    if(f.state==='fight')hooked.add(i)
    if(f.state==='bite'){
     if(!noSensors)for(let j=0;j<4;j++){await sample(i,{a:[0,11,4]});await wait(15)}
     await touch(i,id,.84,.5,'pointerdown')
    }
   }))
   await wait(70)
  }
  assert.equal(hooked.size,n)
 }else{await until('bite');await host.keyboard.down('Space')}
 await until('fight');await wait(170);await shot('fight')
 if(n){
  let angle=0
  if(benchmark){
   const run=measure(10),start=Date.now()
   while(Date.now()-start<10050){
    const t=(Date.now()-start)/1000
    angle=t*1.28+Math.max(0,t-8)*3.2
    await Promise.all([hand('pointermove',.5+.37*Math.cos(angle),.5+.37*Math.sin(angle)),
      ...phones.map((_,i)=>sample(i,{gamma:11*Math.cos(t*2+i),beta:7*Math.sin(t*3)}))])
    await wait(53)
   }
   await run
  }
  for(let j=1;j<=175;j++){
   angle+=.39
   await hand('pointermove',.5+.37*Math.cos(angle),.5+.37*Math.sin(angle))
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
 if(command==='check'&&n){
  await phones[0].tap('[data-id=again]')
  await host.waitForFunction(()=>!document.querySelector('#overlay')&&window.arcade.session?.game.probe()[0].casts===0)
 }
}


let winding=0,hooked=false,done=false,opened=0
export const cuts=[[0,1020]]
export async function frame({host,phones,sample,touch,wait},i){
 if(i===0){
  await host.addStyleTag({content:`
   #pause{display:none!important}
   #filmPad{width:14vw!important;right:1.7vw!important;bottom:6vh!important;border-color:#fff1c1!important}
   .cinema #filmPad{display:none!important}`})
  await sample(0,{gamma:35,beta:10});await wait(110)
  await touch(0,'spool',.83,.5,'pointerdown')
 }
 if(i%3||done)return
 const [f]=await host.evaluate(()=>window.arcade.session.game.probe())
 const tap=async id=>{
  await touch(0,id,.5,.5,'pointerdown');await wait(44);await touch(0,id,.5,.5,'pointerup');await wait(20)
 }
 if(i===3||i===12)await tap('change')
 if(i===30){
  // Sustain a flick through the simulated phone's regular 16 ms samples.
  await phones[0].evaluate(async()=>{
   const sample=window.sample
   window.sample=()=>sample({a:[16,12,0],gamma:36,beta:0})
   try{await new Promise(resolve=>setTimeout(resolve,95))}
   finally{window.sample=sample}
  })
  await wait(37)
  await touch(0,'spool',.83,.5,'pointerup')
 }
 if(i===69)await sample(0,{gamma:4,beta:0})
 if(f.state==='bite'&&f.age>.36){
  for(let k=0;k<4;k++){await sample(0,{a:[0,12,5],beta:24});await wait(16)}
  await touch(0,'spool',.84,.5,'pointerdown')
 }
 if(f.state==='fight'){
  if(!hooked)console.log('Strike',i,f.id,f.size,f.power,f.x)
  hooked=true
  await sample(0,{gamma:-f.run*29,beta:8+4*Math.sin(f.age*4)})
  winding+=f.stress>.66?.08:.322
  await touch(0,'spool',.5+.36*Math.cos(winding),.5+.36*Math.sin(winding),'pointermove')
 }
 if(f.state==='lost')throw Error('Fish lost')
 if(f.state==='landed'&&hooked){
  console.log('Landing',i)
  hooked=false
  await touch(0,'spool',.84,.5,'pointerup')
  await host.evaluate(()=>document.body.classList.add('cinema'))
 }
 if(f.state==='ready'&&f.count){
  if(!opened&&i<836){await tap('journal');opened=i}
  if(i>=894||!opened){await tap('contest');done=true}
 }
 if(i===1017&&!done)throw Error('No finish on film')

}
