import type {Context} from '../../sdk'
import {flight} from './physics'
export function mount(ctx:Context){
  const canvas=document.createElement('canvas')
  canvas.width=1600;canvas.height=900
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  ctx.ui.root.append(canvas)
  const c=canvas.getContext('2d')!,{keyboard,audio}=ctx
  const bows=ctx.players.map(p=>{
    p.layout({slug:'kitearrow',modes:['pointer','tilt'],controls:[{kind:'pull-string',id:'draw',label:'Pull down'},{kind:'button',id:'pauseGame',label:'Pause'}]})
    return {p,x:800,y:450,power:0,held:0,shots:0,hum:audio.loop()}
  })
  const arrows:{x:number,y:number,dx:number,dy:number,seconds:number,t:number}[]=[]
  return {bows,step(dt:number){
    for(const b of bows){
      const {p}=b,m=p.seat?p.input:keyboard.mouse
      const sway=Math.min(28,b.held**2*2)
      b.x=800+800*m.x+sway*Math.sin(ctx.now()*4)
      b.y=450+450*m.y+sway*Math.cos(ctx.now()*3)
      function draw(down:boolean,power:number){
        if(down){
          if(Math.floor(power*8)>Math.floor(b.power*8))p.haptic(7)
          b.power=power
        }else{
          if(Math.max(b.power,power)>.07){
            arrows.push({x:b.x,y:b.y,...flight(Math.max(b.power,power),1,p.input.roll),t:0})
            audio.hit(.5);p.haptic([24,18,10]);b.shots++
          }
          b.power=b.held=0
        }
      }
      if(!p.seat)draw(keyboard.mouse.down||keyboard.keys.has('Space'),Math.min(1,b.held*1.8))
      for(const e of p.events)if(e.type==='control'&&e.id==='draw')draw(e.down,e.y)
      if(p.seat?p.buttons.draw?.down:b.power||keyboard.mouse.down||keyboard.keys.has('Space'))b.held+=dt
      b.hum(95+b.power*246,b.power*.018)
    }
    for(const a of arrows)a.t+=dt/a.seconds
  },render(){
    c.fillStyle='#78cddd';c.fillRect(0,0,1600,900)
    for(const b of bows){
      c.strokeStyle=b.p.color;c.lineWidth=8;c.beginPath();c.arc(b.x,b.y,52-32*b.power,0,7);c.stroke()
    }
    for(const a of arrows)c.fillRect(a.x+a.dx*a.t*a.t,a.y+a.dy*a.t*a.t,12,12)
  },pause(){},resume(){},dispose(){}}
}
