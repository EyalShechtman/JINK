import * as T from 'three'
import {art,disposeTree,type Context,type Player} from '../../sdk'
import {car,bend,heading,lengths,race,routes} from './physics'
import {pass} from './pass'
import {coupe,distant} from './car'

const km=(v:number)=>Math.round(v*3.6)
const clock=(t:number)=>Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0')
type Trace=number[][]
export function mount(ctx:Context){
  const {players,keyboard:kb,audio,ui,screen}=ctx,n=players.length
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.1,235)
  const light=new T.DirectionalLight(0xffd693,2.38)
  light.position.set(-6,8,4);scene.add(light,new T.HemisphereLight(0xd1faff,0xb782ac,1.95))
  ui.root.style.setProperty('--shade','.26')
  let rendered=false
  let route=(ctx.mode??0)>>1,trial=!!((ctx.mode??0)&1),running=false,time=0,first=0,lastSend=-1,stepNo=0
  let course=pass(scene,route,ctx.random)
  const cars=Array.from({length:6},(_,i)=>car(i))
  cars.forEach((c,i)=>{if(i<n)c.x=(i-(n-1)/2)*3.25;else c.s=14+(i-n)*10})
  const models=cars.map((_,i)=>{
    const color=players[i]?new T.Color(players[i].color).getHex():
    [0xff572c,0x4ed8ff,0xffcf37,0x58df9c,0xff74a1,0x9972ff][i]
    const animal=players[i]?.animal??(['Fox','Rabbit','Bear','Mouse','Cat','Panda'] as const)[i]
    return {...coupe(scene,color,animal),far:n>2?distant(scene,color,animal):null}
  })
  const ghost=coupe(scene,0x74ffee,'Cat',true)
  ghost.root.visible=false
  const trace:Trace=[]
  let record:Trace=[]
  const key=()=> 'hairpin-run-v1-'+route
  function load(){
    try{record=JSON.parse(localStorage.getItem(key())||'[]')}catch{record=[]}
  }
  load()
  const sparks=art.pool(scene,ctx.random,180)
  const tracks=new T.InstancedMesh(new T.PlaneGeometry(.18,1.18).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x172039}),2400)
  tracks.count=0;tracks.frustumCulled=false;scene.add(tracks)
  const stamp=new T.Object3D()
  let mark=0
  const moths=new T.InstancedMesh(new T.OctahedronGeometry(.033),new T.MeshBasicMaterial({color:0xffffbe}),n*16)
  scene.add(moths);moths.frustumCulled=false
  const banner=ui.label('',50,12,5),hint=ui.label('',50,91,3.25)
  for(const el of [banner,hint])el.style.cssText+=';background:#101936;padding:.24em .72em;border-radius:.27em;color:#ffdc75'
  const diagram=document.createElement('div')
  diagram.style.cssText='position:absolute;left:50%;top:22%;width:8vmin;height:4vmin;background:#173954;border:.5vmin solid #fff5df;border-radius:1vmin;translate:-50% -50%;box-shadow:inset 0 0 0 .5vmin #fe5834'
  ui.root.append(diagram)
  const engine=audio.loop(),tyres=audio.loop()
  audio.theme([40,52,59,62,47,55,59,64],132)
  const hud=players.map((p,i)=>{
    p.layout({slug:'hairpin',playerColor:p.color,bare:true,landscape:true,modes:['wheel','jolt','flick'],
      controls:[{id:'stop',kind:'button',label:'Brake'},{id:'throttle',kind:'button',label:'Go'},
        {id:'boost',kind:'button',label:'Boost'},{id:'pauseGame',kind:'button',label:'Pause'}]})
    const divider=document.createElement('div')
    divider.style.cssText='position:absolute;box-sizing:border-box;border:2px solid #10213b;pointer-events:none'
    if(n>1)ui.root.append(divider)
    const tag=ui.label('',0,0,n>2?2.65:3.4),bar=ui.label('',0,0,n>2?2.45:3.2)
    for(const el of [tag,bar])el.style.cssText+=';transform:none;background:#101936ed;padding:.22em .51em;border-left:.24em solid '+p.color+';border-radius:.22em'
    return {divider,tag,bar,rumble:0,stage:0,boost:false,impact:false}
  })
  const held=new Set<string>()
  function edge(id:string){
    const down=kb.keys.has(id),hit=down&&!held.has(id)
    if(down)held.add(id);else held.delete(id)
    return hit
  }
  function pressed(p:Player,id:string){return p.events.some(e=>e.type==='control'&&e.down&&e.id===id)}
  function step(dt:number){
    const t=ctx.now(),p=players[0]
    if(!running){
      if(p.events.some(e=>e.type==='control'&&e.id==='course'&&!e.down)||edge('KeyC')){
        route=(route+1)%3
        scene.remove(course.group);disposeTree(course.group);course.sky.dispose()
        course=pass(scene,route,ctx.random);load();audio.tone(480)
      }
      if(n===1&&(p.events.some(e=>e.type==='control'&&e.id==='mode'&&!e.down)||edge('KeyT'))){trial=!trial;audio.tone(640)}
    }
    const inputs=players.map(p=>{
      const b=p.buttons
      return {wheel:p.seat?p.input.wheel:kb.axis('ArrowLeft','ArrowRight')*.78,
        gas:p.seat?b.gas?.down?1-.67*Math.max(0,b.gas.y):Number(!!b.throttle?.down):Number(kb.keys.has('ArrowUp')||kb.mouse.down),
        brake:!!(b.stop?.down||running&&(b.mode?.down||b.course?.down)||kb.keys.has('Space')||kb.keys.has('ArrowDown')),
        push:pressed(p,'push')||pressed(p,'boost')||p.events.some(e=>e.type==='flick'&&e.direction[2]<-.35)||p.input.jolt>.63&&p.input.jolt<1||kb.keys.has('KeyB')}
    })
    if(!running&&inputs.some(u=>u.gas)){
      running=true;audio.tone(392,.38,.09,784)
      if(trial)cars.splice(1)
    }
    if(!running)cars.forEach((c,i)=>{c.steer=inputs[i]?.wheel||0;c.slip=c.steer*.53})
    else{
      time+=dt;stepNo++
      race(cars,inputs,route,time,dt)
      if(trial&&stepNo%6===1)trace.push([+cars[0].s.toFixed(2),+cars[0].x.toFixed(2),+cars[0].slip.toFixed(2)])
    }
    sparks.step(dt,3)
    for(let i=0;i<n;i++){
      const c=cars[i],p=players[i],h=hud[i]
      const stage=Math.floor(c.charge)
      h.rumble-=dt
      if(rendered&&c.impact&&!h.impact){p.haptic([24,32,38]);audio.hit(.86)}
      if(rendered&&c.boost&&!h.boost){p.haptic([18,24,40]);audio.tone(134,.41,.14,860,'triangle')}
      if(rendered&&stage>h.stage){audio.tone(390+stage*158,.2);p.sound(370+stage*120)}
      h.impact=!!c.impact;h.stage=stage;h.boost=!!c.boost
      if((c.slide||Math.abs(c.x)>5.42)&&h.rumble<0&&rendered){p.haptic(9);h.rumble=.17}
      if(!ctx.reduced&&running&&!c.finish){
        if(c.slide||c.impact||c.boost){
          const pt=course.point(c.s-1,c.impact?Math.sign(c.x)*6.9:c.x,.4)
          sparks.burst(pt,c.impact?3:1,c.impact?art.gold:c.boost?0x5bfff8:art.cream,c.impact?6:2)
        }
        if(c.slide)for(const d of art.sides){
          stamp.position.copy(course.point(c.s-1,c.x+d,.054));stamp.rotation.set(course.point(c.s).y-course.point(c.s-1).y,-heading(c.s,route)-Math.atan2(c.lateral,c.v),-bend(c.s,route)*.1,'YXZ')
          stamp.updateMatrix();tracks.setMatrixAt(mark++%2400,stamp.matrix);tracks.count=Math.min(2400,mark)
          tracks.instanceMatrix.needsUpdate=true
        }
      }
      if(rendered&&t-lastSend>=.11)p.face({leader:i===0,solo:n===1,speed:km(c.v),rank:running?c.rank:0,ready:c.reserve>=1,setup:!running,course:routes[route],trial})
    }
    if(rendered&&t-lastSend>=.11)lastSend=t
    rendered=false
    const top=Math.max(...cars.slice(0,n).map(c=>c.v))
    engine(46+top*1.2+top%9*4,.026+top*.0006)
    tyres(990+Math.sin(t*41)*80,cars.slice(0,n).some(c=>c.slide)?.012:0)
    audio.intensity(.23+top*.012)
    const order=cars.slice(0,n).sort((a,b)=>a.rank-b.rank||b.s-a.s),winner=order[0]
    if(winner.finish&&!first)first=time
    if(time>=185||first&&(time-first>=12||order.every(c=>c.finish))){
      const best=record.length/10
      if(trial&&winner.finish&&(!best||winner.finish<best)){
        try{localStorage.setItem(key(),JSON.stringify(trace))}catch{}
      }
      const rival=cars.filter(c=>c!==winner).sort((a,b)=>a.rank-b.rank)[0]
      const gap=trial?best?(time-best).toFixed(1)+' s vs ghost':'First run':
        Math.abs((winner.finish||time)-(rival.finish||time)+(winner.s-rival.s)/38).toFixed(1)+' s gap'
      const winnerSeats=players.filter((_,i)=>cars[i].rank===winner.rank).map(p=>p.seat)
      ctx.finish({mode:route*2+Number(trial),winnerSeats,title:winnerSeats.length>1?'Dead heat':!winner.finish?'Time up':trial?clock(time):players[cars.indexOf(winner)].name+'  ·  P'+winner.rank,
        scores:Object.fromEntries(players.map((p,i)=>[p.seat,'P'+cars[i].rank+' · '+(cars[i].finish?clock(cars[i].finish):Math.round(cars[i].s)+' m')])),
        stat:Math.round(winner.longest)+' m drift · '+km(winner.top)+' km/h · '+gap,
        score:Math.round(winner.points+winner.s+(winner.finish?(185-winner.finish)*40:0))})
    }
  }
  function render(){
    rendered=true
    const t=ctx.now()
    banner.hidden=running;diagram.hidden=running
    banner.textContent=routes[route]+'   /   '+(trial?'Time trial':'Race')
    diagram.style.rotate=(ctx.reduced?0:Math.sin(t*3)*31)+'deg'
    hint.hidden=time>1.85||running&&(n>1||!!cars[0].slide||!!cars[0].boost)
    hint.textContent=!players[0].seat?ctx.meta.keys:running?'Turn + brake to slide   ·   Straighten for boost':'Turn to practise   ·   Hold GO to start'
    for(const [i,m] of models.entries()){
      const c=cars[i]
      m.root.visible=!!c
      if(!c)continue
      m.root.position.copy(course.point(c.s,c.x,.055))
      const slope=course.point(c.s+1).y-course.point(c.s).y
      m.root.rotation.set(slope,-heading(c.s,route)-c.slip,-bend(c.s,route)*.1,'YXZ')
      m.animate(c,t+i,!running)
      if(m.far){m.far.position.copy(m.root.position);m.far.quaternion.copy(m.root.quaternion)}
    }
    if(trial&&running&&record.length){
      const k=Math.floor(time*10),f=time*10-k,a=record[k],b=record[k+1]||a
      ghost.root.visible=!!a
      if(a){
        const s=a[0]+f*(b[0]-a[0])
        ghost.root.position.copy(course.point(s,a[1]+f*(b[1]-a[1]),.12))
        ghost.root.rotation.y=-heading(s,route)-a[2]
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<16;j++){
      const c=cars[i]
      stamp.position.copy(course.point(c.s+3+j*.53,c.x+Math.sin(j*18+t)*2,.52+Math.sin(t*4+j)*.4))
      stamp.updateMatrix();moths.setMatrixAt(i*16+j,stamp.matrix)
    }
    moths.instanceMatrix.needsUpdate=true
    hud.forEach(({divider,tag,bar},i)=>{
      const c=cars[i],aspect=screen.view(i,n),cols=n===1||n===2&&innerHeight>innerWidth?1:2
      const left=i%cols*50+1.5,top=Math.floor(i/cols)*50,split=n>cols
      Object.assign(divider.style,{left:i%cols*50+'%',top:top+'%',width:(cols===1||n===3&&i===2?100:50)+'%',height:(split?50:100)+'%'})
      tag.style.left=bar.style.left=left+'%';tag.style.top=top+2+'%';bar.style.top=top+(split?42:88)+'%'
      tag.textContent=(n>1?players[i].name+'   ':'')+(trial?clock(time):'P'+c.rank+' / 6')+'   ·   '+Math.max(0,Math.round(lengths[route]-c.s))+' m'
      bar.textContent=c.finish?clock(c.finish):km(c.v)+' km/h   '+(c.slide?'◆'.repeat(Math.floor(c.charge))+'◇'.repeat(3-Math.floor(c.charge))+'  '+Math.round(c.drift)+' m':c.boost?'BOOST':c.near?'Close +150':c.draft?'Draft':Math.round(c.points)+' pts')
      bar.style.color=c.slide?'#ffda45':c.boost?'#87ffe5':'#fff3cc'
      bar.hidden=!running;tag.hidden=!running&&n===1
      if(!running)tag.textContent=players[i].name
      course.show(c.s,t,aspect)
      const intro=running||ctx.reduced?0:1
      models.forEach((model,j)=>{
        const other=cars[j]
        const visible=(!trial||!j)&&!!other&&(i===j||other.s>=c.s+(n>2?1.6:-1.45)||Math.abs(other.x-c.x)>3.2)
        const far=visible&&!!model.far&&other.s>c.s+11
        if(model.far)model.far.visible=far
        model.root.visible=visible&&!far
      })
      camera.position.copy(course.point(c.s-7.25,c.x*.94+intro*(n>1?.45:1.45),(n>2?4.14:3.02)+Math.min(.8,c.v*.018)))
      camera.lookAt(course.point(c.s+6,c.x*.88,n>2?1.2:1.35))
      if(!ctx.reduced)camera.rotation.z+=c.impact*.045*Math.sin(t*86)-c.load*.028
      camera.fov=aspect<1?69:54+(ctx.reduced?0:c.boost?9:c.v*.09)
      screen.draw(scene,camera,i,n)
    })
  }
  return {cars,step,render,pause(){},resume(){},dispose(){}}
}
