import assert from 'node:assert/strict'
import {bend,clamp} from './physics.ts'
export default async function play({host,phones,n,shot,wait,touch,tap,sample,command,out,pair,noSensors}){
  if(command==='bench'){
    await Promise.all(phones.map((_,i)=>touch(i,'gas',.9,.5)))
    await host.waitForFunction(()=>window.arcade.session.game.cars.every(c=>c.v>24))
    await Promise.all(phones.map((_,i)=>sample(i,{alpha:i%2?22:-22})))
    await Promise.all(phones.map((_,i)=>touch(i,'mode',.5,.5,'pointerdown',2)))
    await wait(340)
    await Promise.all(phones.map((_,i)=>touch(i,'mode',.5,.5,'pointerup',2)))
    await Promise.all(phones.map((_,i)=>phones[i].evaluate(i=>{
      const start=performance.now()
      const timer=setInterval(()=>{
        const t=(performance.now()-start)/1000
        window.sample({alpha:Math.sin(t*2+i)*19})
        if(t>10)clearInterval(timer)
      },50)
    },i)))
    return measure(host)
  }
  if(command==='tour')return tour({host,phones,sample,touch,tap,out})
  await shot('attract')
  if(noSensors){
    await phones[0].waitForSelector('[data-id=substitute]')
    await touch(0,'substitute',.5,.85)
    await touch(0,'throttle',.5,.5,'pointerdown',2)
    await host.waitForFunction(()=>window.arcade.session.game.cars[0].v>6)
    return shot('fallback')
  }
  if(n){
    await sample(0,{alpha:-36})
    await host.waitForFunction(()=>window.arcade.session.game.cars[0].steer>.15)
  }else await host.keyboard.down('ArrowRight')
  await shot('tutorial')
  if(n){
    await sample(0,{alpha:0})
    for(let i=0;i<n;i++)await touch(i,'gas',.88,.5)
  }else{
    await host.keyboard.up('ArrowRight')
    await host.keyboard.down('ArrowUp')
  }
  await host.waitForFunction(()=>window.arcade.session.game.cars[0].v>24)
  await shot('race')
  if(n){
    await sample(0,{alpha:-32})
    await touch(0,'mode',.5,.5,'pointerdown',2)
    await host.waitForFunction(()=>window.arcade.session.game.cars[0].longest>2)
    await wait(310)
    await shot('slide')
    await touch(0,'mode',.5,.5,'pointerup',2)
    await sample(0,{alpha:0})
    await tap(0,'push')
    await shot('peak')
    await phones[0].setViewportSize({width:844,height:390})
    await wait(220)
    await shot('landscape')
    if(command==='check'){
      await pair(0,true)
      await host.waitForSelector('#overlay')
      await tap(0,'pauseGame')
      await host.waitForSelector('#overlay',{state:'detached'})
      await phones[0].waitForSelector('[data-id=gas]')
      await touch(0,'gas',.5,.2)
      await host.waitForFunction(()=>window.arcade.session.ctx.players[0].buttons.gas?.down)
      await host.evaluate(()=>window.arcade.session.advance(186,false))
      assert.ok(await host.evaluate(()=>window.arcade.session.game.cars[0].finish))
      await host.waitForSelector('#overlay')
      await shot('results')
      await tap(0,'again')
      await phones[0].waitForSelector('[data-id=gas]')
    }
  }
}
async function measure(host){
  const summary=await host.evaluate(async()=>{
    const session=window.arcade.session
    const next=()=>new Promise(requestAnimationFrame)
    const start=await next(),frames=[]
    let last=start
    while(last-start<10000){
      const now=await next()
      frames.push(now-last);last=now
    }
    frames.sort((a,b)=>a-b)
    const tail=frames.slice(-Math.ceil(frames.length*.01))
    return {frames:frames.length,median:1000/frames[frames.length>>1],
      low:1000*tail.length/tail.reduce((a,b)=>a+b),time:session.ctx.now(),
      width:session.ctx.screen.gl.domElement.width}
  })
  console.log('Busy play',summary)
}
async function steer({host,touch,tap,sample},k){
  const c=await host.evaluate(()=>window.arcade.session.game.cars[0])
  if(c.finish)return false
  if(!k){
    await touch(0,'gas',.9,.5)
    await host.waitForFunction(()=>window.arcade.session.ctx.players[0].buttons.gas?.down)
  }
  const wheel=k>=108&&k<168?.31:k>=168&&k<192?-.28:clamp(bend(c.s+6,0)*.56-c.x*.086-c.lateral*.021,.8)
  const alpha=-Math.sign(wheel)*(.035+1.36*Math.abs(wheel)**(1/1.18))*180/Math.PI
  await sample(0,{alpha})
  if(k===108)await touch(0,'mode',.5,.5,'pointerdown',2)
  if(k===132)await touch(0,'mode',.5,.5,'pointerup',2)
  if(k>=216&&c.reserve>=1)await tap(0,'push')
  await host.waitForFunction(w=>Math.abs(window.arcade.session.ctx.players[0].input.wheel-w)<.012,wheel)
  return true
}
async function tour(api){
  const {host,out}=api
  for(let k=0;k<10800;k+=12){
    const moving=await steer(api,k)
    const photo=k%216===0||[144,168,180,552,576,936,3144].includes(k)||!moving
    await host.evaluate(render=>{
      for(let j=0;j<12;j++)window.arcade.session.advance(1/60,render&&j===11)
    },photo)
    if(photo)await host.screenshot({path:out+'/run'+String(k).padStart(5,'0')+'.jpg',quality:94})
    if(!moving)break
  }
  await host.waitForSelector('#overlay')
  console.log(await host.locator('#overlay').innerText())
}
// Keep each recorded shot at game speed. Run the intervening course on the
// same pad, omitting the cut from the offline mix and the picture together.
async function cut(api,start,end){
  await api.host.evaluate(()=>{
    const audio=window.arcade.session.ctx.audio
    window.restoreMix=audio.step
    audio.step=()=>{}
  })
  try{
    for(let k=start;k<end;k+=12){
      if(!await steer(api,k))break
      await api.host.evaluate(()=>{
        for(let n=0;n<12;n++)window.arcade.session.advance(1/60,false)
      })
    }
  }finally{
    await api.host.evaluate(()=>window.arcade.session.ctx.audio.step=window.restoreMix)
  }
}
async function inset({host,phones},i){
  if(i===0){
    await host.addStyleTag({content:'#pause{display:none!important}'})
    await host.evaluate(()=>{
      const img=document.createElement('img')
      img.id='live-pad'
      img.style.cssText='position:fixed;right:5%;bottom:10%;z-index:4;border:.6vmin solid #101731;border-radius:2.4vmin;box-shadow:0 1vmin 2vmin #14283c66;pointer-events:none'
      document.body.append(img)
    })
  }
  if(i===288)await host.locator('#live-pad').evaluate(e=>e.remove())
  if(i>=288||i%3)return
  const data=await phones[0].locator('canvas.face').evaluate(c=>c.toDataURL('image/jpeg',.93))
  await host.evaluate(async({data,i})=>{
    const img=document.getElementById('live-pad'),s=window.arcade.session.ctx.players[0].input
    img.src=data;await img.decode()
    const wide=img.naturalWidth>img.naturalHeight
    img.style.width=wide?'22vw':'10vw'
    img.style.transform='perspective(55vw) rotateZ('+(wide?s.wheel*1.36:s.roll*.72)+'rad) rotateX('+(wide?0:s.pitch)+'rad)'
    img.style.opacity=String(Math.min(1,(288-i)/18))
  },{data,i})
}
export async function frame(api,i){
  if(!i)await cut(api,0,84)
  if(i===528)await cut(api,612,768)
  if(i===780)await cut(api,1020,6132)
  const k=i+(i<528?84:i<780?240:5352)
  if(k%12===0)await steer(api,k)
  if([48,68,96,130,160,214,372,637,875].includes(i)){
    const hide=await api.host.addStyleTag({content:'#stage>*:not(canvas),#pause,#live-pad{visibility:hidden}'})
    await api.host.screenshot({path:api.out+'/poster-'+i+'.jpg',quality:98})
    await hide.evaluate(el=>el.remove())
  }
  await inset(api,i)
}
