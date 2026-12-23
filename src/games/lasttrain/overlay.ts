import type {Context} from '../../sdk'
import type {Inspector,Mark} from './rules'
import type {Target} from './index'
const navy='#141937',paper='#fff4d7',gold='#ffcf42',red='#fb483b'
type Agent=Inspector&{name:string,color:string,kick:number,badge:Mark}
export function overlay(ctx:Context){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')!
  ctx.ui.root.append(canvas);canvas.style.pointerEvents='none'
  return (t:number,crew:Agent[],targets:Target[],prints:{x:number,y:number,text:string,color:string,life:number}[],stop:string,damage:number,hard:boolean,branch:number,phase:number,max:number)=>{
    const w=innerWidth,h=innerHeight,u=Math.min(w,h)/100,phone=!!ctx.players[0].seat
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    c.clearRect(0,0,w,h)
    const X=(x:number)=>(x+1)*w/2,Y=(y:number)=>(y+1)*h/2
    const box=(x:number,y:number,width:number,height:number,color:string)=>{
      c.fillStyle=color;c.beginPath();c.roundRect(x-width/2,y-height/2,width,height,u);c.fill()
    }
    const label=(text:string,x:number,y:number,size=3,col=paper,bg=navy)=>{
      c.font=size*u+'px "Lilita One", sans-serif';c.textAlign='center';c.textBaseline='middle'
      if(bg)box(x,y,c.measureText(text).width+u*3,(size+1.8)*u,bg)
      c.fillStyle=col;c.fillText(text,x,y+.12*u)
    }
    const ring=(x:number,y:number,r:number,col:string,arc=1)=>{
      c.beginPath();c.arc(x,y,r,-Math.PI/2,Math.PI*(2*arc-.5));c.strokeStyle=col;c.lineWidth=.56*u;c.stroke()
    }
    if(t>=325)return
    if(t>=320){
      box(w/2,h/2,w,h,'#101737ea')
      label('Night service   /   Route '+(branch===1?'B':'A'),w/2,h*.22,6,gold)
      box(w/2,h*.45,w*.66,u,gold)
      ;['Central',branch===1?'Express':'Local','Tunnel',phase===3?'Vault cleared':'Vault'].forEach((s,i)=>{
        const x=w*(.17+i*.22);ring(x,h*.45,2*u,gold);label(s,x,h*.54)
      })
      crew.forEach((a,i)=>label(a.name+'   '+a.score+'   •   '+Math.round(a.hits*100/Math.max(1,a.shots))+'%   •   '+a.best+' streak   •   '+a.secrets+' secrets',w/2,h*(.69+i*.09),3.5,a.color))
      return
    }
    if(t>=160&&t<240&&t%12>4){
      c.fillStyle='#060b204b';c.fillRect(0,0,w,h);c.globalCompositeOperation='destination-out'
      for(const a of crew){
        const x=X(a.x),y=Y(a.y),r=h*(.31+a.kick)
        const g=c.createRadialGradient(x,y,r*.37,x,y,r);g.addColorStop(0,'black');g.addColorStop(1,'transparent')
        c.fillStyle=g;c.fillRect(0,0,w,h)
      }
      c.globalCompositeOperation='source-over'
    }
    if(damage)box(w/2,h/2,w,h,'rgba(244,48,20,'+damage+')')
    let warning=false,who=0
    for(const b of targets){
      if(b.rare)label('★',X(b.x),Y(b.y-b.r-.04),3,gold)
      if(b.attack-t<1.55){
        warning=true;who=b.victim;ring(X(b.x),Y(b.y),h*(b.r*.5+.08*(b.attack-t)),red)
      }
      if(b.k===3){
        label(['Grand tantrum','Luggage attack','Final chord'][phase],w*.143,h*.062,3)
        box(w*.143,h*.103,w*.208,u*1.4,navy);box(w*(.039+.104*b.hp/max),h*.103,w*.208*b.hp/max,u,gold)
      }
    }
    if((t<240||phase===3)&&!(t>=80&&t<160))label(t<0?'Practice   /   '+(hard?'Rush':'Regular')+'   '+Math.ceil(-t):'0'+(1+Math.floor(t/80))+'   /   '+stop+'    '+Math.ceil(80-t%80)+'s',w*.145,h*.055,3.1,gold)
    if(t>=69&&t<80)for(const s of [-1,1])if(!branch||s===branch)label(s<0?'← Local':'Express →',X(s*.35),Y(0),5,navy,gold)
    for(const [i,a] of crew.entries()){
      const x=Math.max(5*u,Math.min(w-5*u,X(a.x))),y=Math.max(5*u,Math.min(h-5*u,Y(a.y))),col=a.color
      const left=w*(i?.86:.14)
      if(!a.down&&!a.shield&&a.ammo&&!a.reload)label(a.name.slice(0,10)+'    '+a.score+'    ×'+a.combo,left,h*.895,3,col)
      box(left,h*.946,26*u,4*u,navy)
      for(let j=0;j<8;j++)box(left+(j-3.5)*2.95*u,h*.946,u*2.2,u*2.6,j<a.ammo?col:'#49476d')
      for(let j=0;j<5;j++)box(left+(j-2)*2*u,h*.852,1.7*u,.8*u,j<a.hp?gold:navy)
      if(a.down){
        const revive=crew.some(b=>!b.down)
        if(revive){ring(X(a.badge.x),Y(a.badge.y),u*5,col);label('✦',X(a.badge.x),Y(a.badge.y),4,navy,col)}
        label((revive?'Stamp to revive   ':'Back in   ')+Math.ceil(a.down),left,h*.895,3,navy,col);continue
      }
      if(a.shield){label('SHIELD',left,h*.895,3,navy,col);continue}
      const r=u*(3.7+Math.min(.55,Math.max(0,a.charge))*3+a.kick*10)
      ring(x,y,r+.37*u,navy);ring(x,y,r,col)
      if(a.charge>0)ring(x,y,r+.85*u,gold,Math.min(1,a.charge/.55))
      for(let j=0;j<4;j++){
        c.save();c.translate(x,y);c.rotate(j*Math.PI/2)
        box(0,r,.66*u,2.1*u,paper);c.restore()
      }
      box(x,y,u,u,col)
      if(!a.ammo||a.reload)label(a.reload?'Rolling…':phone?'Flick down':'Press R',left,h*.895)
    }
    for(const p of prints){
      c.save();c.translate(X(p.x),Y(p.y)-(1-p.life)*u*9);c.rotate(-.15)
      c.globalAlpha=Math.min(1,p.life*4);label(p.text,0,0,4,navy,p.color);c.restore()
    }
    const hint=warning&&crew[who].hp?phone?(crew.length>1?crew[who].name.slice(0,8)+'!   ':'')+'Shield!   Hold upright':'Shield!   Hold Space':t<0?phone?'Point and tap   /   Hold to charge':ctx.meta.keys:
      t<6?phone?'Flick down to reload':'Press R to reload':t>=69&&t<80?branch?'Route locked':'Stamp a route':phase===3?'Bonus   /   Stamp the stragglers':t>=80&&t<160?(branch<0?'Local':'Express')+'   /   '+Math.ceil(160-t)+'s':''
    if(hint)label(hint,w/2,h*.918,phone?3:2,paper,warning?red:navy)
    if(t<0&&phone){
      c.save();c.translate(w/2,h*.77);c.rotate(ctx.reduced?0:Math.sin(t*3)*.48)
      box(0,0,u*5.7,u*10,navy);box(0,0,u*4.8,u*8.7,gold);box(0,u*2,u*2,u*2,navy);c.restore()
    }
  }
}
