import type {Context} from '../../sdk'
import {type Pen,tools,ink,paper,red,mint,shade,gold,brass,green,wheel,wires,turnPhone} from './ink'
import {type Safe,verb,marks,jobs,names,roles,path,clamp} from './rules'
import {tick,wrap} from './dial'

function face(c:Pen,x:number,y:number,k:number,pet:string,t:number,alert=false){
 const {at,box,line,eye,poly}=tools(c)
 const pig=pet==='Pig',rabbit=pet==='Rabbit',fox=pet==='Fox'||pet==='Cat',mouse=pet==='Mouse'
 const fur=pig?'#ff9778':rabbit||pet==='Panda'?paper:fox?'#ff702b':mouse?'#a7b9c0':'#955939'
 at(x,y,k,Math.sin(t*2)*.04,()=>{
  box(-103,54,206,157,pig?'#883853':shade,61,9)
  for(const s of [-1,1]){
   if(fox||pig){
    poly(fur,s*116,-6,s*111,-126,s*18,-79)
    poly(pig?red:ink,s*100,-41,s*95,-101,s*53,-69)
   }else{
    eye(s*78,-86,rabbit?26:mouse?61:40,fur,rabbit?105:mouse?61:40,8)
    eye(s*78,-93,rabbit?12:mouse?39:21,'#f28275',rabbit?73:mouse?39:21)
   }
  }
  eye(0,1,126,fur,101,9)
  eye(0,51,87,pig?'#ffb88f':paper,43)
  if(!pig){
   poly(ink,-122,-39,0,-28,121,-40,108,20,17,34,0,16,-17,34,-108,20)
   poly(red,-103,77,-164,93,-94,110,-59,88)
   box(-88,78,179,33,red,16,6)
  }
  for(const s of [-1,1]){
   const open=t%4.6<.14?3:21
   eye(s*55,-6,21,pig&&!alert?ink:paper,alert&&pig?28:open)
   if(open>3){eye(s*55+(pig?-5:6),-5,10,ink,15);eye(s*55+6,-12,4,paper)}
   if(pig||alert)line(ink,10,s*32,-35,s*79,-53)
  }
  if(pig){
   eye(0,26,49,'#ef6354',33,6)
   for(const s of [-1,1])eye(s*18,26,8,ink,14)
   c.strokeStyle=gold;c.lineWidth=7;c.beginPath();c.arc(55,-4,36,0,6.29);c.stroke()
   line(gold,4,89,5,102,86)
   for(const s of [-1,1])poly(gold,0,112,s*41,94,s*39,139)
   at(0,alert?-31:0,1,alert?-.23:0,()=>{
    box(-54,-166,108,96,ink,12);box(-53,-122,106,19,gold);box(-82,-94,164,18,ink,9)
   })
   if(alert){
    eye(0,72,16,ink,14);eye(0,78,8,red,5)
    line(paper,9,106,-117,136,-148);line(paper,9,120,-96,149,-104)
   }
  }else{
   eye(0,25,23,ink,14);line(ink,6,-18,54,0,61,18,51)
   box(-39,122,78,13,mint,5)
  }
 })
}
function prize(c:Pen,job:number,x:number,y:number,k:number,turn:number){
 const {at,line,eye,box,poly}=tools(c)
 at(x,y,k,turn,()=>{
  if(job===0){
   eye(0,-75,20,gold,20,6);eye(0,68,22,brass,22,6)
   box(-55,-65,110,115,gold,53,7)
   poly(gold,-53,3,-77,60,77,60,53,3)
   box(-80,48,160,17,brass,7,6)
  }else if(job===1){
   for(const s of [-1,1])eye(s*53,-37,34,gold,34,8)
   box(-51,-72,102,97,gold,30,7);box(-10,23,20,31,brass,5);box(-57,51,114,32,ink,9)
   poly(red,-28,-45,0,-33,28,-45,0,-3)
  }else if(job===3){
   poly(gold,-90,-7,0,-18,71,-65,71,65,0,18,-90,7)
   eye(72,0,24,brass,64,6);box(-36,-27,15,79,gold,7,5)
  }else{
   if(job===2)for(let i=0;i<12;i++)at(0,0,1,i*Math.PI/6,()=>poly(gold,-15,-60,0,-99,15,-60))
   eye(0,0,70,gold,70,7)
   if(job===4){eye(0,0,57,paper);line(ink,8,0,-43,0,0,32,13)}
   else for(const s of [-1,1])eye(s*24,0,10,ink,14)
  }
  eye(-28,-34,9,paper,14)
 })
}

const brief=['Turn slowly. Set on the bright click.','Tilt to keep the vase level.','Find the pin. Hold steady, then set.','Drag through the pins in order.','Tilt slowly into each gap.','Freeze when the guard looks.','Back to the city!','']
export function hint(s:Safe,n:number,keys:boolean){
 const v=verb(s)
 if(!s.active)return keys?'Arrows turn · Space sets · J changes job':'Grip tight · Clear space · Turn right'
 if(!s.lamp)return 'Light · Tilt into the green'
 if(!s.pump)return 'Pump · Keep pressure in the green'
 if(n>1&&(v===2||v===4)&&s.signal)return 'Spotter calls the gap. Hands tilts.'
 if(n>1&&v===0)return 'Hands calls the click. Spotter sets.'
 if(!s.signal&&n>1&&v<6)return 'Spotter · Hold cover'
 if(keys)return ['Left / right · Space to set','Arrow keys · Keep level','Left / right · Space sets','Drag from 1 to 6','Arrows · Move slowly','Hands off the keys'][v]||brief[v]
 return brief[v]
}
function wideRoom(c:Pen,s:Safe,t:number,animal:string){
 const {at,box,eye,line,poly,rays}=tools(c),v=verb(s),side=[-1,1]
 c.save();c.beginPath();c.rect(14,111,1572,637);c.clip()
 box(14,111,1572,637,shade)
 if(v===4){
  // One-point perspective. Each cleared tripwire brings the next arch forward.
  const depth=s.hold/3.25,move=(s.count+depth)*.94
  poly('#377079',0,751,676,371,924,371,1600,751)
  poly('#325269',0,109,1600,109,900,356,700,356)
  for(let j=-5;j<=5;j++)line(ink,4,800+j*225,756,800,320)
  for(let j=0;j<9;j++){
   const z=(j+move%1)/9,k=.1+.98*z*z
   const w=800*k,base=338+405*k,top=338-242*k
   line('#193346',5,800-w,base,800+w,base)
   for(const d of side){
    const x=800+d*w
    box(x-29*k,top,58*k,base-top,green,7,4)
    box(x-17*k,top+62*k,34*k,181*k,mint,7,3)
    box(x-28*k,base-90*k,56*k,91*k,ink,4)
   }
   line(ink,16*k,800-w,top,800+w,top)
   line(paper,9*k,800-w*.36,top,800+w*.36,top)
  }
  box(685,247,230,173,ink,18,6);box(701,259,198,152,green,14)
  wheel(c,800,331,60,move*.7,false,false)
  function tripwire(y:number,span:number,x:number,gap:number,k:number){
   for(const d of side){
    const a=800+d*span,b=x+d*gap
    for(const [color,width] of [['#ff243640',42],['#f42b39',18],['#fff4db',6]] as const)
     line(color,width*k,a,y,b,y)
    for(const u of [a,b]){
     box(u-15*k,y-28*k,30*k,56*k,ink,7)
     eye(u,y,12*k,red);eye(u,y,6*k,paper)
    }
    line('#ff4d5d5a',8*k,a,y+43*k,b,y+43*k)
   }
  }
  for(let j=3;j>0;j--){
   const k=(4-j+depth)/5
   tripwire(325+220*k,760*k,800+(j%2?1:-1)*203*k,123*k,k)
  }
  const x=800+s.x*523,gap=800+s.tx*523
  eye(x,675,126,'#17143888',28)
  eye(gap,674,103,s.ready?mint:gold,20,5)
  eye(gap,673,87,shade,13)
  if(s.ready)line(mint,10,gap-81,695,gap-81+162*depth,695)
  at(x,469,.74+.08*depth,s.x*.16,()=>{
   for(const d of side){
    const walk=Math.sin(t*9)*d
    box(d*61-31,165,62,77+walk*19,ink,20)
    eye(d*67,239+walk*19,40,ink,23)
    eye(d*112,125-walk*30,27,gold,30,6)
   }
   face(c,0,0,1,animal,t)
  })
  tripwire(606,749,gap,121,1)
 }else if(v===5){
  // The gallery guard is a walrus in a blue uniform.
  box(0,111,1600,476,'#704361')
  for(let j=0;j<39;j++)box(j*42,111,19,474,'#844d67')
  box(0,535,1600,111,'#653542',0,8);box(0,529,1600,19,gold,0,4)
  box(0,643,1600,119,brass)
  for(let j=0;j<16;j++)line('#673242',4,j*106,643,j*106-87,750)
  for(let j=0;j<5;j++){
   const x=148+j*325
   box(x-116,155,232,305,brass,16,8);box(x-105,165,210,283,gold,9,4)
   box(x-91,179,182,255,green,4,4)
   if(j%2)prize(c,(s.job+j)%5,x,304,.79,-.18)
   else face(c,x,322,.51,'Pig',1)
   eye(x,138,33,ink,12);eye(x,144,21,paper,6)
  }
  const age=s.age%8,on=age>2,x=912+324*Math.cos((age-2)*Math.PI/6)
  eye(x,672,156,'#301a3a86',21)
  if(on){
   const end=260+Math.sin(t*2)*156
   poly('#ffdf7a72',x-135,436,end-221,738,end+209,738,x-135,471)
   eye(end,725,205,'#fff29677',26)
  }
  at(x,396,1,0,()=>{
   for(const d of side){
    box(d*61-26,198,52,51,ink,18);eye(d*61,247+Math.sin(t*7)*16*d,50,ink,23)
    eye(d*91,-33,34,'#a36b58',32,6)
   }
   box(-105,42,210,186,'#376999',51,8)
   box(-104,173,207,34,ink,8);box(-22,170,44,38,gold,6,4)
   for(const d of side)eye(d*39,142,9,gold)
   eye(0,-5,121,'#c78962',104,9)
   for(const d of side){
    eye(d*46,-27,22,paper,24,4);eye(d*46-8,-23,10,ink,15)
    line(ink,10,d*21,-48,d*68,-60)
    eye(d*43,66,12,paper,38,4)
    at(d*42,37,1,.32*d,()=>eye(0,0,51,'#583440',25,5))
   }
   eye(0,7,30,ink,19);eye(-7,1,10,paper,4)
   box(-125,-160,250,85,'#3772a0',31,8);box(-122,-114,242,18,gold,4)
   eye(-9,-88,133,ink,17);poly(gold,-22,-144,22,-144,17,-109,0,-99,-17,-109)
   box(-179,34,112,44,ink,15);box(-198,20,49,75,gold,8,6)
   eye(-196,57,13,on?paper:shade,30,4);eye(-111,63,31,'#c78962',28,6)
  })
  face(c,221,588,.74,animal,t)
  box(29,615,390,174,brass,11,8)
  for(let j=0;j<5;j++)box(47+j*76,623,56,144,'#df9348',7,4)
  line(ink,18,35,630,421,630);line(gold,10,42,634,411,634)
 }else{
  box(0,111,1600,640,'#f29b6b');rays(833,488,1250,43,'#ffcd53')
  eye(1090,343,146,paper)
  for(let j=0;j<22;j++){
   const x=1720-(j*91+t*127)%1820,y=364-j%4*39
   box(x,y,108,313,shade,9)
   for(let l=0;l<5;l++)box(x+22,y+24+l*38,40,13,l%2?gold:green,3)
  }
  box(0,536,1600,218,ink)
  for(let j=0;j<9;j++)box(1720-(j*236+t*885)%1940,677,138,17,paper,4)
  for(let j=0;j<9;j++)eye(321-j*42,570+Math.sin(t*8+j)*11,47-j*3,paper)
  at(786,516+Math.sin(t*13)*6,1,.012*Math.sin(t*8),()=>{
   for(const d of side){
    eye(261*d,88,83,ink,83,6);eye(261*d,88,61,paper);eye(261*d,88,44,brass)
    at(261*d,88,1,t*9,()=>line(gold,16,-33,0,33,0))
   }
   face(c,-103,-139,1.03,animal,t)
   prize(c,s.job,146,-136,1.23,.14*Math.sin(t*5))
   box(-423,-46,866,167,red,76,9);box(-398,14,806,25,gold,8,4)
   eye(368,19,40,paper,40,7);eye(377,20,26,gold)
   box(-464,-8,78,68,brass,20,6);box(339,82,127,29,paper,13,6)
   for(let j=0;j<3;j++)line(ink,11,-311+j*31,7,-289+j*31,55)
  })
  face(c,1408,344,.81,'Pig',t,true)
  box(1232,436,367,100,shade,7,8);line(gold,10,1244,452,1599,452)
 }
 if(s.warning>0&&v!==6){
  eye(1427,265,139,gold,139,10)
  face(c,1427,271,.72,'Pig',t,true)
 }
 c.restore()
}

export function comic(ctx:Context){
 const canvas=document.createElement('canvas')
 ctx.ui.root.append(canvas)
 const c=canvas.getContext('2d')!,{at,box,eye,line,text,poly,rays}=tools(c)
 const players=ctx.players,n=players.length
 function draw(s:Safe,wait:string){
  const gl=ctx.screen.gl.domElement
  if(canvas.width!==gl.width||canvas.height!==gl.height){canvas.width=gl.width;canvas.height=gl.height}
  c.setTransform(canvas.width/1600,0,0,canvas.height/900,0,0)
  c.lineJoin='round';c.lineCap='round'
  const v=verb(s),t=ctx.reduced?1:ctx.now(),job=jobs[s.job],leader=players[s.stage%n],keys=!leader.seat
  const hue=[green,'#325774','#874049','#42664f','#724062'][s.job]
  box(0,0,1600,900,ink)
  if(v===7){
   rays(800,450,1300,29,shade)
   at(800,450,ctx.reduced?1:clamp(.5+s.age*1.8,.5,1),ctx.reduced?0:-.024+.35*Math.max(0,1-s.age*3),()=>{
    box(-655,-401,1330,828,ink,5);box(-670,-414,1330,828,paper,5)
    text('THE JINK CITY POST',0,-327,93,ink,1255,true)
    line(ink,10,-620,-267,620,-267)
    text('MORNING EDITION      /      '+job.place.toUpperCase()+'      /      TWO PENNIES',0,-234,30,ink)
    line(ink,3,-620,-205,620,-205)
    text(s.failed?'Porcine patrol prevails!':job.headline,0,-137,86,ink,1230,true)
    box(-607,-69,854,367,hue,0,8)
    c.save();c.beginPath();c.rect(-603,-65,846,359);c.clip()
    rays(-155,135,900,26,'#ffffff19')
    players.forEach((p,i)=>face(c,-180+(i-(n-1)/2)*202,145,Math.min(1.05,3.06/n),p.animal,t+i))
    if(!s.failed)prize(c,s.job,126,34,.84,-.21)
    c.restore()
    text('THE CREW',444,-29,43,ink,330,true)
    players.forEach((p,i)=>text(p.seat?p.name:p.animal,439,31+i*47,36,ink,328))
    line(ink,4,286,227,602,227);text(s.mistakes===1?'1 alarm':s.mistakes+' alarms',444,267,37,ink)
    text(s.failed?'Sir Hamish Hock keeps the loot.':job.loot+' returned to '+job.place+' after midnight.',0,356,41,ink,1222,true)
   })
   return
  }
  if(v>=4)wideRoom(c,s,t,leader.animal)
  else{
   // The centre panel is the vault, with a changing inset at either side.
   c.save();c.beginPath();c.rect(375,111,842,637);c.clip()
   box(375,111,842,637,hue)
   rays(797,430,860,39,'#ffffff0d')
   for(let j=0;j<8;j++){
    box(375,122+j*86,860,9,'#14152933')
    for(const x of [401,1190])eye(x,160+j*86,9,brass,9,4)
   }
   if(s.warning&&!ctx.reduced)c.translate(Math.sin(t*85)*s.warning*5,0)
   if(v===0){
    box(477,160,639,537,ink,64,12);box(467,141,639,537,green,64,9);box(484,159,605,499,shade,57,6)
    for(const x of [489,1079])for(const y of [242,576]){
     box(x-31,y-61,62,122,brass,15,7);box(x-28,y-47,54,84,gold,12,5);box(x-14,y-41,10,72,paper,4)
    }
    wheel(c,789,405,229,s.angle*tick,n===1,n===1&&s.near)
    for(let j=0;j<marks(s);j++)eye(792+(j-(marks(s)-1)/2)*55,695,17,j<s.count?mint:ink,17,5)
    if(!s.active)turnPhone(c,1025,542,t,1.45)
    else if(s.near&&n===1){box(667,610,247,62,ink,19);text('Set now!',790,641,43,mint)}
   }else if(v===1){
    eye(793,397,267,ink);eye(793,397,252,shade);eye(793,397,133,green)
    for(let j=0;j<4;j++)at(793,397,1,j*Math.PI/2,()=>line(paper,6,0,-127,0,-240))
    at(793+s.x*234,397+s.y*234,.97,s.x*.5,()=>{
     eye(4,90,79,ink,19);box(-33,-104,66,112,paper,19,6)
     eye(0,12,73,paper,83,7);box(-48,-110,96,20,gold,10,5);box(-72,-11,144,46,'#3261ac',16)
     for(let j=-1;j<=1;j++)eye(j*42,10,10,paper)
    })
   }else if(v===2){
     for(let j=0;j<marks(s);j++){
      const x=790+(j-(marks(s)-1)/2)*64
      box(x-25,168,50,196,ink,12,6);box(x-22,j<s.count?159:219,44,153,j<s.count?mint:gold,15,5)
      box(x-20,j<s.count?273:332,40,13,brass,5)
     }
     at(790,627,1,s.x*.84,()=>{box(-14,-275,28,273,paper,12,5);box(-37,-78,74,161,red,17,7)})
    box(451,383,677,49,ink,16)
    if(n===1)box(790+s.tx*310-48,383,96,49,mint,9)
    box(778+s.x*310,368,24,79,gold,6,5)
    box(666,642,249,54,ink,14)
    text(s.hold>.44?'Set pin!':'Find the slot',790,670,35,s.ready?mint:paper)
   }else if(v===3){
    wires(c,795,431,284,path(s.job,s.count),s.hold)
    eye(795+s.x*284,431+s.y*284,13,red)
   }
   if(s.pop>0&&!ctx.reduced){
    for(let j=0;j<24;j++){
     const a=j*2.4,r=240+(1-s.pop/.58)*140
     at(790+Math.cos(a)*r,430+Math.sin(a)*r,1,a,()=>box(0,0,8+s.pop*47,7,j%2?paper:gold,4))
    }
   }
   c.restore()
   for(let i=0;i<2;i++){
    const x=i?1234:14
    c.save();c.beginPath();c.rect(x,111,352,637);c.clip()
    box(x,111,352,638,i?'#db5338':'#f1a330')
    rays(x+175,331,550,23,'#fff1b538')
    for(let j=0;j<18;j++)for(let k=0;k<34;k++)eye(x+j*21,112+k*20,2,'#31163129')
    face(c,x+176,308,1.09,i?'Pig':leader.animal,t+i,s.warning>0)
    poly(ink,x-8,460,x+377,422,x+370,760,x-18,760)
    text(i?'Sir Hamish Hock':leader.seat?leader.name:leader.animal,x+176,492,40,i?gold:mint,315)
    if(i){
     prize(c,s.job,x+176,604,.79,Math.sin(t*1.7)*.11)
     text(job.loot,x+176,704,36,paper,315)
    }else if(n===1){
     text(v===0?s.dir>0?'Turn right':'Turn left':names[v],x+176,563,38,paper,309)
     text(v===6?'GO!':v===0?String(wrap(s.detent)).padStart(2,'0'):Math.floor(s.progress*100)+'%',x+176,658,97,gold)
    }else{
     for(let j=0;j<n;j++){
      const p=players[(s.stage+j)%n]
      text(roles[j]+'   /   '+p.name,x+176,546+j*49,30,p.color,314)
     }
    }
    c.restore()
   }
  }
  box(18,14,480,78,gold,10);text('JOB 0'+(s.job+1)+'   /   '+job.place,257,55,36,ink,441)
  text((v===6?'':('0'+(s.stage+1))+'   ')+names[v],793,55,48,paper,523)
  box(1080,32,331,43,shade,14);box(1080,32,331*clamp(s.alarm/100,0,1),43,red,14);text('ALARM   '+Math.floor(s.alarm)+'%',1245,55,30)
  box(376,731,842*clamp((s.progress+(v===1?0:v===5?s.hold/5.55/marks(s):v===4?s.hold/3.25/marks(s):0)),0,1),16,mint,5)
  box(16,762,1568,124,s.warning?red:paper,11)
  const tip=wait||(v===5?s.age%8>2?'Freeze!':'Here comes the guard':v===4&&s.ready?'Hold it there…':hint(s,n,keys))
  const touch=!keys&&!leader.last?.modes.length
  text(s.warning?'Careful!':touch?(!s.active?'Drag the dial to the right':tip.replace('Turn slowly','Drag slowly').replace('Tilt','Drag')):tip,800,811,48,ink,1520)
  text(v===6?'Next stop, '+job.place:v>=4?(n>1?leader.name+' leads   ·   ':'')+(s.count+1)+' of '+marks(s):!s.active?'Take it back from Sir Hamish Hock':v===0?'Listen for the higher double tick':names[v]+'   /   '+Math.floor(s.progress*100)+'% complete',800,859,28,ink)
 }
 return {draw,dispose(){canvas.remove()}}
}
