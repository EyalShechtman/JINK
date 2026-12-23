import * as T from 'three'
import {art,disposeTree,type Context,type Player} from '../../sdk'
import {board,goal,radius,rooms,features} from './physics'
import {house,toy} from './house'

function lane(ctx:Context,p:Player,index:number){
  const {players,screen,audio,keyboard,ui}=ctx
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-8,8,5,-5,.1,90)
  const panorama=art.skyline()
  panorama.repeat.set(.56,1);panorama.offset.x=.23
  scene.background=panorama
  const light=new T.DirectionalLight(0xffecc7,2.42)
  light.position.set(-5,11,4);light.castShadow=true
  light.shadow.mapSize.setScalar(players.length===1?1024:512)
  Object.assign(light.shadow.camera,{left:-10,right:10,top:9,bottom:-9})
  light.shadow.normalBias=.025
  scene.add(light,new T.HemisphereLight(0xfffaff,0xffa0a6,1.88))
  const pivot=new T.Group()
  scene.add(pivot)
  const pet=art.cast(pivot,p.animal,p.color)
  pet.root.scale.setScalar(.85);pet.root.position.set(-6.13,.05,.26)
  const bits=art.pool(pivot,ctx.random)
  const marble=new T.Mesh(new T.SphereGeometry(radius,40,24),
    new T.MeshStandardMaterial({color:0xff1830,roughness:.13,metalness:.12}))
  marble.castShadow=true
  pivot.add(marble)
  const stripe=new T.Mesh(new T.TorusGeometry(radius,.026,8,40),new T.MeshBasicMaterial({color:0xfff8ef}))
  marble.add(stripe)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.3,1.3),new T.MeshBasicMaterial({map:art.contactMap(),transparent:true,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2;pivot.add(shadow)
  const arrow=new T.Group(),b=new art.Batch()
  for(const s of art.sides)b.rod(art.gold,.067,[s*.27,.22,0],[0,0,0])
  b.build(arrow,false,false,new T.MeshBasicMaterial({vertexColors:true}));pivot.add(arrow)
  const hum=audio.loop()
  const label=ui.label('',0,0,players.length===1?4.1:3)
  label.style.cssText+=';transform:none;padding:.28em .65em;border-radius:.52em;background:#201d43;color:#fff2c7'
  let level=0,physics=board(0),floor=house(0),roll=0,pitch=0,fall=0,hits=0,quiet=0,kick=0,entry=0
  pivot.add(floor)
  let moveToy=toy(floor,0)
  function labelFloor(){
    if(level>=rooms.length)return
    label.textContent=(players.length>1?p.name+' · ':'')+(6-level)+'F  '+rooms[level].name
  }
  p.addEventListener('change',labelFloor,{signal:ctx.signal})
  function announce(){
    labelFloor()
    p.layout({slug:'tilthouse',modes:['tilt'],private:features[level],status:(6-level)+'F · '+rooms[level].name,
      controls:[{kind:'button',id:'brake',label:'Brake'},{kind:'button',id:'pauseGame',label:'Pause',color:'#ffcf56'}]})
  }
  announce()
  function step(dt:number){
    const t=ctx.now()
    bits.step(dt)
    pet.pose(t,fall?'cheer':'idle',.44,-.48)
    arrow.position.set(goal[0],1.47+Math.sin(t*5)*.18,goal[1])
    const lerp=(a:number,v:number)=>a+(Math.max(-.48,Math.min(.48,v))-a)*(1-Math.exp(-dt*24))
    roll=lerp(roll,p.seat?p.input.roll:keyboard.axis('ArrowLeft','ArrowRight')*.38)
    pitch=lerp(pitch,p.seat?p.input.pitch:keyboard.axis('ArrowUp','ArrowDown')*.38)
    pivot.rotation.set(-pitch,0,-roll)
    // Keep the tower hanging below its front sill as the playable floor tips.
    floor.getObjectByName('facade')!.rotation.x=Math.min(0,pitch)*.95
    if(fall){
      fall+=dt
      shadow.visible=false
      marble.position.lerp(new T.Vector3(goal[0],0,goal[1]),.25)
      marble.scale.setScalar(Math.max(0,1-fall*3))
      if(!ctx.reduced)pivot.position.y=Math.max(0,fall-.34)*17
      if(fall>.82){
        if(++level===rooms.length){pivot.position.y=0;return true}
        pivot.remove(floor);disposeTree(floor)
        floor=house(level);pivot.add(floor);moveToy=toy(floor,level)
        physics=board(level);fall=0;entry=.4
        pivot.position.y=ctx.reduced?0:-entry*entry*18
        marble.position.set(physics.position.x,radius+.8,physics.position.z)
        marble.scale.setScalar(1);shadow.visible=true
        announce()
      }
      return false
    }
    const {impact,clear}=physics.step(dt,roll,pitch,!!p.buttons.brake?.down||keyboard.keys.has('Space'))
    const {x,z,vx,vz}=physics.position
    moveToy(physics.position.time)
    const speed=Math.hypot(vx,vz),tile=level===1||level===3
    marble.position.set(x,radius+entry*entry*5,z)
    if(speed>.0001)marble.rotateOnWorldAxis(new T.Vector3(vz,0,-vx).normalize(),speed*dt/radius)
    shadow.position.set(x,.014,z)
    hum((tile?125:67)+speed*(tile?14:8),speed*.004/players.length)
    quiet-=dt;entry=Math.max(0,entry-dt);kick=Math.max(0,kick-dt)
    pivot.position.y=ctx.reduced?0:-entry*entry*18+Math.sin(kick*69)*kick*.67
    if(impact>1&&quiet<=0){
      quiet=.09;hits++;kick=Math.min(.12,impact*.018)
      p.face({bump:impact});p.haptic(12);audio.hit(.15+impact*.055)
      if(!ctx.reduced)bits.burst(marble.position,4,art.cream,1.8)
    }
    if(speed>5&&!ctx.reduced&&Math.floor(t*60)%3===0)bits.burst(marble.position,1,art.cream,.75)
    if(clear){
      fall=dt;hum(80,0)
      audio.tone(660,.39,.19,1320);p.haptic([28,38,48]);p.sound(880,.23)
      if(!ctx.reduced)bits.burst(marble.position,64,art.gold,6)
    }
    return false
  }
  function render(){
    const aspect=screen.view(index,players.length)
    const size=Math.max((players.length>2?6.38:6.04)+Math.abs(roll)*2.12+Math.abs(pitch)*.85,(players.length===2?6.61:7.72)/aspect)
    const split=players.length===2
    camera.position.set(split?-.84:.65,16,10);camera.lookAt(split?-.84:-.85,split?-.32:.38,0)
    camera.top=size;camera.bottom=-size;camera.left=-size*aspect;camera.right=size*aspect
    camera.updateProjectionMatrix()
    screen.draw(scene,camera,index,players.length)
    const cols=players.length===1||players.length===2&&innerHeight>innerWidth?1:2
    label.style.left=(players.length===3&&index===2?27:index%cols*56+2)+'%'
    label.style.maxWidth='30vw';label.style.overflow='hidden';label.style.textOverflow='ellipsis'
    label.style.top=(Math.floor(index/cols)*50+2)+'%'
  }
  return {p,step,render,get hits(){return hits},get level(){return level},get position(){return physics.position}}
}

export function mount(ctx:Context){
  ctx.ui.root.style.setProperty('--shade','.18')
  const lanes=ctx.players.map((p,i)=>lane(ctx,p,i))
  const timer=ctx.ui.label('3:00',50,6,ctx.players.length>2?4:5)
  timer.style.cssText+=';padding:.15em .5em;background:#201d43;border-radius:.4em;color:#ffd344'
  const target=ctx.ui.label('Gold · 0:55',50,12,2.8)
  target.style.cssText+=';padding:.2em .5em;background:#201d43;border-radius:.42em'
  const tip=ctx.ui.label(ctx.players[0].seat?'Tilt to roll   ·   Hold Brake to slow down':ctx.meta.keys,50,93,3.7)
  tip.style.cssText+=';background:#201d43;padding:.4em .8em;border-radius:.5em'
  ctx.audio.theme([57,64,69,72,76,74,64,60],114)
  let elapsed=0,started=false
  return {lanes,
    step(dt:number){
      if(!started&&lanes.some(l=>Math.hypot(l.position.vx,l.position.vz)>.8))started=true
      if(started)elapsed+=dt
      tip.hidden=elapsed>3||lanes.length>2
      const left=Math.max(0,Math.ceil(180-elapsed))
      target.textContent=elapsed<55?'Gold · 0:55':elapsed<95?'Silver · 1:35':'Bronze · 3:00'
      timer.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
      ctx.audio.intensity(.36+.1*Math.max(...lanes.map(l=>l.level)))
      const finished=lanes.filter(l=>l.step(dt))
      if(finished.length||!left){
        const winner=left?finished[0]:[...lanes].sort((a,b)=>b.level-a.level||a.hits-b.hits)[0]
        const leaders=left?finished:lanes.filter(l=>l.level===winner.level&&l.hits===winner.hits)
        const winnerSeats=winner.level&&(left||lanes.length>1)?leaders.map(l=>l.p.seat):[]
        const medal=!left?lanes.length>1?'Takes the lead!':'Keep rolling!':elapsed<55?'Gold':elapsed<95?'Silver':'Bronze'
        const scores=Object.fromEntries(lanes.map(l=>[l.p.seat,l.level?l.level+(l.level===1?' floor':' floors')+' · '+l.hits+(l.hits===1?' bump':' bumps'):'Playroom']))
        ctx.finish({winnerSeats,unit:'points',scores,title:winnerSeats.length>1?'Tie game':(lanes.length>1?winner.p.name+' · ':'')+medal,
          stat:!winner.level?'Sneak past the train. Brake on the turn!':left?'All 6 floors in '+elapsed.toFixed(1)+' s':features[winner.level],
          score:winner.level*1000+left})
      }
    },
    render(){lanes.forEach(l=>l.render())},
    pause(){},resume(){},dispose(){timer.remove();tip.remove();target.remove()}
  }
}
