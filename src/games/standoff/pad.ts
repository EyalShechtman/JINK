import type {FaceAPI,Face} from '../../sdk/face'
import {elevation,holster,miss,foul,rules} from './rules'
const ink='#261b38',brass='#ffba45',cream='#fff0c7',wood='#9e3f29'
export function face(a:FaceAPI):Face{
  const c=a.ctx,abort=new AbortController(),signal=abort.signal
  let h=holster(),serial=-1,rule=0,at=0,ready=false,sent=false,playing=false,verdict='',pitch=0
  let count=0,last=performance.now(),manual=false,seen=false,bump=0,tip=0,practice=false
  let frameKey='',previous=0
  function report(){
    if(h.time&&!sent){
      sent=true;bump=.24
      a.send('shot',[serial,h.time,h.rate].join(','))
      a.noise(.082);a.tone(h.time>=miss?210:740,.19,.25,73);a.haptic(24)
    }
  }
  function sample(angle:number,t:number){
    pitch=angle;h.sample(angle,t)
    if(!at&&playing&&h.ready!==ready){
      ready=h.ready;a.send('pose',ready?serial:-serial)
      if(ready){a.haptic(14);a.tone(220,.076)}
    }
    report()
  }
  addEventListener('deviceorientation',e=>{
    if(e.beta==null||!playing||manual)return
    seen=true;last=performance.now()
    sample(elevation(e.beta),last)
  },{signal})
  addEventListener('pointerdown',e=>{
    const id=(e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id
    if(id==='center'){a.recentre();a.tone(550);return}
    if(!playing||id!=='fire'&&id!=='bottle')return
    const now=performance.now()
    if(!at){practice=true;a.tone(340,.14,.19,93);bump=.18;return}
    h.fire(now,rule!==3||id==='bottle')
    if(!h.time)tip=now+500
    report()
  },{capture:true,signal})
  return {dispose(){abort.abort()},
    event(e){
      const now=performance.now()
      if('round' in e){
        serial=Number(e.round);rule=Number(e.rule);playing=!!e.active;h=holster();ready=sent=false
        at=count=0;verdict=playing?'':'In the stands';last=now;manual=false;seen=false
      }
      if('sync' in e)a.send('pong',[serial,e.sync,now].join(','))
      if('at' in e&&e.id===serial&&playing){
        at=Number(e.at)
        if(at-now<400){a.send('late',serial);return}
        h.arm(at);report()
      }
      if('result' in e){playing=false;verdict=String(e.result);at=0}
    },
    frame(dt){
      const now=performance.now(),w=a.width,H=a.height,u=Math.min(w,H)/100
      bump=Math.max(0,bump-dt)
      if(playing&&now-last>1600&&!at)manual=true
      if(playing&&manual)sample(a.buttons.hip?.down?-80:0,now)
      if(playing&&at){
        if(!sent&&!manual&&now-last>1200){a.send('late',serial);sent=true}
        const beats=rule===1?3:rule===2?2:1
        while(count<beats&&now>=at-(beats-1-count)*820){
          count++;a.tone(865,.51,.24);a.tone(1320,.28,.11)
          if(count===beats)a.haptic(28)
        }
        if(!sent&&now-at>2300){a.send('shot',[serial,miss,h.rate].join(','));sent=true}
      }
      const go=at>0&&now>=at,live=go&&!sent
      // Sample and ring every frame, only repaint a changing face.
      const signature=[w,H,serial,rule,ready,manual,seen,sent,live,count,verdict,tip>now,practice,Math.round(pitch),bump].join('/')
      if(signature===frameKey&&(ready||at||now-previous<42))return
      frameKey=signature;previous=now
      function rect(x:number,y:number,width:number,height:number,col:string,r=3){
        c.fillStyle=col;c.beginPath();c.roundRect((x-width/2)*w,(y-height/2)*H,width*w,height*H,r*u);c.fill()
      }
      function text(s:string,x:number,y:number,size:number,col=cream,max=.9){
        c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.font=size*u+'px "Lilita One",sans-serif';c.fillText(s,x*w,y*H,w*max)
      }
      function key(id:string,s:string,x:number,y:number,width:number,height:number,color:string,size:number){
        a.zone(id,w*(x-width/2),H*(y-height/2),width*w,height*H)
        rect(x,y+.008,width,height,'#160f25');rect(x,y,width,height,a.buttons[id]?.down?cream:color)
        text(s,x,y,size,ink,width-.03)
      }
      rect(.5,.5,1,1,ink,0);rect(.5,.5,.965,.98,brass,6);rect(.5,.5,.938,.962,wood,5)
      for(let j=0;j<23;j++)rect(.5,.053+j*.041,.91,.003,'#772e2a')
      rect(.5,.5,.876,.93,ink,5)
      key('center','Recentre',.31,.108,.405,.087,cream,5.6)
      key('pauseGame','Pause',.727,.108,.33,.087,brass,5.6)
      text(rules[rule],.5,.209,7,brass)
      const angle=at||ready?pitch*Math.PI/180:a.reduced?-1.18:-.75+.72*Math.sin(now*.004)
      c.save();c.translate(w*.5,H*.353)
      for(let i=0;i<24;i++){
        c.rotate(Math.PI/12);rect(0,-13*u/H,.006,2.8*u/H,i%3?wood:brass)
      }
      c.rotate(-angle);rect(0,0,22*u/w,11*u/H,cream,2);rect(0,0,18*u/w,8*u/H,a.color,1)
      rect(8*u/w,0,2*u/w,6*u/H,ink);rect(13*u/w,0,3*u/w,4*u/H,brass)
      c.restore()
      const label=verdict||(sent?h.time===foul?'Too soon!':h.time>=miss||!h.time?'Miss':h.time+' ms':tip>now?'Aim level':live?'DRAW!':count?rule===2?'Blue • Wait':count+' • Wait':ready?'Holstered':manual?'Hold HIP':practice?'Now point down':'Top edge down')
      rect(.5,.537,.8,.103,live?'#ff4c39':ready?'#62e0ad':cream)
      text(label,.5,.537,7,ink,.77)
      c.save();if(!a.reduced)c.translate(0,bump*u*13)
      const bottle=rule===3
      key('fire',bottle?'Hat':'STAMP',bottle?.292:.5,.719,bottle?.356:.796,.193,a.color,10)
      key('bottle','Bottle',bottle?.705:2,.719,.356,.193,brass,8)
      c.restore()
      if(manual)key('hip','HIP',.5,.89,.76,.103,brass,7)
      else text(seen?'Hold tight. Clear some space.':'Checking motion…',.5,.89,4.7,cream,.8)
    }}
}
