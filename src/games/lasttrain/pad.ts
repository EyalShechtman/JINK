import type {Face,FaceAPI} from '../../sdk/face'
export function face(a:FaceAPI):Face{
  const c=a.ctx,ink='#111c39',paper='#fff0ca',gold='#ffc840'
  let leader=true,ammo=8,warn=false,down=false,practice=true,hard=false,time=0,roll=0,kick=0,charge=0
  let heartbeat=0,trigger=-1
  const abort=new AbortController()
  const options={capture:true,signal:abort.signal}
  addEventListener('pointerdown',e=>{
    const id=(e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id
    if(id==='center'){a.recentre();a.tone(670)}
    if(id==='fire'&&trigger<0){trigger=e.pointerId;a.tone(310,.055,.15,540)}
  },options)
  function release(e:PointerEvent){
    if(e.pointerId!==trigger)return
    trigger=-1
    if(ammo&&!down&&!roll){kick=.13;a.tone(470,.13,.23,92);a.noise();a.haptic(16)}
  }
  addEventListener('pointerup',release,options)
  addEventListener('pointercancel',release,options)
  return {
    dispose(){abort.abort()},
    event(e){
      if(e.center&&Math.abs(a.motion.pitch)<.3&&Math.abs(a.motion.x)<.45)a.recentre()
      if(e.roll){roll=.45;a.noise(.17);a.tone(800,.18,.25,180);a.haptic([13,40,15])}
      if('ammo' in e){leader=!!e.leader;ammo=+e.ammo;warn=!!e.warn;down=!!e.down;practice=!!e.practice;hard=!!e.hard}
    },
    frame(dt){
      if((heartbeat-=dt)<=0){a.send('online',true);heartbeat=1}
      time+=dt;roll=Math.max(0,roll-dt);kick=Math.max(0,kick-dt)
      const {width:w,height:h,color}=a,u=Math.min(w,h)/100
      charge=trigger>=0?charge+dt:0
      function rect(x:number,y:number,W:number,H:number,col:string,r=3){
        c.beginPath();c.roundRect(w*(x-W/2),h*(y-H/2),w*W,h*H,r*u);c.fillStyle=col;c.fill()
      }
      function text(s:string,x:number,y:number,size:number,col=ink){
        c.font=size*u+'px "Lilita One", sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(s,w*x,h*y,w*.94)
      }
      function key(id:string,s:string,x:number,y:number,W:number,H:number,col:string,size:number){
        a.zone(id,(x-W/2)*w,(y-H/2)*h,W*w,H*h)
        rect(x,y+.009,W,H,'#070e24');rect(x,y,W,H,a.buttons[id]?.down?gold:col)
        text(s,x,y,size)
      }
      rect(.5,.5,1,1,ink,0)
      rect(.5,.5,.97,.98,color,6);rect(.5,.5,.92,.95,ink,5)
      for(const x of [.075,.925])for(const y of [.035,.965]){
        rect(x,y,4*u/w,4*u/h,'#7e8aab')
        rect(x,y,2.8*u/w,.6*u/h,ink)
      }
      for(let j=0;j<6;j++)for(const x of [.058,.942])rect(x,.476+j*.036,.025,.016,'#43516a',1)
      key('level',practice&&leader?(hard?'Rush  •  Tap to switch':'Regular  •  Tap to switch'):'NIGHT   /   09',.355,.093,.55,.084,paper,4.4)
      key('pauseGame','Pause',.78,.093,.24,.084,gold,5)
      rect(.5,.255,.86,.19,paper)
      text(down?'Badge dropped':warn?'Raise upright!':roll?'Rolling…':ammo+'   /   8     STAMPS',.5,.217,7)
      for(let j=0;j<8;j++){
        const x=.15+j*.1
        rect(x,.298,.083,.068,j<ammo?color:'#ae9c94',.9)
        text(j<ammo?'✦':'·',x,.298+.01*Math.sin(roll*50),6)
      }
      text(warn?'SHIELD   ↑':practice?'Hold tight. Clear some space.':'Flick down to refill',.5,.395,5.3,gold)
      c.save();if(!a.reduced)c.translate(0,kick*u*26)
      key('fire','',.5,.565,.84,.24,charge>.55?gold:color,8)
      text(charge>.55?'RELEASE':'STAMP',.5,.547,12)
      text('HOLD TO CHARGE',.5,.622,4.3)
      c.restore()
      if(practice){
        c.save();c.translate(.174*w,.555*h);c.rotate(a.reduced?0:Math.sin(time*4)*.5)
        rect(0,0,9*u/w,16*u/h,ink,1);rect(0,0,7*u/w,12*u/h,paper,1);c.restore()
      }
      key('reload','Reload',.28,.763,.395,.1,gold,6)
      key('shield','Shield',.72,.763,.395,.1,a.motion.pitch>.69?color:paper,6)
      key('center','Recentre',.5,.894,.84,.105,paper,7)
    }}
}
