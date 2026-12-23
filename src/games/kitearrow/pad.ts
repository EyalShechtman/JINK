import type {Face,FaceAPI} from '../../sdk/face'
export function face(a:FaceAPI):Face{
  const section=a.canvas.parentElement!.querySelector('section')!
  section.style.display='none'
  let t=0,wind=0,shots=0,solo=false,range=false,started=false,last=0,center=false
  const loop=a.loop('triangle')
  return {event(s){wind=Number(s.wind);shots=Number(s.shots);solo=!!s.solo;range=!!s.range;started=!!s.started},
    dispose(){section.style.display=''},
    frame(dt){
      t+=dt
      const {ctx:c,width:w,height:h,buttons}=a,u=Math.min(w,h),x=w/2
      const draw=buttons.draw,p=draw?.down?(draw.y+1)/2:0
      if(Math.floor(p*9)>Math.floor(last*9)){a.haptic(6);a.noise(.042,.055)}
      if(last>.07&&!draw?.down){a.haptic([24,17,10]);a.tone(680,.22,.28,91);a.noise(.09,.14)}
      loop(105+p*230,.042*p);last=p
      if(buttons.center?.down&&!center){a.recentre();a.tone(700)}
      center=!!buttons.center?.down
      const cream='#ffedc2',gold='#ffbf34',ink='#14233c'
      c.fillStyle=ink;c.fillRect(0,0,w,h)
      for(let i=0;i<19;i++){
        c.strokeStyle='#224463';c.lineWidth=1;c.beginPath();c.arc(x,h*.36,u*.14+i*17,0,7);c.stroke()
      }
      function label(s:string,x:number,y:number,size:number,color=cream){
        c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.font=size*u+'px "Lilita One",sans-serif';c.fillText(s,x,y)
      }
      const top=Math.max(h*.09,a.safe.top+18)
      label((wind<0?'← ':'→ ')+Math.abs(wind).toFixed(1)+' m/s',w>h?w*.22:x,top,.074,gold)
      label(range?'RANGE':'FESTIVAL',w>h?w*.78:x,w>h?top:top+u*.083,.044,a.color)
      const y=h*.35,tip=w*.425,depth=p*h*.44
      c.save();c.translate(x,y);c.rotate(a.motion.roll*.07)
      function stroke(d:string,col:string,width:number){
        c.lineCap='round';c.lineWidth=u*width;c.strokeStyle=col;c.stroke(new Path2D(d))
      }
      const limb='M0 0 Q'+tip*.46+' '+(-u*.15)+' '+tip*.75+' '+(depth*.12)+' L'+tip+' '+(u*.075+depth*.21)
      for(const s of [-1,1]){
        c.save();c.scale(s,1)
        stroke(limb,'#672433',.078);stroke(limb,'#e66232',.058);stroke(limb,gold,.018)
        stroke('M'+(draw?.down?s*draw.x*x:0)+' '+(u*.075+depth)+'L'+tip+' '+(u*.075+depth*.21),cream,.007)
        c.restore()
      }
      stroke('M-34 0H34',ink,.09)
      for(let i=-3;i<=3;i++)stroke('M'+(i*9-4)+' 12l8 -24',gold,.015)
      stroke('M'+(draw?.down?draw.x*x:0)+' '+(u*.075+depth)+'L0 '+(-u*.215+depth*.54),cream,.012)
      c.translate(0,-u*.215+depth*.54);c.fillStyle=a.color;c.fill(new Path2D('M0 -17L15 16L0 10L-15 16Z'));c.restore()
      const ghost=!p&&!started?(t%1.7)/1.7:0
      c.beginPath();c.arc(draw?.down?x+draw.x*x:x,y+u*.075+depth+ghost*h*.3,u*.065,0,7)
      c.strokeStyle=gold;c.lineWidth=4;c.stroke()
      label(p?Math.round(100*p)+'%':started?'Draw':'Pull down',p?w*.24:x,h*.64,.078)
      for(let i=-3;i<=3;i++){
        c.fillStyle=i<4-shots%7?gold:'#455872';c.fillRect(x+i*15-2,h*.813,4,u*.055)
        c.fillRect(x+i*15-4,h*.813,8,u*.022)
      }
      label('Recentre',w*.19,h*.922,.052);label('Pause',w*.83,h*.922,.052)
      if(solo&&!started&&!range){label('Range',x,h*.922,.055,gold);a.zone('precision',w*.35,h*.87,w*.3,h*.13);if(buttons.precision?.down){a.send('range',true);range=true}}
      a.zone('draw',0,y+u*.075,w,h*.44)
      a.zone('center',0,h*.87,w*.34,h*.13);a.zone('pauseGame',w*.67,h*.87,w*.33,h*.13)
    }}
}
