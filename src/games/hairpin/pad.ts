import type {Face,FaceAPI} from '../../sdk/face'
export function face(a:FaceAPI):Face{
  const motor=a.loop('triangle'),style=document.createElement('style')
  style.textContent='main.bare section{display:none}'
  document.head.append(style)
  let solo=true,leader=true,t=0,speed=0,rank=0,ready=true,course='',trial=false,setup=true,center=false
  return {
    event(s){
      solo=!!s.solo;leader=!!s.leader;speed=Number(s.speed);rank=Number(s.rank);ready=!!s.ready
      course=String(s.course);trial=!!s.trial;setup=!!s.setup
    },
    frame(dt){
      t+=dt
      const {width:w,height:h,ctx:c,buttons:b}=a,r=Math.min(w*.215,h*.436)
      const ink='#101931',cream='#fff2cc',mint='#91ffdd'
      const text=(label:string,x:number,y:number,size:number,color=cream)=>{
        c.fillStyle=color;c.font='900 '+size+'px system-ui';c.fillText(label,x,y)
      }
      c.fillStyle=ink;c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle'
      c.save();c.translate(w/2,h/2)
      const wheel=a.motion.wheel
      c.rotate(wheel?-Math.sign(wheel)*(.035+1.36*Math.abs(wheel)**(1/1.18)):setup&&!a.reduced?.35*Math.sin(t*3):0)
      const ring=(radius:number,color:string,width:number)=>{
        c.strokeStyle=color;c.lineWidth=width*r;c.beginPath();c.arc(0,0,r*radius,0,7);c.stroke()
      }
      ring(.75,'#233753',.007)
      ring(.95,'#050d23',.32);ring(.95,a.color,.24);ring(.875,'#091532',.026)
      for(let i=0;i<60;i++){
        c.fillStyle=i===0?cream:'#121930'
        c.fillRect(-r*(i?.009:.06),-r*1.07,r*(i?.018:.12),r*(i?i%5?.07:.13:.24))
        c.rotate(Math.PI/30)
      }
      for(const angle of [0,Math.PI,Math.PI/2]){
        c.save();c.rotate(angle);c.fillStyle=a.color;c.fillRect(0,-r*.105,r*.9,.21*r)
        c.fillStyle=ink;c.fillRect(r*.64,-r*.042,r*.15,r*.084);c.restore()
      }
      c.fillStyle='#172949';c.beginPath();c.arc(0,0,r*.62,0,7);c.fill();ring(.6,'#70aea9',.025)
      for(let i=0;i<6;i++){
        c.fillStyle=speed>i*28?a.color:'#34516c';c.fillRect((i-3)*r*.105,-r*.41,r*.084,r*.08)
      }
      text(String(speed),0,-r*.08,.39*r)
      text('KM/H',0,.15*r,.11*r,mint)
      text(trial?'TRIAL':rank?'P'+rank:'GRID',0,.36*r,.16*r)
      c.restore()
      function key(id:string,label:string,x:number,y:number,width:number,height:number,color:string){
        a.zone(id,x*w,y*h,width*w,height*h)
        c.fillStyle=b[id]?.down?cream:color
        c.beginPath();c.roundRect(x*w+4,y*h+4,width*w-8,height*h-8,h*.044);c.fill()
        if(height>.3){
          c.fillStyle='#1125402e'
          for(let j=0;j<3;j++)c.fillRect((x+.036)*w,(y+.08+j*.028)*h,(width-.072)*w,h*.012)
          for(const d of [.032,width-.032])for(const v of [.055,height-.055]){
            c.beginPath();c.arc((x+d)*w,(y+v)*h,h*.013,0,7);c.fill()
          }
        }
        text(label,(x+width*.5)*w,(y+height*.5)*h,Math.min(h*(height>.3?.072:.057),width*w/(label.length*.75)),ink)
      }
      key('center','RECENTRE',.025,.035,.205,.15,'#80a8b8')
      key('pauseGame','PAUSE',.775,.035,.2,.15,'#80a8b8')
      key('course',setup?leader?course||'Course':'Course 1P':'BRAKE',.025,.22,.205,.22,setup?mint:'#fe9361')
      key('mode',setup?(trial?'Time trial':solo?'Race':'Grid'):'DRIFT',.025,.45,.205,.51,a.color)
      key('push',ready?'BOOST':'Charging',.775,.22,.2,.22,ready?'#ffcd43':'#577590')
      key('gas','GO',.775,.45,.2,.51,mint)
      const throttle=b.gas?.down?1-Math.max(0,b.gas.y)*.67:0
      c.fillStyle=ink
      for(let i=0;i<7;i++)if(i/7<throttle)c.fillRect(.802*w+i*.021*w,h*.85,.015*w,h*.05)
      motor(48+speed*.52+throttle*18,.009+throttle*.016)
      if(b.center?.down&&!center){a.recentre();a.haptic(16)}
      center=!!b.center?.down
    },
    dispose(){style.remove()}
  }
}
