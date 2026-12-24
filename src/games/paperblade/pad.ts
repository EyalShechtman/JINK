import type {Face,FaceAPI} from '../../sdk/face'
export function face(a:FaceAPI):Face{
  const section=a.canvas.parentElement!.querySelector('section')!
  section.style.display='none'
  const hum=a.loop('triangle')
  let time=0,flash=0,center=false,mode='Lantern Rush',prompt='',active=false,previous=a.motion.q,wait=0,still=0
  return {event(s){
    if(s.mode)mode=String(s.mode)
    if(s.prompt!==undefined)prompt=String(s.prompt)
    if(s.active!==undefined)active=!!s.active
    if(s.cut){if(flash<-.15)flash=.19;a.noise(.12,.14);a.tone(950,.28,.18,155)}
  },dispose(){section.style.display=''},frame(dt){
    time+=dt;flash-=dt;wait+=dt
    const {width:w,height:h,ctx:c,buttons,motion:{q}}=a,u=Math.min(w,h)
    const speed=2*Math.acos(Math.min(1,Math.abs(q.reduce((s,v,i)=>s+v*previous[i],0))))/Math.max(.008,dt)
    previous=q
    hum(90+Math.min(650,speed*58),Math.min(.14,speed*.016))
    if(wait>.18&&speed>3){a.noise(.1,.045);a.haptic(9);wait=0}
    if(!center&&buttons.origin?.down){a.recentre();a.tone(530)}
    center=!!buttons.origin?.down
    if(Math.hypot(q[0],q[2])<.08&&speed<.26&&Math.abs(q[1])<.16){
      if(still>=0&&(still+=dt)>.86){a.recentre();still=-1}
    }else still=0
    const gold='#fbb54e',cream='#fff2cf',ink='#14182e',x=w/2
    c.fillStyle=flash>0&&!a.reduced?'#96282a':ink;c.fillRect(0,0,w,h)
    for(let i=0;i<28;i++){
      const x=(i*137.7)%w,y=(i*83+(a.reduced?0:time*12))%h
      c.save();c.translate(x,y);c.rotate(i*4);c.fillStyle=i%3?'#222743':'#472734'
      c.fill(new Path2D('M0 -10L3 -4L12 -6L6 2L9 6L0 4L-9 6L-6 2L-12 -6L-3 -4Z'));c.restore()
    }
    function rect(col:string,x:number,y:number,w:number,h:number,r=0){
      c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
    }
    function text(s:string,x:number,y:number,size:number,col=cream){
      c.font=u*size+'px "Lilita One", sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y)
    }
    const width=u*.35
    rect(cream,x-width*.3,0,width*.6,h*.25)
    rect('#bacad1',x-width*.3,0,width*.23,h*.25)
    rect(a.color,x-width*.54,h*.22,width*1.08,h*.63,15)
    for(let i=0;i<8;i++){
      const y=h*(.23+i*.075)
      for(const s of [-1,1]){
        c.strokeStyle=s<0?'#27243c':'#423957';c.lineWidth=h*.036
        c.beginPath();c.moveTo(x-width*.52,y+h*.035-s*h*.034);c.lineTo(x+width*.52,y+h*.035+s*h*.034);c.stroke()
      }
    }
    for(const y of [.21,.84]){
      const l=y===.21?u*.83:u*.41
      rect('#9e5228',x-l/2,h*y,l,u*.075,18);rect(gold,x-l/2,h*y,l,u*.046,18)
    }
    rect(ink,x-u*.306,h*.072,u*.612,u*.105,18);text(mode,x,h*.072+u*.052,.069,gold)
    c.save();c.translate(x,h*.21+u*.03);c.rotate(Math.PI/4)
    rect(ink,-u*.047,-u*.047,u*.094,u*.094,4);rect(a.color,-u*.03,-u*.03,u*.06,u*.06,3);c.restore()
    if(prompt){rect(ink,x-u*.42,h*.49,u*.84,u*.2,18);text(prompt,x,h*.49+u*.1,.125,gold)}
    if(!active){
      const dx=Math.sin(time*4)*u*.27
      c.save();c.translate(x+dx,h*.47);c.rotate(dx/u*2)
      rect(cream,-.04*u,-.085*u,u*.08,u*.17,8);rect(ink,-.031*u,-.07*u,.062*u,.118*u,4);c.restore()
      rect(ink,x-u*.42,h*.59,u*.84,u*.091,10);text('Short cuts  ·  Hold tight',x,h*.59+u*.046,.056)
      if(mode!=='Blade Duel'){
        rect('#b42727',x-u*.34,h*.71,u*.68,u*.115,18);text(mode==='Lantern Rush'?'The Five Folds':'Lantern Rush',x,h*.71+u*.057,.064)
        a.zone('folds',x-u*.34,h*.71,u*.68,u*.115)
      }
    }
    text('Recentre',w*.2,h*.92,.055);text('Pause',w*.8,h*.92,.055)
    a.zone('origin',0,h*.85,w*.39,h*.15);a.zone('pauseGame',w*.61,h*.85,w*.39,h*.15)
  }}
}
