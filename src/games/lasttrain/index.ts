import type {Context} from '../../sdk'
import {act,aim,inspector,pose,stamp,distance,defend,stops,formation,finale} from './rules'
import {metro} from './metro'
import {overlay} from './overlay'
export type Target={x:number,y:number,r:number,k:number,flash:number,born:number,lane:number,hp:number,attack:number,rare:boolean,victim:number,slot:number}
export function mount(ctx:Context){
  const {players,keyboard,audio}=ctx,world=metro(ctx),hud=overlay(ctx)
  const crew=players.map((p,i)=>{
    p.layout({slug:'lasttrain',bare:true,modes:['pointer','tilt','flick'],controls:[]})
    return {...inspector(),color:p.color,get name(){return p.name},held:false,key:false,last:'',safeUntil:-10,online:performance.now(),fallback:false,kick:0,badge:{x:i?.42:-.42,y:.3,r:.2}}
  })
  let t=-8,stage=0,next=0,beat=-1,hard=false,branch=0,kick=0,hold=0,red=0,aspect=innerWidth/innerHeight
  const targets:Target[]=[],prints:{x:number,y:number,text:string,life:number,color:string}[]=[]
  const print=(x:number,y:number,text:string,color='#ffe370')=>prints.push({x,y,text,life:.76,color})
  const bossMax=60*players.length
  let defeat=-1
  let victim=0,phase=0,finished=false
  const spawn=(k:number,lane:number,attack=Infinity,rare=false)=>{
    const a={k,lane,x:lane,y:0,r:k===3?.42:.19,born:t,flash:0,hp:k===3?bossMax:1,attack,rare,slot:-1,victim:Number.isFinite(attack)?victim++%players.length:0}
    targets.push(a);return a
  }
  spawn(0,0);spawn(1,-.48);spawn(2,.48)
  audio.theme([45,52,57,60,64,60,55,52],120)
  const rumble=audio.loop()
  const end=()=>{
    const sum=(f:(a:typeof crew[number])=>number)=>crew.reduce((n,a)=>n+f(a),0)
    const leader=crew.length===2&&crew[0].score!==crew[1].score?players[Number(crew[1].score>crew[0].score)].seat:undefined
    ctx.finish({winnerSeat:leader,title:phase===3?'All aboard!':'End of the line',score:sum(a=>a.score),
      scores:Object.fromEntries(players.map((p,i)=>[p.seat,crew[i].score+' pts'])),
      stat:sum(a=>a.score)+' pts · '+Math.round(100*sum(a=>a.hits)/Math.max(1,sum(a=>a.shots)))+'% accuracy · '+Math.max(...crew.map(a=>a.best))+' streak · '+sum(a=>a.secrets)+' secrets · '+sum(a=>a.critical)+' head stamps'})
  }
  function wave(){
    const local=beat%160
    if(local===0){
      targets.length=0
      stage=act(t)
      if(stage===1&&!branch)branch=1
      players.forEach((p,i)=>{
        p.face({center:true});crew[i].hp=5;crew[i].down=0;crew[i].ammo=8
      })
      audio.tone(742,.4,.17,1100);next=beat+3
      if(stage===3)spawn(3,0,t+5)
      else{spawn(0,-.36);spawn(1,.32);spawn(2,.05)}
    }
    if(stage===0&&local===138){targets.length=0;for(const a of crew){a.down=0;a.hp=Math.max(1,a.hp)}}
    if(local>=156||stage===0&&local>=138)return
    if(stage<3&&local%48===18&&local<132){
      audio.tone(374,.46,.14,748)
      for(let j=0;j<6;j++){
        const a=spawn([0,2,1][stage],0,j===2?t+3.8:Infinity)
        a.slot=j
      }
      next=beat+11
      return
    }
    if(local%16===4)spawn(4+Math.floor(local/16+stage)%4,local%32===4?-.76:.76,Infinity,local===52||local===116)
    if(beat<next)return
    const period=Math.max(3,[4,4,4,5][stage]-Number(hard)-Number(crew.length>1)-(phase===2?1:0))
    next=beat+period
    const pattern=Math.floor(local/32)+(stage===1&&branch===-1?1:0)
    const count=stage===3?(phase===1?2:1):2+Number((pattern===3||crew.length>1)&&beat%3===0)
    for(let j=0;j<count;j++){
      let lane=(((beat*7+j*3)%5)-2)*.278
      const k=(Math.floor(beat/period)+j+pattern+(branch===-1?2:0))%3
      // Leave space for the largest approach size of an earlier wave.
      if(stage===3)lane=(j===0?1:-1)*(beat%2?1:-1)*.58
      else for(let retry=0;retry<5&&targets.some(a=>a.k===k&&Math.abs(a.lane-lane)<.32);retry++)
        lane=lane>.36?-.58:lane+.29
      const armed=(Math.floor(beat/period)+j)%(hard?4:6)===0
      spawn(k,lane,armed?t+(hard?2.35:3.3):Infinity)
    }
  }
  function fire(i:number,big:boolean){
    const a=crew[i],p=players[i]
    if(defeat>=0||a.down||a.reload||!a.ammo)return
    a.kick=kick=big?.21:.125
    audio.hit(big?.94:.45);audio.tone(big?440:720,.11,.12,94)
    const buddy=crew.find(b=>b!==a&&b.down&&distance(a,b.badge,aspect)<.25)
    const choice=t>=69&&t<80&&!branch&&Math.abs(a.y)<.28&&Math.abs(Math.abs(a.x)-.35)<.28
    if(choice){
      branch=a.x<0?-1:1
      print(a.x,a.y,branch<0?'LOCAL':'EXPRESS')
      audio.tone(533,.4,.16,1050)
    }
    if(buddy){buddy.down=0;buddy.hp=5;print(a.x,a.y,'BACK ON DUTY')}
    const hits=targets.filter(b=>distance(a,b,aspect)<b.r+(big?.26:.042))
      .sort((u,v)=>distance(u,a,aspect)-distance(v,a,aspect)).slice(0,big?6:1)
    const critical=hits.some(b=>b.k<4&&a.y<b.y-b.r*.12)
    stamp(a,!!(hits.length||choice||buddy),critical)
    for(const b of hits){
      b.flash=.15;b.hp-=big?4:critical?2:1
      const dead=b.hp<=0
      if(dead){
        const index=targets.indexOf(b)
        if(index>=0)targets.splice(index,1)
        if(b.k===0)world.unpack(b,aspect)
      }
      if(b.k===3){
        phase=dead?3:Math.max(phase,Math.floor((1-b.hp/bossMax)*3))
        if(dead){
          a.score+=3000;targets.length=prints.length=0
          defeat=0;red=0;world.crash(b,aspect)
          audio.tone(120,.45,.2,48);p.haptic([40,30,80])
        }
      }
      if(b.rare){a.secrets++;a.score+=500}
      if(b.k!==0&&defeat<0)print(b.x,dead?b.y:Math.min(.72,b.y+b.r+.16),b.rare?'SECRET +500':dead?'FOUND':big?'WHAM!':critical?'ENCORE!':'CLANG',a.color)
      if(!ctx.reduced)world.bits.burst(world.place(b.x,b.y,aspect),big?36:15,b.rare?0xffce36:parseInt(a.color.slice(1),16),3)
      audio.tone(460+Math.min(15,a.combo)*40,.2,.1,1340)
      p.haptic(22);hold=.048
    }
    if(!hits.length&&!buddy&&!choice)print(a.x,a.y,'MISS',a.color)
    if(!a.ammo&&defeat<0)print(a.x,.51,p.seat?'FLICK DOWN':'R TO RELOAD')
  }
  function step(dt:number){
    aspect=innerWidth/innerHeight
    if(defeat>=0){
      const before=finale(defeat)
      defeat+=dt
      const now=finale(defeat)
      if(!before.slam&&now.slam){
        audio.hit(.92);audio.tone(196,.5,.22,98)
        for(const p of players)p.haptic(55)
        kick=.2
      }
      for(const [i,note] of [523,659,784,1047].entries()){
        const cue=.2+i*.13
        if(defeat-dt<cue&&defeat>=cue)audio.tone(note,.33,.14)
      }
      kick=Math.max(0,kick-dt)
      world.bits.step(dt);world.step(dt)
      if(now.done){t=325;end()}
      return
    }
    if(t>=320){
      if(!finished){finished=true;audio.tone(780,.68,.15,1560)}
      t+=dt;if(t>=325)end()
      return
    }
    red=Math.max(0,red-dt);kick=Math.max(0,kick-dt);hold=Math.max(0,hold-dt)
    t+=dt
    world.bits.step(dt);world.step(dt)
    for(let j=prints.length-1;j>=0;j--)if((prints[j].life-=dt)<0)prints.splice(j,1)
    if(t>=0&&Math.floor(t*2)!==beat){beat=Math.floor(t*2);wave()}
    const dark=stage===2&&t%12>4
    rumble(47+stage*9,.026);audio.intensity(dark?.08:.28+stage*.16)
    for(const b of [...targets]){
      const age=t-b.born
      if(b.k!==3&&b.born>=0&&age>(b.slot>=0?6:b.k>3?6:4.8)){targets.splice(targets.indexOf(b),1);continue}
      if(!hold){
        b.flash=Math.max(0,b.flash-dt)
        if(b.slot>=0){
          Object.assign(b,formation(stage,b.slot,age))
        }else if(b.k===3){
          b.x=Math.sin(t*(.72+phase*.33))*(phase===2?.46:.26);b.y=-.09+.15*Math.sin(t*2)
          b.r=.39+.065*Math.sin(t*3)
        }else if(b.k>3){
          b.y=b.k%2?-.49:.44;b.r=.13+age*.012
        }else{
          b.x=b.lane+(b.born<0?0:Math.sin(age*1.7+b.lane)*.104*(branch||1))
          b.y=[.03,-.35,.34][b.k]+.075*Math.sin(age*(b.k+2))
          b.r=b.born<0?.28:Math.min(.234,.118+age*.035)
        }
      }
      if(t>=b.attack){
        crew.forEach((a,i)=>{
          if(a.down||i!==b.victim||a.safeUntil>t)return
          const blocked=defend(a)
          print(a.x,.22,blocked?'BLOCK +75':'OUCH!',a.color)
          if(!blocked){
            red=.35
            if(a.down&&crew.length===1)a.down=3
            a.safeUntil=t+a.down+(hard?1.5:2.8)
          }
          players[i].haptic(blocked?28:[45,40,45]);audio.tone(blocked?840:190,.32,.19,blocked?1650:55)
        })
        b.victim=(b.victim+1)%players.length
        b.attack=b.k===3?t+6-phase:Infinity
      }
    }

    crew.forEach((a,i)=>{
      const p=players[i],input=p.seat?p.input:keyboard.mouse
      if(p.custom.some(e=>e.id==='online')){
        a.online=performance.now();a.last=''
        if(a.fallback){a.fallback=false;p.layout({...p.last!,controls:[]})}
      }
      if(p.seat&&performance.now()-a.online>2400&&!a.fallback){
        a.fallback=true
        p.layout({...p.last!,controls:['fire','shield','reload','pauseGame'].map((id,j)=>({id,kind:'button',label:['Stamp','Shield','Reload','Pause'][j]}))})
      }
      aim(a,input.x,input.y,targets,aspect)
      pose(a,p.input.pitch,!!p.buttons.shield?.down||!p.seat&&keyboard.keys.has('Space'),dt)
      a.kick=Math.max(0,a.kick-dt)
      function trigger(down:boolean){
        if(down===a.held)return
        a.held=down
        if(down)a.charge=0
        else{if(a.charge>=0)fire(i,a.charge>.55);a.charge=-1}
      }
      function reload(){
        if(a.ammo===8||a.reload)return
        a.ammo=8;a.reload=.42;audio.tone(177,.18,.16,730);p.face({roll:true})
      }
      if(p.seat)for(const e of p.events){
        if(e.type==='control'){
          if(e.id==='fire')trigger(e.down)
          if(e.id==='reload'&&e.down)reload()
          if(e.id==='level'&&e.down&&t<0&&i===0&&!a.key)hard=!hard
          if(e.id==='level')a.key=e.down
        }else if(e.type==='flick'&&(e.direction[2]<-.18||e.direction[1]<-.22||p.input.pitch<-.15))reload()
      }
      if(!p.seat){
        trigger(keyboard.mouse.down)
        if(keyboard.keys.has('KeyR'))reload()
        const key=keyboard.keys.has('KeyD')
        if(key&&!a.key&&t<0)hard=!hard
        a.key=key
      }
      const warn=targets.some(b=>b.victim===i&&b.attack-t<1.55)
      const state={ammo:a.ammo,warn,hard,practice:t<0,down:!!a.down,stage,leader:i===0}
      const signature=JSON.stringify(state)
      if(signature!==a.last){p.face(state);a.last=signature}
    })
  }
  return {crew,targets,get time(){return t},step,
    render(){
      world.draw(t,stage,targets,kick,branch||1,crew,defeat)
      hud(t,crew,targets,prints,stops[stage],red,hard,branch,phase,bossMax)
    },
    pause(){},resume(){for(const a of crew){a.online=performance.now();a.last='';a.held=false;a.charge=-1}},dispose(){}
  }
}
