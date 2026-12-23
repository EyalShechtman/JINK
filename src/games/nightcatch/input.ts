import type {Context,Player} from '../../sdk'
import {circle} from '../../sdk/motion'

export function grip(ctx:Context,p:Player){
  const spin=circle()
  let lastPitch=0,fallback=0,down=false,turn=0,last=-5,power=0,release=-5,fast=false,peak=0,armed=false
  return ()=>{
    const {keys,mouse,axis}=ctx.keyboard,t=ctx.now(),v=p.input
    const held=p.seat?!!(p.buttons.substitute?.down||p.buttons.spool?.down):mouse.down||keys.has('Space')
    let lift=held&&!down,turns=0
    function point(x:number,y:number){
      const a=spin(x,y)
      turns+=Math.abs(a-turn);turn=a
    }
    turns+=Math.min(.33,Math.abs(v.reel-fallback));fallback=v.reel
    if(!p.seat){
      point(mouse.down?mouse.x:0,mouse.down?mouse.y:0)
      if(keys.has('Space'))turns+=.018
    }
    if(held&&!down)armed=true
    if(!held&&down)release=t
    down=held
    const strike=v.jolt>.34
    lift ||= strike&&!fast || v.pitch-lastPitch>.17
    lastPitch=v.pitch
    fast=strike
    if(held||strike)peak=Math.max(peak,v.wind,v.jolt)
    for(const e of p.events){
      if(e.type==='control'){
        if(e.id==='substitute'||e.id==='spool'){
          if(!e.down){release=t;point(0,0)}
          else{lift ||= !held;armed=true;point(e.x,e.y)}
        }
      }else{
        lift=true;power=e.power;last=t
        if(!armed&&!held&&e.direction[2]===0&&e.peak===14){release=t;armed=true}
      }
    }
    let cast=0,accuracy=0
    if(armed&&!held&&t-release<.5&&(t-last<.46||t-release>.15||!p.seat)){
      cast=t-last<.46?power:peak||.66
      accuracy=Math.max(0,1-Math.abs(release-last+.05)*2.5)
      armed=false;peak=0
    }
    return {cast,accuracy,lift,turns,held,roll:p.seat?v.roll:axis('ArrowLeft','ArrowRight')*.48,pitch:v.pitch}
  }
}
