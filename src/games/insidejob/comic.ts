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
   eye(s*55,-6,21,pig?ink:paper,open)
   if(open>3){eye(s*55+(pig?-5:6),-5,10,ink,15);eye(s*55+6,-12,4,paper)}
   if(pig||alert)line(ink,10,s*32,-35,s*79,-53)
  }
  if(pig){
   eye(0,26,49,'#ef6354',33,6)
   for(const s of [-1,1])eye(s*18,26,8,ink,14)
   c.strokeStyle=gold;c.lineWidth=7;c.beginPath();c.arc(55,-4,36,0,6.29);c.stroke()
   line(gold,4,89,5,102,86)
   for(const s of [-1,1])poly(gold,0,112,s*41,94,s*39,139)
   box(-54,-166,108,96,ink,12);box(-53,-122,106,19,gold);box(-82,-94,164,18,ink,9)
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
    line(ink,4,286,227,602,227);text(s.mistakes+' alarms',444,267,37,ink)
    text(s.failed?'Sir Hamish Hock keeps the loot.':job.loot+' returned to '+job.place+' after midnight.',0,356,41,ink,1222,true)
   })
   return
  }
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
  }else if(v===2||v===4){
   if(v===2){
    for(let j=0;j<marks(s);j++){
     const x=790+(j-(marks(s)-1)/2)*64
     box(x-25,168,50,196,ink,12,6);box(x-22,j<s.count?159:219,44,153,j<s.count?mint:gold,15,5)
     box(x-20,j<s.count?273:332,40,13,brass,5)
    }
    at(790,627,1,s.x*.84,()=>{box(-14,-275,28,273,paper,12,5);box(-37,-78,74,161,red,17,7)})
   }else{
    for(let j=0;j<5;j++){
     const k=1-j*.16
     box(790-380*k,430-285*k,760*k,570*k,shade,30,9)
     box(790-374*k,430-277*k,748*k,554*k,hue,29,4)
    }
    face(c,790+s.x*310,479,.51,leader.animal,t)
    for(const sign of [-1,1]){
     const x=790+s.tx*310+sign*62
     line(red,21,790+sign*402,514,x,514);line(paper,5,790+sign*402,514,x,514)
    }
   }
   box(451,383,677,49,ink,16)
   if(n===1)box(790+s.tx*310-48,383,96,49,mint,9)
   box(778+s.x*310,368,24,79,gold,6,5)
   box(666,642,249,54,ink,14)
   text(v===2?s.hold>.44?'Set pin!':'Find the slot':Math.ceil(Math.max(0,3.25-s.hold))+' s',790,670,35,s.ready?mint:paper)
  }else if(v===3){
   wires(c,795,431,284,path(s.job,s.count),s.hold)
   eye(795+s.x*284,431+s.y*284,13,red)
  }else if(v===5){
   const x=527+s.age%8*66
   if(s.age%8>2)poly('#ffe274a8',x,357,795,749,434,749)
   face(c,x,354,.94,'Bear',t,true);box(x-122,229,246,57,shade,24,7);eye(x,260,22,gold)
   box(426,582,735,170,brass,12,8)
   for(let i=0;i<8;i++)line(ink,5,449+i*94,588,449+i*94,746)
   box(503,633,584,70,ink,16);text(s.age%8>2?'Freeze!':'Guard turning…',795,670,48,gold)
  }else{
   rays(795,414,840,26,gold)
   for(let i=0;i<16;i++)box(1290-(i*88+t*250)%960,554-i%3*53,86,340,shade,4)
   for(let i=0;i<2;i++){eye(645+i*300,644,58,ink);eye(645+i*300,644,34,paper)}
   face(c,669,432,1,leader.animal,t);prize(c,s.job,932,355,1.32,Math.sin(t*4)*.21)
   box(502,504,598,119,red,58,8);box(539,535,521,22,gold,11);eye(1041,557,30,paper)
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
  box(18,14,480,78,gold,10);text('JOB 0'+(s.job+1)+'   /   '+job.place,257,55,36,ink,441)
  text((v===6?'':('0'+(s.stage+1))+'   ')+names[v],793,55,48,paper,523)
  box(1080,32,331,43,shade,14);box(1080,32,331*clamp(s.alarm/100,0,1),43,red,14);text('ALARM   '+Math.floor(s.alarm)+'%',1245,55,30)
  box(376,731,842*clamp((s.progress+(v===1?0:v===5?s.hold/5.55/marks(s):v===4?s.hold/3.25/marks(s):0)),0,1),16,mint,5)
  box(16,762,1568,124,s.warning?red:paper,11)
  const tip=wait||hint(s,n,keys)
  const touch=!keys&&!leader.last?.modes.length
  text(s.warning?'Careful!':touch?(!s.active?'Drag the dial to the right':tip.replace('Turn slowly','Drag slowly').replace('Tilt','Drag')):tip,800,811,48,ink,1520)
  text(v===6?'Next stop, '+job.place:!s.active?'Take it back from Sir Hamish Hock':v===0?'Listen for the higher double tick':names[v]+'   /   '+Math.floor(s.progress*100)+'% complete',800,859,28,ink)
 }
 return {draw,dispose(){canvas.remove()}}
}
