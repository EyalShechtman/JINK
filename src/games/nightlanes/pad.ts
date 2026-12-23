import type {Face,FaceAPI} from '../../sdk/face'
export function face(a:FaceAPI):Face{
  let t=0,held=false,center=false,status='',mode='',count='',aim=0,stance=0
  const hum=a.loop('triangle')
  return {event(e){if(e.reset)aim=stance=0},layout(l){status=l.status||'';mode=l.private||'';count=l.icon||''},
    frame(dt){
      t+=dt
      const {ctx:c,width:w,height:h,buttons:b,motion:m}=a
      const wide=w>h,u=Math.min(w,h)/390,x=wide?w*.72:w/2,y=wide?h*.48:h*.49,r=wide?h*.35:Math.min(w*.47,h*.235)
      const down=!!b.grip?.down
      if(held!==down){a.haptic(15);a.tone(down?173:320,.17,.2,down?70:710);held=down}
      if(b.center?.down&&!center){a.recentre();a.tone(540);aim=stance=0}
      center=!!b.center?.down
      hum(76+m.wind*130,held?m.wind*.08:0)
      c.fillStyle='#271733';c.fillRect(0,0,w,h)
      const cream='#fff1cc',mint='#65ebca',gold='#ffc55a'
      function text(s:string,x:number,y:number,size=20,color=cream,max=w*.94){
        c.fillStyle=color;c.font='900 '+size*u+'px "Lilita One", sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max)
      }
      const left=wide?w*.225:w/2,d=wide?w*.4:w*.92
      text(status,left,h*.08,26,mint,d)
      text('Swing back, then through',left,h*(wide?.17:.137),20,cream,d)
      text('Lift your thumb. Keep the phone!',left,h*(wide?.24:.18),17,gold,d)
      c.save();c.translate(x,y);c.rotate(m.roll*.55)
      const g=c.createRadialGradient(-r*.42,-r*.53,2,0,0,r)
      g.addColorStop(0,'#a6f6d0');g.addColorStop(.32,'#27bfac');g.addColorStop(.86,'#126070');g.addColorStop(1,'#092d48')
      function disk(x:number,y:number,r:number,color:string|CanvasGradient){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
      disk(0,0,r+4,held?gold:mint);disk(0,0,r,g)
      for(const s of [-1,1]){disk(s*r*.25,-r*.4,r*.154,mint);disk(s*r*.25,-r*.42,r*.15,'#19152e')}
      disk(0,r*.24,r*.42,held?gold:'#092138');disk(0,r*.24,r*.38,held?'#662343':'#261c37')
      text(status==='Rolling…'?'ROLL':held?'LIFT':'HOLD',0,r*.24,31,held?gold:cream,r*.69)
      c.restore()
      a.zone('grip',x-r,y-r,r*2,r*2)
      if(!held&&!a.reduced){
        c.save();c.translate(left,h*(wide?.35:.235));c.rotate(Math.sin(t*4)*.87)
        c.fillStyle=gold;c.fillRect(-8*u,-14*u,16*u,31*u);c.fillStyle='#322041';c.fillRect(-6*u,-12*u,12*u,23*u);c.restore()
      }
      for(const [i,id] of ['aim','stance'].entries()){
        const cy=h*((wide?.47:.755)+i*(wide?.12:.064))
        a.zone(id,left-d/2,cy-h*.03,d,h*.06)
        if(b[id]?.down){if(i)stance=b[id].x;else aim=b[id].x}
        c.fillStyle='#825274';c.fillRect(left-d/2,cy-3,d,6)
        disk(left+(i?stance:aim)*d*.46,cy,11*u,mint)
        text(i?'STANCE':'AIM',left,cy-17*u,14)
      }
      for(const [i,s] of [mode,count,'Recentre','Pause'].entries()){
        const cx=left+(i%2-.5)*d*.5,cy=h*((wide?.735:.89)+Math.floor(i/2)*(wide?.14:.065))
        a.zone(['mode','people','center','pauseGame'][i],cx-d*.24,cy-h*.03,d*.48,h*.06)
        text(s,cx,cy,19,i<2?gold:cream,d*.45)
      }
    }}
}
