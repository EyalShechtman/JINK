// Run with four real pad pages. Sample presentation intervals during sustained play.
export async function measure({slug,host,phones,touch,tap,wait}){
  const golf=slug==='skylinks',button=golf?'hold':'grip'
  if(golf)for(let j=1;j<=2;j++){
    await tap(0,'mode')
    await host.waitForFunction(m=>window.arcade.session.game.mode===m,j)
  }
  await host.evaluate(async()=>{
    for(let i=0;i<150;i++)await new Promise(requestAnimationFrame)
  })
  const play=async i=>{
    if(!golf){
      await touch(i,'aim',.56,.5)
      await touch(i,'aim',.56,.5,'pointerup')
    }
    await touch(i,button,.5,.5)
    await wait(golf?560:270)
    await touch(i,button,.5,.5,'pointerup')
  }
  async function hit(){
    if(golf){
      const status=await host.evaluate(()=>window.arcade.session.game.status)
      await Promise.all(phones.map((_,i)=>!status[i].done&&!status[i].flying?play(i):null))
    }else{
      const i=await host.evaluate(()=>{const g=window.arcade.session.game;return g.state==='aim'?g.turn:-1})
      if(i>=0)await play(i)
    }
  }
  await hit()
  const samples=host.evaluate(()=>new Promise(resolve=>{
    let start=0,prev=0
    const rows=[]
    function frame(t){
      if(!start)start=t
      const s=window.arcade.session
      if(prev)rows.push([t-start,t-prev,s.game.status?.filter(a=>a.flying).length??(s.game.state==='aim'?0:1)])
      prev=t
      if(t-start<14000)requestAnimationFrame(frame)
      else resolve(rows)
    }
    requestAnimationFrame(frame)
  }))
  const start=Date.now()
  while(Date.now()-start<14000){await wait(70);await hit()}
  const rows=await samples
  let best=[],max=-1
  for(const [t] of rows){
    if(t<10000)continue
    const slice=rows.filter(([end])=>end>t-10000&&end<=t)
    const busy=slice.reduce((sum,[,ms,count])=>sum+ms*count,0)
    if(busy>max){best=slice;max=busy}
  }
  const d=best.map(r=>r[1]).sort((a,b)=>a-b)
  console.log(slug,{frames:d.length,activePlayerSeconds:max/1000,median:1000/d[Math.floor(d.length*.5)],low1:1000/d[Math.ceil(d.length*.99)-1],worst:d.at(-1)})
}
