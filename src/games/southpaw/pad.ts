import "./fallback.css"
import type {Face,FaceAPI} from '../../sdk/face'
export function face(a:FaceAPI):Face{
  let msg='',stars=0,practice=true,vs=false,bag=false,t=0,gas=100,press=false,high=false
  return {event(s){msg=String(s.msg);stars=+s.stars;gas=+s.gas;practice=!!s.practice;vs=!!s.vs;bag=!!s.bag},
    frame(dt){
      t+=dt
      const {ctx:c,width:w,height:h,motion:m}=a,u=Math.min(w,h),cream='#fff3d4',dark='#291935'
      const wind=m.wind>.25
      if(wind&&!high){a.noise(.09,.11);a.haptic(9)}
      high=wind
      function rect(x:number,y:number,b:number,d:number,r:number,col:string){
        c.fillStyle=col;c.beginPath();c.roundRect(x-b/2,y-d/2,b,d,r);c.fill()
      }
      function text(str:string,x:number,y:number,size:number,col=cream){
        c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.font=size*u+'px "Lilita One",sans-serif';c.fillText(str,x*w,y*h)
      }
      c.fillStyle='#641628';c.fillRect(0,0,w,h)
      c.save();c.translate(w/2,h*.36);c.rotate(a.reduced?0:m.wheel*.36)
      const k=1+(a.reduced?0:m.wind*.11)
      c.scale(k,k)
      rect(0,0,w*1.08,h*.68,u*.32,'#bf2227')
      rect(0,-h*.055,w*.98,h*.49,u*.25,a.color==='#4cbfff'?'#1967ad':'#f23d2d')
      rect(0,-h*.16,w*.26,h*.021,u*.04,'#ff8651')
      for(const s of [-1,1]){
        c.strokeStyle='#ffbb79';c.lineWidth=2;c.setLineDash([6,5])
        c.beginPath();c.moveTo(s*w*.44,-h*.11);c.lineTo(s*w*.44,h*.15);c.stroke()
      }
      c.restore()
      const pulse=a.reduced?0:Math.max(0,Math.sin(t*5))
      rect(w*.5,h*.323,u*(.13+.05*pulse),u*(.23+.07*pulse)*(w>h?.6:1),10,dark)
      rect(w*.5,h*.32,u*(.1+.05*pulse),u*(.18+.07*pulse)*(w>h?.6:1),6,cream)
      text('↑',.5,.32,.09,dark)
      text(msg||(practice?'Short jab':'Guard up'),.5,.47,.09)
      text(practice?'Side hook   /   Up upper   /   Down body':'★'.repeat(stars)+'☆'.repeat(3-stars)+(stars===3?'  Upper = Star':''),.5,.56,.047)
      rect(w*.5,h*.657,w,h*.115,0,dark)
      rect(w*.5,h*.657,w*.8*gas/100,h*.024,6,'#ffcd43')
      text('Recentre',.21,.12,.051)
      a.zone('center',.04*w,.055*h,.34*w,.14*h)
      if(a.buttons.center?.down&&!press){a.recentre();a.tone(660)}
      press=!!a.buttons.center?.down
      if(!vs&&practice){text(bag?'Fight':'Bag',.52,.12,.065);a.zone('bag',w*.39,h*.055,w*.26,h*.14)}
    }}
}
