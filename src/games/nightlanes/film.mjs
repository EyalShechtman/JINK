// The inset is the paired pad canvas. Only its presentation angle is animated here.
export async function film({host,phones,touch,sample,slug},i,golfShots){
  const golf=slug==='skylinks',button=golf?'hold':'grip'
  if(!i){
    await host.addStyleTag({content:'#pause{display:none!important}'})
    await host.evaluate(()=>{
      const img=document.createElement('img')
      img.id='paired-pad'
      img.style.cssText='position:fixed;left:6%;top:28%;height:50%;border:6px solid #171833;border-radius:25px;box-shadow:0 8px 25px #18133488;z-index:20;pointer-events:none;transform-origin:50% 60%'
      document.body.append(img)
    })
  }
  const starts=golf?golfShots.map(s=>s.frame):[1,385,710,1040]
  const shot=Math.max(0,starts.findLastIndex(s=>s<=i)),t=i-starts[shot]
  if(t===0){
    const u=golf?golfShots[shot].aim:[.56,.38,.53,.56][shot]
    await touch(0,'aim',u,.5);await touch(0,'aim',u,.5,'pointerup')
    await host.waitForFunction(()=>window.arcade.session.ctx.players[0].buttons.aim?.down===false)
  }
  if(t===9){
    await touch(0,button,.5,.5)
    await host.waitForFunction(id=>window.arcade.session.ctx.players[0].buttons[id]?.down,button)
  }
  const back=golf?golfShots[shot].arc:39,down=14
  const beta=t<=9?0:t<=46?-back*Math.sin((t-9)*Math.PI/74):-back+Math.min(1.5,(t-46)/down)*back
  if(t>=10&&t<=67){
    const gamma=!golf&&shot===2?35*Math.max(0,(t-46)/21):0
    await sample(0,{beta,gamma})
    // Wait for the actual top of the backswing. Adjacent samples can be
    // less than .001 radians apart and missing the peak changes the tempo.
    const pitch=Math.max(-1,beta*Math.PI/180)
    await host.waitForFunction(v=>Math.abs(window.arcade.session.ctx.players[0].input.pitch-v)<.00015,pitch)
  }
  if(t===67){
    await touch(0,button,.5,.5,'pointerup')
    await host.waitForFunction(id=>!window.arcade.session.ctx.players[0].buttons[id]?.down,button)
  }
  if(t===76)await sample(0,{beta:0,gamma:0})
  if(i===0||t>=0&&t<=79){
    const src=t>=0&&t<=77?await phones[0].evaluate(()=>document.querySelector('canvas.face')?.toDataURL('image/jpeg',.92)):null
    await host.evaluate(async({src,t,beta})=>{
      const img=document.getElementById('paired-pad')
      img.style.display=src?'block':'none'
      if(src){
        img.src=src;await img.decode()
        img.style.opacity=String(Math.min(1,(78-t)/11))
        img.style.transform='rotate('+beta*.52+'deg)'
      }
    },{src,t,beta})
  }
}
