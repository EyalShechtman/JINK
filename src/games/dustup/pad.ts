import type {FaceAPI,Face} from '../../sdk/face'
export function face(a:FaceAPI):Face{
  let last='',mission='',item='',cool=0,bird=false,score=0,bonus=false,practice=true,time=0
  const prev:Record<string,boolean>={}
  return {event(s){
    mission=String(s.mission);item=String(s.item);cool=+s.cool;bird=!!s.bird;score=+s.score;bonus=!!s.bonus;practice=!!s.practice
  },frame(dt){
    time+=dt
    const {ctx:c,width:w,height:h,buttons}=a,ink='#291f36',cream='#fff1d2',yellow='#ffcb3b'
    function disk(x:number,y:number,r:number,color:string){
      c.fillStyle=color;c.beginPath();c.arc(w*x,h*y,h*r,0,Math.PI*2);c.fill()
    }
    function text(str:string,x:number,y:number,size:number,col=cream){
      c.fillStyle=col;c.font=h*size+'px "Lilita One",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(str,w*x,h*y,w*.4)
    }
    // Repaint on touch, cooldown and mission changes. Idle pads can leave the canvas alone.
    const key=[w,h,a.color,mission,item,bird,score,bonus,Math.ceil(cool*10),
      buttons.steer?.down,buttons.steer?.x,buttons.steer?.y,buttons.dash?.down,buttons.hop?.down,
      practice&&!a.reduced?Math.floor(time*24):-1].join('|')
    if(last===key)return
    last=key
    c.fillStyle=a.color;c.fillRect(0,0,w,h)
    c.fillStyle=ink
    for(let i=0;i<w;i+=36){c.beginPath();c.moveTo(i,0);c.lineTo(i+19,0);c.lineTo(i+4,h*.049);c.lineTo(i-15,h*.049);c.fill()}
    c.beginPath();c.roundRect(w*.04,h*.09,w*.92,h*.8,h*.33);c.fill()
    const s=buttons.steer,ghost=practice&&!s?.down&&!a.reduced
    const x=.226+(ghost?Math.sin(time*4)*.14:(s?.down?s.x*.16:0))*h/w,y=.51+(s?.down?s.y*.16:0)
    disk(.226,.51,.312,'#120f22');disk(.226,.51,.284,'#51465f')
    for(let i=0;i<12;i++)disk(.226+.25*h/w*Math.sin(i*Math.PI/6),.51+.25*Math.cos(i*Math.PI/6),.013,cream)
    disk(x,y+.029,.174,ink);disk(x,y,.17,a.color);disk(x,y,.132,cream)
    text('DRIVE',x,y,.051,ink)
    a.zone('steer',w*.226-h*.31,h*.2,h*.62,h*.62)
    text(bonus?'BONUS +1':'SECRET',.48,.34,.048,yellow)
    text(mission,.48,.418,.048)
    text(score+' pts',.48,.64,.063)
    text('Ⅱ',.49,.178,.06)
    a.zone('pauseGame',w*.41,h*.1,w*.16,h*.14)
    for(const [id,x,y,label,col] of [['hop',.69,.62,'HOP',cream],['dash',.84,.394,bird?'DROP':'DASH',yellow]] as const){
      const pressed=!!buttons[id]?.down
      if(pressed&&!prev[id]){a.haptic(16);a.tone(id==='hop'?310:175,.13,.2,id==='hop'?525:62)}
      prev[id]=pressed
      const v=y+(pressed?.035:0)
      disk(x,y+.05,.177,'#100c1a');disk(x,v,.171,col);text(label,x,v,.064,ink)
      a.zone(id,w*x-h*.18,h*(y-.18),h*.36,h*.36)
      if(id==='dash'&&cool>0){c.beginPath();c.strokeStyle=a.color;c.lineWidth=8;c.arc(w*x,h*v,h*.14,-1.57,-1.57+6.28*cool/1.72);c.stroke()}
    }
    text(item?'Dash + '+item:bird?'Drop soap':'Hold Hop to spin',.7,.833,.05,yellow)
  }}
}
