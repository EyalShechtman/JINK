import * as T from 'three'
import {Vector3 as V,Quaternion as Q} from 'three'
import {disposeTree,type Context} from '../../sdk'
import {describeCut,pose,sweep,grip,split,phrase,crossing,direction,exchange,guard,upright,arrow} from './physics'
import {dojo,fighter,paper,washi,sword,setSword} from './art'
const rush='Lantern Rush',folds='The Five Folds',duel='Blade Duel'
const calls=['Lean  ←','Hold upright','Lean  →']
const names=['Fox','Heron','Tiger','Hare','Paper Dragon']
const gold='#ffc353',cream='#fff1cc',ink='#15172e'
export function mount(ctx:Context){
  const {players,keyboard,audio,ui,reduced}=ctx,{scene,draw}=dojo(ctx)
  const canvas=document.createElement('canvas')
  canvas.width=1600;canvas.height=900;canvas.style.pointerEvents='none';ui.root.append(canvas)
  const c=canvas.getContext('2d')!
  let mode=players.length>1?duel:ctx.mode?folds:rush,active=false,clock=0,freeze=0,flash=0,score=0,combo=0,best=0,cuts=0
  let wave=0,next=.34,level=0,health=3,enemy=2,ask=0,beat=0,open=0,rest=0,message='',until=0,perfect=0
  let record=0,velocity=0,angle=0,ready=0,finished=false,slow=0
  let prompt='',sent='',reach=Math.PI,swap=false
  const enemySword=sword(0xff3422)
  scene.add(enemySword)
  const fighters=players.map((p,i)=>{
    p.layout({slug:'paperblade',bare:true,modes:['orientation'],playerColor:p.color,status:'Swipe to cut',
      controls:[{kind:'stick',id:'swipe',label:'Blade'},...players.length===1?[{kind:'button' as const,id:'masters',label:'Switch mode'}]:[],{kind:'button',id:'pauseGame',label:'Pause'}]})
    const blade=sword(new T.Color(p.color).getHex());scene.add(blade)
    const trail:V[]=[]
    const avatar=mode===duel?fighter(scene,i,p.color):undefined
    const body=avatar?.root??new T.Group()
    return {p,i,body,avatar,blade,trail,last:pose(new Q()),age:0,cool:0,guardAge:2,wins:0,posture:4,lunge:0,init:false}
  })
  function spawn(kind:string,x:number,y:number,mark:number|null=null){
    const shells=paper(kind,level),obj=washi(shells.flat())
    obj.position.set(x,y,0);scene.add(obj)
    return {obj,kind,shells,mark,x,y,age:0,lift:10.6}
  }
  type Target=ReturnType<typeof spawn>
  let targets:Target[]=[]
  const debris:{mesh:T.Mesh,v:V,spin:V,age:number}[]=[]
  const blots:{x:number,y:number,r:number,t:number}[]=[]
  const remove=(o:T.Object3D)=>{scene.remove(o);disposeTree(o)}
  const clear=()=>{targets.forEach(k=>remove(k.obj));targets=[]}
  const say=(s:string,t=.85)=>{message=s;until=ctx.now()+t}
  const sync=()=>fighters.forEach(f=>f.p.face({mode,active,prompt}))
  function tutorial(){
    if(mode===rush)for(const x of [-2.65,0,2.65])targets.push(spawn('lantern',x,x?.54:1))
    if(mode===folds)targets.push(spawn('master',0,1))
    sync()
  }
  tutorial()
  audio.theme([50,57,62,65,69,72,69,57],100)
  function finish(title:string,seat?:number){
    if(finished)return
    finished=true
    ctx.finish({mode:Number(mode===folds),title,winnerSeat:seat,score,scores:Object.fromEntries(fighters.map(f=>[f.p.seat,mode===duel?f.wins+' / 3 wins':score+' pts'])),stat:mode===duel?fighters.map(f=>f.wins).join(' : ')+' · '+perfect+' perfect parries':
      mode===folds?level+' masters · '+perfect+' perfect parries':cuts+' cuts · '+best+' in a row · '+score+' pts'})
    const stats=document.querySelector('#overlay p')
    if(stats&&record){
      const diagram=document.createElement('canvas')
      diagram.width=355;diagram.height=80;diagram.style.cssText='display:block;margin:.3em auto 0;height:8vmin'
      const pen=diagram.getContext('2d')!
      pen.fillStyle=cream;pen.beginPath();pen.arc(41,40,36,0,7);pen.fill()
      pen.save();pen.translate(41,40);pen.rotate(-angle);pen.fillStyle='#eb321c';pen.fillRect(-40,-3,80,6)
      pen.fill(new Path2D('M41 0L25 -10V10Z'));pen.restore()
      pen.fillStyle=gold;pen.font='22px "Lilita One"';pen.fillText('Best cut',98,31)
      pen.fillStyle=cream;pen.fillText(describeCut(angle,velocity),98,60,252)
      stats.append(diagram)
    }
  }
  function burst(point:V){
    flash=.25;freeze=reduced?0:.067
    audio.hit(.82);audio.tone(1050,.19,.12,106,'triangle')
    if(!reduced)for(let n=0;n<18;n++)blots.push({x:800+point.x*100,y:450-point.y*100,r:3+ctx.random()*12,t:0})
  }
  type Slash=ReturnType<typeof sweep>
  function remember(s:Slash){
    const quality=Math.min(24,s.speed)*s.edge
    if(quality>record){record=quality;angle=s.angle;velocity=s.speed}
  }
  function cut(k:Target,plane:T.Plane,s:Slash){
    const {obj,kind}=k
    obj.updateMatrixWorld()
    const local=plane.clone().applyMatrix4(obj.matrixWorld.clone().invert())
    const fragments=k.shells.map(shell=>split(shell,local))
    for(let i=0;i<2;i++){
      const faces=fragments.flatMap(pair=>pair[i])
      if(!faces.length)continue
      const mesh=washi(faces),side=i?1:-1
      mesh.position.copy(obj.position);mesh.quaternion.copy(obj.quaternion);mesh.scale.copy(obj.scale)
      scene.add(mesh)
      const v=plane.normal.clone().multiplyScalar(-side*3.2)
      v.x+=side*1.55;v.y+=2.7
      debris.push({mesh,v,spin:new V(side*4,side*3,-side*2.6),age:0})
    }
    targets.splice(targets.indexOf(k),1);remove(obj)
    burst(obj.position)
    const p=players[0]
    p.haptic([16,18,31]);p.face({cut:true})
    if(kind==='crane'){combo=0;score=Math.max(0,score-100);say('Spare the cranes!');return}
    remember(s);cuts++;combo++;best=Math.max(combo,best)
    score+=Math.round((35+s.edge*25)*Math.min(combo,6))
    if(mode===folds){
      if(!--enemy){
        if(++level===5){finish('Five Folds cleared');return}
        enemy=[2,2,3,3,5][level];health=Math.min(3,health+1);say(names[level]+' enters')
      }else say('Clean cut')
      rest=.65;open=beat=0
    }else say(combo>1?combo+' in a row':'Clean cut',.42)
  }
  function duelHit(f:typeof fighters[number],s:Slash){
    const other=fighters[1-f.i]
    if(rest>0||f.cool>0||Math.abs(s.travel.x)<.33||s.travel.x*(f.i?-1:1)<0)return
    const bladeLine=(a:typeof f)=>new V(0,1,0).applyQuaternion(a.blade.quaternion)
    const forward=bladeLine(f),guard=bladeLine(other)
    const clash=crossing(f.blade.position,f.blade.position.clone().addScaledVector(forward,4.4),other.blade.position,other.blade.position.clone().addScaledVector(guard,4.4))
    const verdict=exchange(forward,clash?guard:forward,s.speed,s.edge,other.guardAge)
    if(verdict==='miss')return
    f.cool=.51;f.lunge=.32;burst(new V(0,.1,0))
    const victim=verdict==='perfect'?f:other
    if(verdict==='perfect')perfect++
    if(verdict!=='block'){
      victim.posture--;victim.p.haptic([20,28,38]);remember(s)
      victim.p.face({cut:true})
    }
    say(verdict==='perfect'?'Perfect parry':verdict==='block'?'Blocked':f.p.name+' strikes',.46)
    if(victim.posture===0)roundWin(fighters[1-victim.i])
  }
  function roundWin(winner:typeof fighters[number]){
    winner.wins++;score=100*Math.max(...fighters.map(f=>f.wins))
    if(winner.wins===3){finish(winner.p.name+' wins',winner.p.seat);return}
    say(winner.p.name+' takes the point',1.2);rest=1.4;clock=0
    fighters.forEach(f=>f.posture=4)
  }
  function read(f:typeof fighters[number],dt:number){
    const {p,blade,i}=f,m=p.seat?p.buttons.swipe:keyboard.mouse
    const q=new Q().fromArray(p.input.q).normalize()
    if(m&&(!p.seat||m.down)){
      const axis=new V(m.x*7,2.65-m.y*4.5,-2.4).normalize()
      q.setFromUnitVectors(pose(new Q()).axis,axis)
    }
    const current=pose(q)
    f.cool-=dt;f.age+=dt;f.guardAge+=dt;f.lunge=Math.max(0,f.lunge-dt)
    if(mode===duel){
      const side=i?-1:1
      f.body.position.set(-side*(3.35-f.lunge*3),-1.28+.08*Math.sin(ctx.now()*4+i),0)
      blade.position.copy(f.body.position);blade.position.x+=side*.63;blade.position.z=1
      blade.scale.setScalar(.85)
      const tilt=Math.atan2(current.axis.x,current.axis.y)
      blade.rotation.set(0,0,-side*(.14+f.lunge*1.65)-tilt)
      f.body.rotation.z=side*(f.posture-4)*.026+Math.sin(ctx.now()*3)*.019
      f.avatar!.reach(blade)
    }else{
      // While a strike is coming the drawn sword stays where the two can cross.
      reach=mode===folds&&active&&open<=0?Math.max(.7,reach-dt*8):Math.min(Math.PI,reach+dt*8)
      setSword(blade,upright(current,reach))
    }
    blade.updateMatrix();f.trail.push(new V(0,5.55,0).applyMatrix4(blade.matrix))
    if(f.trail.length>9)f.trail.shift()
    const delta=f.last.axis.angleTo(current.axis)
    if(!f.init){f.init=!p.seat||!!p.seq||!!m;f.last=current;return}
    if(delta<.004)return
    const s=sweep(f.last,current,Math.min(.095,f.age))
    f.age=0;f.last=current
    if(!p.seat&&!keyboard.mouse.down)return
    if(s.speed>1.4)f.guardAge=0
    if(s.speed<1.35)return
    if(s.edge<.27){say('Turn the edge',.45);return}
    if(f.cool<=0)audio.tone(280,.11,.028,72,'triangle')
    if(!active){active=true;sync()}
    if(mode===duel){duelHit(f,s);return}
    if(mode===folds&&!open)return
    for(const k of [...targets]){
      const plane=s.contact(k.obj.position,k.kind==='master'?1:.79)
      if(!plane)continue
      if(!k.obj.visible)continue
      if(k.mark!==null&&!direction(s.angle,k.mark)){say('Follow the arrow',.45);continue}
      cut(k,plane,s)
    }
  }
  function lanterns(dt:number){
    if(clock>=90){finish(score>=1200?'Lantern ace!':'Last lantern');return}
    if(clock>=next){
      if(wave===9||wave===18)audio.theme([50,57,62,65,69,72,69,57],wave===9?120:150)
      const a=phrase(wave++)
      next+=a.interval
      for(const note of a.notes){
        const k=spawn(note.crane?'crane':'lantern',note.x,-5.36,note.crane?null:note.mark)
        k.age=-note.delay;k.lift=note.lift;k.obj.visible=false
        k.obj.scale.setScalar(.88);targets.push(k)
      }
    }
    for(const k of [...targets]){
      k.age+=dt
      if(k.age<0)continue
      if(!k.obj.visible){
        k.obj.visible=true
        audio.tone([330,392,494,587,660][Math.round(Math.abs(k.x))%5],.31,.09)
      }
      if(k.y>0&&k.age<1.68)continue
      const t=k.y>0?k.age-1.68:k.age
      k.obj.position.y=k.y>0?k.y-5*t*t:k.y+k.lift*t-4.15*t*t
      k.obj.position.x=k.x*(1.1-t*.15)
      k.obj.rotation.z=.21*Math.sin(k.age*4)
      if(k.obj.position.y< -5.4){
        remove(k.obj);targets.splice(targets.indexOf(k),1)
        if(k.kind!=='crane')combo=0
      }
    }
  }
  function master(dt:number){
    if(rest>0||!targets.length)return
    const target=targets[0]
    target.obj.position.y=1+.1*Math.sin(clock*3)
    if(open>0){
      open-=dt
      if(open<=0){beat=0;target.mark=null;health--;say('Missed opening');if(!health)finish('Folded by '+names[level])}
      return
    }
    // The Fox only strikes level. Every later strike picks one of the three guards.
    if(!beat)ask=level?Math.floor(ctx.random()*3)-1:0
    const period=2.6-level*.245,side=-ask||(enemy%2?1:-1)
    beat+=dt
    const slant=ask?.5+level*.05:0
    const axis=new V(side*Math.cos(slant),Math.sin(slant),0)
    enemySword.visible=true;enemySword.scale.setScalar(.72)
    const center=new V(0,.76+Math.min(1,Math.max(0,period-beat)*1.5),1)
    enemySword.position.copy(center).addScaledVector(axis,-2)
    enemySword.quaternion.setFromUnitVectors(new V(0,1,0),axis)
    if(period-beat<.32)audio.intensity(0)
    if(beat<period)return
    const f=fighters[0]
    if(guard(f.last.axis)===ask){
      const clean=f.guardAge<.32
      if(clean){perfect++;slow=1.15}
      open=clean?2.25:1.25;beat=0;flash=.29
      audio.tone(1450,.42,.12,720);f.p.haptic(17)
      target.mark=level>=2&&!clean?(side<0?Math.PI:0):null
      say(clean?'Perfect!  ·  Free cut':'Parry!',.74)
    }else{
      health--;beat=0;burst(new V());f.p.haptic(40)
      if(!health)finish('Folded by '+names[level])
      else say(!guard(f.last.axis)&&f.last.axis.x*ask>0?'Lean further':'Wrong guard')
    }
  }
  function tag(s:string,x:number,y:number,size=32,col=cream){
    c.font=size+'px "Lilita One",sans-serif';c.textAlign='center';c.textBaseline='middle'
    const w=c.measureText(s).width/2+24
    c.fillStyle=ink;c.fill(new Path2D('M'+(x-w)+' '+(y-size*.85)+'h'+(2*w+12)+'l-16 '+size*1.68+'h-'+(2*w+12)+'Z'))
    c.fillStyle=col;c.fillText(s,x,y)
  }
  return {get duelState(){return {level,open,beat,health,enemy,active,rest,ask}},get cuts(){return cuts},get tip(){return fighters[0].last.tip},get targets(){return targets},get mode(){return mode},
    step(dt:number){
      if(finished)return
      if(ctx.now()>ready&&(ctx.now()<1||!ready)){sync();ready=ctx.now()+.36}
      const key=keyboard.keys.has('KeyF')
      if((!active||clock<.7)&&mode!==duel&&(key&&!swap||players[0].events.some(e=>e.type==='control'&&e.down&&(e.id==='masters'||e.id==='folds')))){
        mode=mode===rush?folds:rush;active=false;clock=0;clear();tutorial()
      }
      swap=key
      for(const f of fighters)read(f,dt)
      if(freeze>0){freeze-=dt;return}
      flash=Math.max(0,flash-dt)
      enemySword.visible=false;rest-=dt
      if(mode===folds&&rest<=0&&!targets.length&&level<5)targets.push(spawn('master',0,1))
      audio.intensity(active?.48+Math.min(.44,combo*.07):.28)
      if(active){
        clock+=dt
        if(mode===rush)lanterns(dt)
        if(mode===folds)master(dt)
        if(mode===duel&&clock>24){
          const [a,b]=fighters
          if(a.posture!==b.posture)roundWin(a.posture>b.posture?a:b)
          else if(clock<24+dt){a.posture=b.posture=1;say('Sudden death')}
        }
      }
      const mark=targets[0]?.mark??null
      prompt=mode===folds&&active&&rest<=0&&level<5?open>0?mark===null?'Cut now':'Cut  '+arrow(mark):beat>0?calls[ask+1]:'':''
      if(prompt!==sent){sent=prompt;sync()}
      slow-=dt
      const h=dt*(slow>0?.32:1)
      for(let j=debris.length-1;j>=0;j--){
        const d=debris[j];d.age+=h;d.v.y-=14*h;d.mesh.position.addScaledVector(d.v,h)
        d.mesh.rotation.x+=h*d.spin.x;d.mesh.rotation.y+=h*d.spin.y;d.mesh.rotation.z+=h*d.spin.z
        if(d.age>1.6){remove(d.mesh);debris.splice(j,1)}
      }
      for(const b of blots)b.t+=dt
      while(blots[0]?.t>.52)blots.shift()
    },
    render(){
      draw(ctx.now(),flash)
      c.clearRect(0,0,1600,900)
      for(const f of fighters){
        if(!reduced)for(let i=1;i<f.trail.length;i++){
          const a=f.trail[i-1],b=f.trail[i]
          if(a.distanceToSquared(b)<.0001)continue
          c.lineCap='round';c.lineWidth=i*2;c.globalAlpha=i/10;c.strokeStyle=i%2?ink:f.p.color
          c.beginPath();c.moveTo(800+a.x*100,450-a.y*100);c.lineTo(800+b.x*100,450-b.y*100);c.stroke()
        }
        c.globalAlpha=1
        if(mode===duel){
          const x=f.i?1190:370
          tag(f.p.name+'   '+f.wins+' / 3',x,61,34,f.p.color)
          for(let j=0;j<4;j++){c.fillStyle=j<f.posture?f.p.color:ink;c.fillRect(x-121+j*62,105,56,14)}
        }
      }
      blots.forEach((b,i)=>{
        c.fillStyle=i%4?ink:'#ec351e';c.beginPath()
        c.arc(b.x+Math.sin(i*73)*b.t*360,b.y+Math.cos(i*73)*b.t*340,b.r*(1-b.t),0,7);c.fill()
      })
      for(const k of targets){
        if(!k.obj.visible||k.obj.position.y< -3.2)continue
        const x=800+k.obj.position.x*100,y=450-k.obj.position.y*100
        const clearAt=(dy:number)=>!targets.some(o=>o!==k&&o.obj.visible&&Math.abs(x-800-o.obj.position.x*100)<121&&Math.abs(y+dy-450+o.obj.position.y*100)<115)
        // A master's arrow is in the prompt.
        if(k.mark!==null&&k.kind!=='master'){
          const above=y>218&&clearAt(-110)
          if(above||clearAt(102))tag(arrow(k.mark),x,y+(above?-110:102),30,gold)
        }
        if(k.kind==='crane'&&clearAt(86))tag('Spare',x,y+86,24)
      }
      if(mode===rush){
        tag(mode+'    '+Math.max(0,Math.ceil(90-clock))+'s',240,61,36)
        tag(score+' pts    ×'+Math.max(1,Math.min(6,combo)),1210,61,36,gold)
      }
      if(mode===folds&&level<5){
        tag((level+1)+' / 5    '+names[level]+'    '+enemy,255,61)
        tag('Guard    '+health,1220,61,35,gold)
        if(prompt){
          tag(prompt,800,186,66,gold)
          c.fillStyle=ink;c.fillRect(606,108,388,12)
          c.fillStyle=open>0?gold:'#ed4327';c.fillRect(606,108,388*(open>0?Math.min(1,open/1.25):beat/(2.6-level*.245)),12)
        }
      }
      if(!active){
        const t=Math.sin(ctx.now()*4)
        c.save();c.translate(800+t*104,624);c.rotate(t*.63);c.fillStyle=cream;c.fillRect(-17,-34,34,68)
        c.fillStyle=ink;c.fillRect(-14,-30,28,52);c.restore()
        tag(!players[0].seat?mode===folds?'Drag across  ·  F for Lantern Rush':ctx.meta.keys:mode===duel?'Cut inward  ·  Cross blades to parry':'Hold upright  ·  Slice across',800,746,41,gold)
        tag(mode===rush?'Spare the cranes  ·  Follow the arrows':mode===duel?'First to three  ·  Break their guard':'Watch each strike  ·  Match its guard',800,821,29)
      }else if(ctx.now()<until)tag(message,800,mode===rush?54:839,32,gold)
    },pause(){},resume(){fighters.forEach(f=>f.init=false);ready=0},dispose(){}}
}
