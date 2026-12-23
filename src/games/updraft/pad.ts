import type {Face,FaceAPI} from '../../sdk/face'
export function face(a:FaceAPI):Face{
  const style=document.createElement('style')
  style.textContent='main.bare section{display:none}'
  document.head.append(style)
  let missed=false,height=42,v=0,t=0,cool=0,waiting=true,reset=false,mode='Post Run',solo=true
  const wind=a.loop('sine')
  return {
    event(s){missed=!!s.missed;height=+s.alt;v=+s.speed;cool=+s.cool;waiting=!!s.waiting;mode=String(s.mode);solo=!!s.solo},
    frame(dt){
      t+=dt
      const {ctx:c,width:w,height:h,buttons:b,motion:m}=a
      const ink='#16395b',paper='#fff4d9',red='#fa542e',span=Math.min(w,h)
      const wide=w>h
      c.textAlign='center';c.textBaseline='middle'
      c.fillStyle='#ffcb89';c.fillRect(0,0,w,h)
      for(let x=0;x<w;x+=span*.055){
        c.fillStyle='#fff8ed38';c.fillRect(x,0,1,h);c.fillRect(0,x, w,1)
      }
      function text(label:string,x:number,y:number,size:number,col=ink){
        c.fillStyle=col;c.font='900 '+size+'px system-ui';c.fillText(label,x,y)
      }
      function key(id:string,label:string,x:number,y:number,width:number,height:number,color:string){
        a.zone(id,x*w,y*h,width*w,height*h)
        c.fillStyle=b[id]?.down?paper:color
        c.beginPath();c.roundRect(x*w+4,y*h+4,width*w-8,height*h-8,span*.04);c.fill()
        text(label,(x+width/2)*w,(y+height/2)*h,Math.min(span*.051,width*w/(label.length*.86)),color===ink&&!b[id]?.down?paper:ink)
      }
      c.save()
      c.translate(w*.5,h*(wide?.5:.435))
      c.rotate(a.reduced?0:m.roll*.12+(waiting?.13*Math.sin(t*2.7):0))
      c.scale(span*(wide?.45:.405),h*(wide?.4:.256)*(1-m.pitch*.15))
      function panel(col:string,...points:number[][]){
        c.fillStyle=col;c.beginPath()
        for(const [x,y] of points)c.lineTo(x,y)
        c.closePath();c.fill()
      }
      panel('#d47e4a',[.05,-.94],[-.97,.94],[0,.67],[1,.94])
      for(const d of [-1,1]){
        c.save();c.scale(d,1)
        panel(d<0?paper:'#ffeec8',[0,-1],[1,.84],[.12,.63])
        panel(a.color,[.67,.23],[.79,.45],[.102,.416],[.086,.215])
        panel('#fdad55',[0,-1],[.14,.64],[0,1])
        panel(d<0?ink:'#346182',[0,-1],[.052,.77],[0,1])
        panel('#e39554',[0,-1],[.84,.88],[.86,.87])
        c.restore()
      }
      c.restore()
      const ax=wide?.065:.085,ay=wide?.24:.196
      for(let j=-5;j<=5;j++){
        const y=ay+(j+(height%5)/5)*.023
        if(!wide&&j<0)continue
        c.fillStyle=ink;c.fillRect(ax*w,y*h,j%5?10:19,2)
      }
      text(Math.round(height)+' m',w*(wide?.165:.27),ay*h,span*.066)
      key('center','RECENTRE',.035,.044,wide?.22:.39,wide?.142:.078,ink)
      key('pauseGame','PAUSE',wide?.745:.66,.044,wide?.22:.305,wide?.142:.078,ink)
      const y=wide?.61:.75,bw=wide?.245:.45,bh=wide?.33:.185
      key('mode',waiting&&solo?mode:'TUCK',.03,y,bw,bh,'#6fdbcf')
      key('flap',waiting?'LAUNCH':cool>.05?cool.toFixed(1)+' s':'FLAP',.97-bw,y,bw,bh,red)
      if(!missed) a.zone('retry',-200,-200,1,1)
      if(missed){
        const y=wide?.76:.605
        key('retry','Retry ring',.365,y,.27,.12,ink)
      }
      if(b.center?.down&&!reset){a.recentre();a.haptic(16)}
      reset=!!b.center?.down
      if(!a.reduced&&Math.floor(t*9)!==Math.floor((t-dt)*9))a.noise(.18,.003*v/10)
      wind(180+v*4,v*.00022)
    },
    dispose(){style.remove()}
  }
}
