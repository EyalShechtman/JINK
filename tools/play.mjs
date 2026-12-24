// node tools/play.mjs shot tilthouse --phones 2 --port 4300
import {createServer} from 'node:http'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {existsSync,mkdirSync,readdirSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {homedir} from 'node:os'
import {chromium} from 'playwright-core'
import sirv from 'sirv'
import assert from 'node:assert/strict'
import {normalize} from './loudness.mjs'
import {attachRelay} from '../remote/relay.mjs'
const [command='shot',slug='tilthouse',...args]=process.argv.slice(2)
const opt=(key,fallback)=>args.includes('--'+key)?args[args.indexOf('--'+key)+1]:fallback
const port=+opt('port',4300),n=+opt('phones',1),video=command==='video'
const out=resolve(opt('out',process.env.PANE_SCRATCH_DIR||'.pane/scratch'),slug)
mkdirSync(out,{recursive:true})
const cache=homedir()+'/Library/Caches/ms-playwright/'
const installed=readdirSync(cache).filter(s=>/^chromium-\d+$/.test(s)).sort().reverse()
  .map(s=>cache+s+'/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing').find(p=>existsSync(p))
const dev=args.includes('--dev')?await (await import('vite')).createServer({server:{middlewareMode:true,hmr:false,ws:false}}):null
const server=createServer(dev?.middlewares||sirv(opt('dist','dist')))
attachRelay(server)
server.listen(port,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+port
let browser,ff
const errors=[]
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||installed,headless:true,
    args:['--use-angle=metal','--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--autoplay-policy=no-user-gesture-required']})
  async function page(width,height,phone=false){
    const p=await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone})
    p.setDefaultTimeout(10000)
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon')){errors.push(m.text());console.error(m.location().url.split('#')[0],m.text().slice(0,200))}})
    if(phone&&!args.includes('--no-sensors'))await p.addInitScript(iphone=>{
      let current={alpha:0,beta:0,gamma:0}
      window.sample=(data={})=>{
        const {a=[0,0,0],g=[0,0,0],...pose}=data
        Object.assign(current,pose)
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',current))
        const [b,c]=[current.beta,current.gamma].map(v=>v*Math.PI/180)
        // iPhones report every acceleration with the opposite sign.
        const axes=v=>{const [x,y,z]=v.map(n=>iphone?-n:n);return {x,y,z}}
        const up=[-Math.cos(b)*Math.sin(c),Math.sin(b),Math.cos(b)*Math.cos(c)]
        window.dispatchEvent(new DeviceMotionEvent('devicemotion',{acceleration:axes(a),accelerationIncludingGravity:axes(a.map((v,i)=>v+9.81*up[i])),rotationRate:{alpha:g[0],beta:g[1],gamma:g[2]},interval:16}))
      }
      setInterval(()=>window.sample(),16)
    },args.includes('--iphone'))
    return p
  }
  const host=await page(+opt('width',1440),+opt('height',900)),phones=[]
  const suffix='?harness'+(video||args.includes('--capture')?'&capture&seconds='+(+opt('frames',480)/60):'')
  await host.goto(origin+'/'+(args.includes('--hub')?'':slug+'/')+suffix)
  await host.waitForFunction(()=>window.arcade?.url)
  async function pair(i,reload=false){
    const p=phones[i]??=await page(390,844,true)
    if(reload)await p.reload()
    else await p.goto(i===1?origin+'/pad/':await host.evaluate(()=>window.arcade.url))
    if(i===1)await p.fill('#code',await host.evaluate(()=>window.arcade.url.split('#')[1].slice(0,4)))
    await p.fill('#name',['Pip','Bun','Kai','Jo','Alex','Max','Uma','Kit'][i])
    await p.selectOption('select',{index:i%6})
    await p.tap('form button')
    await p.waitForSelector('section')
  }
  for(let i=0;i<n;i++)await pair(i)
  const wait=ms=>host.waitForTimeout(ms)
  const sample=(i,data)=>phones[i].evaluate(d=>window.sample(d),data)
  const tap=(i,id)=>phones[i].tap('[data-id="'+id+'"]')
  async function shot(name){
    if(video)return
    await host.screenshot({path:out+'/'+name+'-'+n+'.jpg',quality:93})
    for(const [i,p] of phones.entries())await p.screenshot({path:out+'/'+name+'-'+n+'-pad'+i+'.png'})
  }
  async function start(){
    if(n)await tap(0,'start');else{
      await host.click('#try')
      await host.click('#start')
    }
    await host.waitForFunction(()=>!!window.arcade.session)
    await wait(350)
  }
  async function advance(frames=1){
    await host.evaluate(count=>{for(let i=0;i<count;i++)window.arcade.session.advance(1/60)},frames)
  }
  async function measure(seconds=10){
    const stats=await host.evaluate(async seconds=>{
      const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      let prev=await raf(),start=prev
      const gaps=[]
      while(prev-start<seconds*1000){
        const now=await raf()
        gaps.push(now-prev);prev=now
      }
      gaps.sort((a,b)=>a-b)
      return {frames:gaps.length,seconds:(prev-start)/1000,median:1000/gaps[Math.floor(gaps.length*.5)],low1:1000/gaps[Math.ceil(gaps.length*.99)-1]}
    },seconds)
    console.log('Play FPS (median and 1st percentile)',stats)
  }
  const api={measure,host,phones,shot,start,sample,tap,wait,pair,advance,command,slug,n,origin,suffix,out,noSensors:args.includes('--no-sensors'),
    touch:async(i,id,x,y,phase='pointerdown',pointerId=1)=>phones[i].locator('[data-id="'+id+'"]').evaluate((b,{x,y,phase,pointerId})=>{
      const r=b.getBoundingClientRect()
      b.dispatchEvent(new PointerEvent(phase,{bubbles:true,pointerId,pointerType:'touch',clientX:r.x+x*r.width,clientY:r.y+y*r.height}))
    },{x,y,phase,pointerId})}
  const script=await import('../src/games/'+slug+'/play.script.mjs')
  if(video){
    const frames=+opt('frames',480)
    const cuts=args.includes('--highlights')?script.cuts:[[0,frames]]
    assert.ok(cuts.at(-1)[1]<=frames)
    ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','60','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf',opt('crf','23'),'-movflags','+faststart',out+'/picture.mp4'],{stdio:['pipe','inherit','inherit']})
    await start()
    for(let frame=0;frame<frames;frame++){
      await script.frame?.(api,frame)
      await advance()
      if(!cuts.some(([a,b])=>frame>=a&&frame<b))continue
      if(args.includes('--show-pad')&&frame%6===0){
        const src=await phones[0].screenshot({type:'jpeg',quality:88})
        await host.evaluate(async data=>{
          let pad=document.querySelector('#filmPad')
          if(!pad){
            pad=document.createElement('img');pad.id='filmPad'
            pad.style.cssText='position:fixed;right:1.5vw;bottom:7vh;width:14vw;border:.55vw solid #211d43;border-radius:2vw;box-shadow:0 1vh 2vh #17113080;z-index:4'
            document.body.append(pad)
          }
          pad.src='data:image/jpeg;base64,'+data
          await pad.decode()
        },src.toString('base64'))
      }
      const buf=await host.screenshot({type:'jpeg',quality:94})
      if(!ff.stdin.write(buf))await once(ff.stdin,'drain')
    }
    ff.stdin.end()
    assert.equal((await once(ff,'exit'))[0],0)
    const audio=await host.evaluate(seconds=>window.arcade.session.ctx.audio.soundtrack(seconds),frames/60)
    const pcm=Buffer.from(audio,'base64'),stride=44100*2/60
    normalize(out+'/picture.mp4',out+'/play.mp4',Buffer.concat(cuts.map(([a,b])=>pcm.subarray(a*stride,b*stride))))
    unlinkSync(out+'/picture.mp4')
    const loop=spawn('ffmpeg',['-loglevel','error','-y','-i',out+'/play.mp4','-t',opt('loop','6'),'-an','-vf','scale=720:-2','-movflags','+faststart',out+'/loop.mp4'])
    assert.equal((await once(loop,'exit'))[0],0)
  }else{
    if(args.includes('--hub')){
      if(n&&!args.includes('--no-sensors')){
        await host.locator('a[href="/'+slug+'/"]').first().evaluate(a=>a.scrollIntoView({block:'center'}))
        const aim=await host.locator('a[href="/'+slug+'/"]').evaluate(a=>{
          const r=a.getBoundingClientRect()
          return {alpha:-(2*(r.x+r.width/2)/innerWidth-1)*.59*180/Math.PI,
            beta:-(2*(r.y+r.height/2)/innerHeight-1)*.44*180/Math.PI}
        })
        await sample(0,aim)
        await host.waitForSelector('a.aim[href="/'+slug+'/"]')
        await tap(0,'select')
      }else
      await host.locator('a[href="/'+slug+'/"]').click()
      if(n)await phones[0].waitForSelector('[data-id=start]')
    }
    await shot('lobby')
    await start()
    if(command==='check'){
      const stats=await host.evaluate(async()=>{
        const gl=window.arcade.session.ctx.screen.gl.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
        const t=performance.now()
        for(let i=0;i<120;i++)await new Promise(requestAnimationFrame)
        return {fps:120000/(performance.now()-t),gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}
      })
      console.log(stats)
    }
    if(args.includes('--busy'))await script.busy(api)
    await script.default(api)
    if(command==='check'){
      const memory=[]
      for(let i=0;i<3;i++){
        await host.evaluate(()=>window.arcade.go('/'))
        assert.equal(await host.locator('#stage canvas').count(),0)
        await host.locator('a[href="/'+slug+'/"]').click()
        if(n)await phones[0].waitForSelector('[data-id=start]')
        await start()
        memory.push(await host.evaluate(()=>({...window.arcade.session.ctx.screen.gl.info.memory})))
      }
      console.log('GL after remounts',memory)
      for(const k of ['textures','geometries'])assert.ok(memory[2][k]<=memory[0][k]+1,'Leaked '+k)
      if(slug==='tilthouse'&&n>=2){
        const url=await host.evaluate(()=>window.arcade.url)
        await host.reload()
        await host.waitForFunction(n=>window.arcade?.seats.size===n,n)
        assert.ok(await host.evaluate(u=>window.arcade.url===u,url))
        await host.evaluate(()=>window.arcade.go('/court/'))
        await host.waitForURL('**/court/')
        await phones[0].getByText(/Scan the Court/).waitFor()
        await host.getByText('‹ Arcade').click()
        await host.waitForFunction(n=>document.querySelectorAll('#chips span').length===n,n)
        assert.equal(await host.locator('#join').count(),0)
        await Promise.all(phones.map(p=>p.waitForSelector('[data-id=select]')))
        await host.locator('a[href="/'+slug+'/"]').click()
        await host.waitForFunction(n=>document.querySelectorAll('#join #chips span').length===n,n)
        assert.equal(await host.locator('#join .more strong').innerText(),url.split('#')[1].slice(0,4))
      }
    }
  }
  assert.deepEqual(errors,[])
  console.log('Passed',command,slug,n,out)
}finally{
  if(ff&&ff.exitCode===null)ff.kill()
  await browser?.close()
  await dev?.close()
  server.close()
  server.closeAllConnections()
  process.exitCode??=0
}
