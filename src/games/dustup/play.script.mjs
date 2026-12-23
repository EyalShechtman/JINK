import assert from 'node:assert/strict'
export default async function play({host,n,touch,shot,tap,wait,phones,pair,command,measure,out}){
  if(process.argv.includes("--tour"))return tour({host,touch,tap,out})
  const advance=seconds=>host.evaluate(s=>window.arcade.session.advance(s),seconds)
  if(command==='check'&&n){
    const label=await host.evaluate(()=>{
      const {session,pause}=window.arcade,p=session.ctx.players[0]
      const original={name:p.name,seat:p.seat,animal:p.animal,connected:true}
      pause(true)
      p.updateSeat({...original,name:'NewPilot'})
      const text=document.querySelector('#stage').textContent
      p.updateSeat(original)
      pause(false)
      return text
    })
    assert.match(label,/NewPilot/)
  }
  await shot('tutorial')
  if(n)await touch(0,'steer',.07,.5);else await host.keyboard.down('ArrowDown')
  await wait(380)
  if(n)await touch(0,'steer',.07,.5,'pointerup');else await host.keyboard.up('ArrowDown')
  await advance(2.7)
  await host.waitForFunction(()=>window.arcade.session.game.state.phase==='race')
  await shot('race')
  if(n){
    await Promise.all(phones.map(async(_,j)=>{
      const a=2*Math.PI*j/Math.max(4,n)
      await touch(j,'steer',.5-.43*Math.cos(a),.5+.43*Math.sin(a))
      await tap(j,'dash')
      await touch(j,'steer',.5,.5,'pointerup')
    }))
  }else await host.keyboard.down('Space')
  await wait(220)
  await shot('peak')
  if(command!=="check"&&!measuring)return
  if(!n){
    await advance(220)
    await shot('results')
    return
  }
  await phones[0].setViewportSize({width:844,height:390})
  await wait(200)
  await shot('wide')
  await phones[0].setViewportSize({width:390,height:844})
  await pair(0,true)
  await host.waitForSelector('#overlay')
  await tap(0,'pauseGame')
  await host.waitForSelector('#overlay',{state:'detached'})
  await phones[0].waitForSelector('[data-id=dash]')
  await host.waitForFunction(()=>{
    const {trucks,state}=window.arcade.session.game,t=trucks[0]
    return state.phase==='race'&&!t.fall&&(t.bird||t.y===0)
  })
  await tap(0,'hop')
  await host.waitForFunction(()=>window.arcade.session.game.trucks[0].y>0)
  for(let mode=1;mode<=2;mode++){
    for(let i=0;i<24;i++){
      const state=await host.evaluate(()=>window.arcade.session.game.state)
      if(state.mode===mode)break
      await advance(3.6)
    }
    assert.equal(await host.evaluate(()=>window.arcade.session.game.state.mode),mode)
    await advance(9)
    if(mode===2&&measuring)await rally({host,phones,touch,wait,measure})
    await shot(mode===1?'hat':'paint')
  }
  await advance(70)
  await phones[0].waitForSelector('[data-id=again]')
  await shot('results')
  await tap(0,'again')
  await phones[0].waitForSelector('[data-id=dash]')
}
let measuring=false
export async function busy(){measuring=true}
async function rally({host,phones,touch,wait,measure}){
  const duration=measure(10)
  const start=Date.now()
  for(let k=0;Date.now()-start<10100;k++){
    const trucks=await host.evaluate(()=>window.arcade.session.game.trucks)
    await Promise.all(phones.map(async(_,i)=>{
      const a=i*Math.PI/4+k*.41,t=trucks[i]
      const angle=Math.atan2(Math.sin(a)*5-t.x,Math.cos(a)*4-t.z)
      await touch(i,'steer',.5-.47*Math.cos(angle),.5+.47*Math.sin(angle),k?'pointermove':'pointerdown')
      if((k+i)%5===0){
        const button=k%3?'dash':'hop'
        await touch(i,button,.5,.5,'pointerdown',2)
        await touch(i,button,.5,.5,'pointerup',2)
      }
    }))
    await wait(240)
  }
  await duration
  await Promise.all(phones.map((_,i)=>touch(i,'steer',.5,.5,'pointerup')))
}
// Run four drivers into the middle, circle, then charge through the pack.
export function steer(t,j,i){
  const a=j*Math.PI/2+i*.018
  let x=Math.sin(a)*5,z=Math.cos(a)*4
  if(i<35||i>=155&&i<184||i>=420&&i<450){x=z=0}
  if(i>760&&j){x=t.x*4;z=t.z*4}
  const angle=Math.atan2(x-t.x,z-t.z)
  const push=Math.min(.93,Math.hypot(x-t.x,z-t.z)*.34)
  return {x:push*Math.sin(angle),z:push*Math.cos(angle),
    dash:[4,164,433].includes(i)||i===790&&j>0,hop:i===305+j*14,brake:false}
}
export async function frame({host,n,phones,out,touch},i){
  if(!i)await host.addStyleTag({content:'#pause{visibility:hidden}'})
  if(i===18||i===178)await Promise.all(phones.map((_,j)=>touch(j,'dash',.5,.5,'pointerup',2)))
  if(i%12===0||[4,164,433,790,305,319,333,347].includes(i)){
    const {trucks,state}=await host.evaluate(()=>{const {trucks,state}=window.arcade.session.game;return {trucks,state}})
    await Promise.all(phones.map(async(_,j)=>{
      const c=steer(trucks[j],j,i)
      await touch(j,'steer',.5-c.z*.5,.5+c.x*.5,i?'pointermove':'pointerdown')
      if(c.dash||c.hop){
        const key=c.dash?'dash':'hop'
        await touch(j,key,.5,.5,'pointerdown',2)
        if(i>192)await touch(j,key,.5,.5,'pointerup',2)
      }
    }))
    if(i%60===0)console.log(i,state.phase,state.winner,trucks.map(c=>+c.bird))
  }
  if(i<192&&i%4===0)await phones[0].screenshot({path:out+'/hand'+i/4+'.png'})
}
async function tour({host,touch,tap,out}){
  for(let i=0;i<260;i++){
    const {state:s,trucks:[t]}=await host.evaluate(()=>{const {state,trucks}=window.arcade.session.game;return {state,trucks}})
    if(s.phase==='done')break
    const a=Math.atan2(4*Math.sin(i)-t.x,4*Math.cos(i)-t.z)
    await touch(0,'steer',.5-.34*Math.cos(a),.5+.34*Math.sin(a),i?'pointermove':'pointerdown')
    if(i%3===0)await tap(0,i%2?'dash':'hop')
    await host.evaluate(()=>window.arcade.session.advance(.98))
    if(i%5===0)await host.screenshot({path:out+'/tour'+(i/5)+'.jpg',quality:90})
  }
  await host.waitForSelector('#overlay')
  await host.screenshot({path:out+'/ending.jpg'})
}
