import type {FaceAPI,Face} from '../../sdk/face'
import {angle} from './swing'
export function face(a:FaceAPI):Face{
  let t=0,held=false,center=false,aim=0,status='',club='',mode='',flash=0
  const air=a.loop('triangle')
  return {layout(l){status=l.status||'';club=l.icon||'';mode=l.private||''},
    event(e){if(e.hit){flash=.34;a.noise(.04,.18);a.tone(760,.14,.2,340)}if(e.reset)aim=0},
    frame(dt){
      t+=dt;flash=Math.max(0,flash-dt)
      const {ctx:c,width:w,height:h,buttons:b,motion:m}=a
      const wide=w>h,u=Math.min(w,h)/390,x=w*(wide?.73:.5),y=h*(wide?.51:.53),r=Math.min(h*.19,w*.27)
      const down=!!b.hold?.down
      if(held!==down){a.tone(down?225:135,.11);a.haptic(12);held=down}
      if(b.center?.down&&!center){a.recentre();aim=0;a.tone(510)}
      center=!!b.center?.down
      air(100+245*m.wind,m.wind*.07)
      const cream='#fff2c6',gold='#ffbe33',ink='#123b42',dark='#0b2a39'
      function text(s:string,x:number,y:number,size:number,color=cream,max=w*.93){
        c.fillStyle=color;c.font='900 '+size*u+'px "Lilita One",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max)
      }
      function line(x:number,y:number,X:number,Y:number,width:number,color:string){
        c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke()
      }
      c.fillStyle=ink;c.fillRect(0,0,w,h)
      c.fillStyle=dark;c.fillRect(x-r,0,r*2,h)
      for(let j=-2;j<h/(u*26)+2;j++){
        const yy=(j*26+m.roll*25)*u
        for(const s of [-1,1])line(x,yy,x+s*r,yy-22*u,6*u,'#194354')
      }
      const left=wide?w*.226:w/2,d=wide?w*.4:w*.89
      text(status,left,h*.075,25,gold,d)
      text('Point down. Swing to practice.',left,h*(wide?.165:.13),18,cream,d)
      text('Hold to count. Keep a firm grip.',left,h*(wide?.235:.169),17,cream,d)
      c.save();c.translate(left,h*(wide?.33:.223));c.rotate(a.reduced?0:Math.sin(t*3)*.85)
      c.fillStyle=gold;c.fillRect(-8*u,-15*u,16*u,31*u);c.fillStyle=ink;c.fillRect(-6*u,-11*u,12*u,22*u);c.restore()
      const cy=h*(wide?.49:.31)
      if(b.aim?.down)aim=b.aim.x
      line(left-d/2,cy,left+d/2,cy,5*u,'#6eac98')
      line(left+aim*d*.48,cy-11*u,left+aim*d*.48,cy+11*u,9*u,gold)
      text('AIM',left,cy-17*u,14)
      a.zone('aim',left-d/2,cy-h*.048,d,h*.096)
      c.save();c.translate(x,y);c.rotate(angle(m.q))
      for(let j=-7;j<=7;j++){
        const phi=j*.22
        line(Math.sin(phi)*r*.99,-Math.cos(phi)*r*.99,Math.sin(phi)*r*1.1,-Math.cos(phi)*r*1.1,4*u,j===0?gold:'#77bfa1')
      }
      c.beginPath();c.arc(0,0,r*.91,0,Math.PI*2);c.fillStyle=flash?cream:held?'#fc582a':gold;c.fill()
      c.restore()
      text(held?'SWING':'HOLD',x,y,33,ink,r*1.55)
      a.zone('hold',x-r,y-r,r*2,r*2)
      for(const [j,s] of [club,mode,'Recentre','Pause'].entries()){
        const px=left+(j%2-.5)*d*.5,py=h*((wide?.67:.775)+Math.floor(j/2)*(wide?.16:.122))
        c.fillStyle=j<2?'#216556':dark;c.beginPath();c.roundRect(px-d*.233,py-h*.044,d*.466,h*.088,13*u);c.fill()
        text(s,px,py,20,j<2?gold:cream,d*.43)
        a.zone(['club','mode','center','pauseGame'][j],px-d*.235,py-h*.05,d*.47,h*.1)
      }
    }}
}
