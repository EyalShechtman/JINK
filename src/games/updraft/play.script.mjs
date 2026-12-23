import assert from 'node:assert/strict'
import {clamp,wrap,distance} from './physics.ts'
export default async function play({host,phones,n,sample,shot,tap,pair,command,out,wait,touch,noSensors}){
  if(command==='bench'){
    await tap(0,'flap')
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].z< -40)
    await Promise.all(phones.map((_,i)=>phones[i].evaluate(i=>{
      const start=performance.now()
      const timer=setInterval(()=>{
        const t=(performance.now()-start)/1000
        window.sample({gamma:Math.cos(t*1.6)*(i?-5:5),beta:t<3?-5:1})
        if(t>10)clearInterval(timer)
      },50)
    },i)))
    return measure(host)
  }
  if(command==='tour')return tour({host,phones,sample,touch,tap,out})
  await shot('attract')
  if(noSensors){
    await phones[0].waitForSelector('[data-id=substitute]')
    await tap(0,'lift')
    await touch(0,'substitute',.8,.6)
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].heading>.1)
    return shot('fallback')
  }
  if(n){
    await sample(0,{gamma:28,beta:-11})
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].bank>.32)
  }else await host.keyboard.down('ArrowRight')
  await shot('tutorial')
  if(n){
    await sample(0,{gamma:0,beta:-7})
    await tap(0,'flap')
  }else{
    await host.keyboard.up('ArrowRight');await host.keyboard.press('Space',{delay:90})
  }
  await host.waitForFunction(()=>window.arcade.session.game.planes[0].z< -26)
  await shot('glide')
  if(n){
    await sample(0,{gamma:0,beta:-11})
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].flap===0)
    for(let j=0;j<6;j++){await sample(0,{a:[0,0,11]});await wait(9)}
    await sample(0,{gamma:0,beta:0})
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].flap>.1)
    await host.waitForFunction(()=>window.arcade.session.game.planes[0].z< -123)
    await shot('peak')
    await phones[0].setViewportSize({width:844,height:390})
    await wait(240)
    await shot('landscape')
    if(command==='check'){
      await phones[0].setViewportSize({width:390,height:844})
      await pair(0,true)
      await host.waitForSelector('#overlay')
      await tap(0,'pauseGame')
      await host.waitForSelector('#overlay',{state:'detached'})
      await phones[0].waitForSelector('[data-id=flap]')
      await wait(350)
      await sample(0,{gamma:21})
      await host.waitForFunction(()=>window.arcade.session.game.planes[0].bank>.1)
      await host.evaluate(()=>window.arcade.session.advance(181,false))
      await host.waitForSelector('#overlay')
      assert.equal(await host.evaluate(()=>window.arcade.session.ctx.players[0].seat),1)
      await shot('results')
      await tap(0,'again')
      await phones[0].waitForSelector('[data-id=flap]')
      // Replay controller packets on a fresh rematch, steering only by the visible objective.
      const end=await host.evaluate(()=>{
        const s=window.arcade.session,p=s.ctx.players[0],f=s.game.planes[0]
        for(let k=0;k<10800&&!f.done;k++){
          const goal=s.game.goal,x=goal.x-f.x,z=f.z-goal.z
          const delta=Math.atan2(x,z)-f.heading
          const limit=(v,m)=>Math.min(m,Math.max(-m,v))
          p.accept({type:'motion',seq:p.seq+1,roll:limit(Math.atan2(Math.sin(delta),Math.cos(delta))*2.7,.8),
            pitch:limit((goal.y-f.y)/Math.max(12,Math.hypot(x,z))+.044-f.lift/f.v,.45)})
          if(!k||!f.flap&&(f.v<13||f.y<goal.y-14))p.accept({type:'flick',direction:[0,0,1],power:.8})
          s.advance(1/60,false)
        }
        return {mail:f.mail,landed:f.landed,ring:f.ring,done:f.done}
      })
      console.log('Route',end)
      assert.ok(n===1?end.landed&&end.mail===7:end.ring===18)
      await shot('finish')
      await tap(0,'again')
      await phones[0].waitForSelector('[data-id=flap]')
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
async function steer({host,tap,sample},k){
  const [f,g]=await host.evaluate(()=>{
    const game=window.arcade.session.game
    return [game.planes[0],game.goal]
  })
  if(f.done)return false
  const roll=clamp(wrap(Math.atan2(g.x-f.x,f.z-g.z)-f.heading)*2.7,.8)
  const pitch=clamp((g.y-f.y)/Math.max(12,distance(f,g))+.044-f.lift/f.v,.45)
  if(!k||!f.flap&&(f.v<13||f.y<g.y-14))await tap(0,'flap')
  await sample(0,{gamma:Math.asin(clamp(Math.sin(roll)/Math.cos(pitch)))*180/Math.PI,beta:pitch*180/Math.PI})
  await host.waitForFunction(([r,p])=>{
    const input=window.arcade.session.ctx.players[0].input
    return Math.abs(input.roll-r)<.012&&Math.abs(input.pitch-p)<.012
  },[roll,pitch])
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
  if(i===576)await cut(api,576,2688)
  const k=i+(i<576?0:2112)
  if(k%12===0)await steer(api,k)
  if([26,94,156,172,192,244,348,468,624,944].includes(i)){
    const hide=await api.host.addStyleTag({content:'#stage>*:not(canvas),#pause,#live-pad{visibility:hidden}'})
    await api.host.screenshot({path:api.out+'/poster-'+i+'.jpg',quality:98})
    await hide.evaluate(el=>el.remove())
  }
  await inset(api,i)
}
