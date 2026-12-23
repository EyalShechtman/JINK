import assert from 'node:assert/strict'
export default async function play({host,n,touch,shot,tap,wait,phones,pair,command,measure,out}){
  const advance=seconds=>host.evaluate(s=>window.arcade.session.advance(s),seconds)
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
export async function frame({touch,tap,n},i){
  for(let j=0;j<n;j++){
    if(i%38===0){
      const a=2*Math.PI*j/Math.max(4,n)+i/80
      await touch(j,'steer',.5-.41*Math.cos(a),.5+.41*Math.sin(a),i?'pointermove':'pointerdown')
    }
    if(i===172||i===300)await tap(j,'dash')
    if(i===230)await tap(j,'hop')
  }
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
