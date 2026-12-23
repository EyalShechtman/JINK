import * as T from 'three'
import {art,type Context} from '../../sdk'
import type {Kite} from './physics'
export const ink='#212449',cream='#fff2ce',gold='#ffcb42',red='#f54233'
type C=CanvasRenderingContext2D
export function brush(c:C){
  function dot(color:string,x:number,y:number,w:number,h=w){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,7);c.fill()
  }
  function path(color:string,d:string,w=0){
    const p=new Path2D(d)
    if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke(p)}
    else {c.fillStyle=color;c.fill(p)}
  }
  function text(s:string,x:number,y:number,size:number,color=cream){
    c.fillStyle=color;c.font=size+'px "Lilita One",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y)
  }
  return {path,text,dot}
}
export function hillside(ctx:Context){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,4.5,-4.5,.1,60)
  cam.position.z=15
  const key=new T.DirectionalLight(0xffdeae,2.6)
  key.position.set(-5,7,4);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-10,right:10,top:10,bottom:-10})
  key.shadow.normalBias=.015
  scene.add(key,new T.HemisphereLight(0xfffcf2,0xe296ae,1.88))
  const b=new art.Batch()
  for(const s of [-1,1]){
    b.oval(0x218277,8*s,-5,0,5,1.98,2.2)
    b.oval(0x8cb735,8*s,-4.8,0,4.6,1.9,2.15)
    for(let j=0;j<22;j++){
      const x=(3.5+j*.22)*s
      b.oval(j%2?0x186665:0x379655,x,-4+.23*Math.sin(j),1.6,.48,.45,.5)
      b.dot(j%3?0xffc638:0xff704b,x,-3.83+.23*Math.sin(j),2.1,.09)
    }
    for(let j=0;j<2;j++){
      const x=s*(7.45-j*3.3)
      b.box(0x77372c,x,-3,0,.09,3,.12)
      b.oval(art.gold,x,-1.5,0,.1,.11,.1)
      for(let n=0;n<6;n++){
        const u=n/5,y=-1.65-.45*Math.sin(Math.PI*u)
        b.rod(art.ink,.018,[x,y,0],[x+s*.66,-1.65-.45*Math.sin(Math.PI*(u+.2)),0])
        b.oval(n%2?0xff4019:art.gold,x,y-.2,0,.16,.21,.14)
        b.box(art.ink,x,y-.4,0,.17,.05,.16)
        b.box(art.cream,x,y-.2,.14,.09,.12,.02)
      }
    }
  }
  b.build(scene)
  const crowd=Array.from({length:8},(_,i)=>{
    const s=i%2?1:-1,pet=art.cast(scene,(['Fox','Rabbit','Panda','Cat'] as const)[i%4],i%3?0xe93330:0x36abba)
    pet.root.position.set(s*(5.05+Math.floor(i/2)*.68),-3.84,1.2)
    pet.root.scale.setScalar(.42);pet.root.rotation.y=-s*.45
    return pet
  })
  function sky(round:number){
    return art.texture(1920,1080,c=>{
      c.scale(1.2,1.2)
      const {dot,path}=brush(c),rand=ctx.random,g=c.createLinearGradient(0,0,0,800)
      g.addColorStop(0,['#278fc5','#62509d','#222158'][round])
      g.addColorStop(.55,['#86dfec','#fa897d','#995281'][round]);g.addColorStop(1,'#ffbb5e')
      c.fillStyle=g;c.fillRect(0,0,1600,900)
      for(let i=0;i<140;i++)dot('#fff8d589',rand()*1600,rand()*540,rand()*2)
      const y=365+round*90
      for(let j=5;j>0;j--)dot('#fff7ae25',1200,y,105+j*25)
      dot('#fff6b7',1200,y,106)
      for(let i=0;i<26;i++){
        const x=rand()*1800-100,h=rand()*590+98
        for(let j=0;j<6;j++)dot(round===2?'#ffab9440':'#fff6d282',x+rand()*200,h-j*3,rand()*132+4,rand()*16+3)
      }
      for(let layer=0;layer<3;layer++){
        for(let i=0;i<54;i++){
          const x=i*33-15,y=565+layer*92+rand()*98+54*Math.sin(i*.24)
          c.fillStyle=['#9a729181','#70547e','#433c69'][layer];c.fillRect(x,y,46,400)
          c.fillRect(x+8,y-9,23,11);c.fillRect(x+13,y-29,2,32)
          c.fillStyle='#ffb97266';c.fillRect(x,y,6,400)
          for(let j=0;j<22;j++)if(rand()<.42){
            c.fillStyle=round?'#ffd17c':'#ffe1af88';c.fillRect(x+10+j%3*10,y+12+Math.floor(j/3)*12,5,5)
          }
        }
      }
      path('#513557','M322 736L382 535L397 429L411 535L472 736H438L397 625L354 736Z')
      for(let j=0;j<3;j++){
        c.fillStyle='#f65e3c';c.fillRect(373-10*j,506+49*j,48+20*j,15)
        c.fillStyle=gold;c.fillRect(373-10*j,507+49*j,48+20*j,4)
      }
      path('#214854','M0 716 Q220 679 523 806 Q840 930 1190 763 Q1400 665 1600 720V900H0Z')
    })
  }
  const skies=[0,1,2].map(sky)
  return {draw(round:number,t:number,cheer:boolean){
    scene.background=skies[round]
    crowd.forEach((p,i)=>p.pose(t+i,cheer?'cheer':'idle',0,.35))
    ctx.screen.draw(scene,cam)
  },dispose(){skies.forEach(s=>{if(s!==scene.background)s.dispose()})}}
}
export function paintKite(c:C,k:Kite,t:number){
  const {dot,path}=brush(c),dragon=k.kind==='dragon',whale=k.kind==='whale',target=k.kind==='target'
  const color=dragon?red:whale?'#204b91':[red,'#00aa96','#ff5b29','#1464ab'][k.i%4]
  c.save()
  if(!target&&k.kind!=='paint'&&!k.cut){
    const nodes=k.tail.nodes
    c.lineJoin='round'
    path(cream,'M'+nodes.map(a=>a.x+','+a.y).join(' L'),4)
    for(let i=nodes.length-1;i>0;i--){
      const a=nodes[i],b=nodes[i-1]
      c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x)+Math.PI/2)
      if(dragon){
        const r=55-i*2
        dot(gold,0,0,r,r*.86);dot(red,0,-6,r*.9,r*.84);dot(cream,0,6,7)
      }else if(i%3===0)path(i%2?gold:color,'M-17 -9L17 9V-9L-17 9Z')
      c.restore()
    }
  }
  c.translate(k.x,k.y)
  c.rotate((k.cut?-.25:k.fall*3)+.13*Math.sin(t*2+k.i))
  const scale=k.size/100*(1+k.flash*1.3)
  c.scale(scale,scale)
  c.lineJoin='round';c.lineCap='round'
  if(target){
    ;[ink,cream,red,cream,red,gold].forEach((col,i)=>dot(col,0,0,[103,98,79,58,39,21][i]))
  }else if(k.kind==='paint'){
    path(gold,'M0 -45L-34 -102H34Z')
    dot(cream,0,0,90);dot('#f13381',0,0,79);dot('#ff87ae',-25,-37,26,15)
    path(cream,'M0 -50Q-65 32 0 45Q65 32 0 -50')
  }else if(k.kind==='box'){
    for(const h of [-92,16]){
      path(ink,'M-80 -78V81M80 -78V81',5)
      c.save();c.translate(0,h)
      path(color,'M-85 0L18 20V94L-85 70Z');path('#8e283f','M18 20L83 -4V68L18 94Z')
      path(gold,'M-85 0L18 20L83 -4M-85 70L18 94L83 68',8)
      dot(cream,-31,46,23);dot(red,-31,46,14);c.restore()
    }
  }else if(dragon){
    for(const s of [-1,1]){
      c.save();c.scale(s,1)
      path(gold,'M42 -27L63 -123L82 -80L122 -95L89 -26L146 -41L106 15L137 25L68 60Z')
      path(red,'M0 -79Q120 -86 85 46L0 84Z')
      dot(cream,46,-15,35);dot(ink,39,-7,19);dot(gold,32,-12,7)
      path(ink,'M12 -35Q72 -75 92 -51',13)
      path(gold,'M28 47Q123 91 147 27T200 22',7)
      c.restore()
    }
    dot(ink,0,52,67,44);dot('#00ad90',0,30,67,31)
    for(const s of [-1,1]){dot(ink,s*28,24,11,8);dot(cream,45*s,62,9,17)}
  }else{
    c.scale(k.i%2?-1:1,1)
    path(color,'M-62 2Q-121 -10 -143 -58L-136 0L-148 55Q-87 47 -62 2M-70 -24Q-47 -93 32 -83L65 -34')
    dot(cream,18,0,105,69);dot(color,18,-7,104,61)
    path('#12134833','M-87 0L123 0Q99 60 21 60Q-41 60 -87 0')
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      const x=-55+i*28,y=-26+j*23
      path(whale?'#63bcdc':gold,'M'+x+' '+y+'q18 11 0 21',6)
    }
    path(gold,'M21 4Q-34 5 -48 77Q18 73 21 4')
    dot(cream,70,-14,31);dot(ink,76,-12,20);dot(cream,81,-20,7)
    path(ink,'M83 25Q96 37 110 25',5)
    if(whale)for(const s of [-1,1])path('#fff8ca','M37 -63q'+(s*13)+' -37 '+(s*40)+' -31',8)
  }
  c.restore()
}

export function bow(c:C,x:number,color:string,power:number,aim:number,width:number){
  const {path,dot}=brush(c)
  c.save();c.translate(x,805);c.scale(width,1);c.rotate(aim*.095)
  c.lineJoin='round'
  const y=29+51*power
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    const end=152-power*14,h=8+power*23
    const limb='M0 -12 Q66 -62 119 '+(h-17)+' Q140 '+(h+9)+' '+end+' '+h
    path(ink,limb,25);path(color,limb,17);path('#fff4d780',limb,4)
    path(ink,'M0 '+y+' L'+end+' '+h,6);path(cream,'M0 '+y+' L'+end+' '+h,3)
    dot(ink,end,h,10);dot(gold,end,h,7);c.restore()
  }
  path(ink,'M-35 -13H35',33)
  for(let i=-3;i<=3;i++)path(gold,'M'+(i*9-3)+' -2l7 -23',5)
  path(ink,'M0 '+y+'V-83',10);path(cream,'M0 '+y+'V-83',5)
  path(ink,'M0 -105L-15 -70L0 -75L15 -70Z');path(gold,'M0 -97L-10 -75L0 -79L10 -75Z')
  c.restore()
}

export function tear(c:C,x:number,y:number,age:number){
  const {path}=brush(c)
  c.save();c.translate(x,y);c.scale(1+Math.min(age*2,1),1+Math.min(age*2,1))
  const rip='M-3 5L-21 14L-11 2L-37 -17L-5 -6L-7 -26L4 -7L24 -20L11 0L34 13L8 7L15 24Z'
  path(cream,rip,4);path(ink,rip);path(gold,'M-7 -26L4 -7L-4 -12Z');c.restore()
}
