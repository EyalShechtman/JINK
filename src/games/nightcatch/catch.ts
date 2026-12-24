import {painter,ink,mint,gold,ivory,red} from './paint'
import {clamp,names,type Fisher} from './rules'
type Pen=CanvasRenderingContext2D
const colors=['#ff9232','#4accc3','#e86d4d','#b79afa','#ff775c','#569eff','#f9be41','#465ac4','#4ad6ac','#ff718c','#c581ed','#83c5ec','#ff9dcc','#b6d1dc','#ff9d24','#ede597','#5ba3b7','#ffcd39','#5393cf','#ff7a5b','#9cc264','#ff8050','#7ccb61','#5064aa']

// Stamp the same outline as the log in a single translucent pass, so
// overlapping fins never show through the body in the water.
const profiles=new Map<number,HTMLCanvasElement>()
function profile(i:number){
 let image=profiles.get(i)
 if(!image){
  image=document.createElement('canvas')
  image.width=300;image.height=240
  sticker(image.getContext('2d')!,i,150,120,1,true)
  profiles.set(i,image)
 }
 return image
}
export function shoalShadow(c:Pen,i:number,x:number,y:number,k:number,t:number,turn=1){
 const beat=Math.sin(t*5+i)
 c.save();c.translate(x,y);c.scale(k*turn,k*.67);c.rotate(.09*beat)
 if(i===0||i===3||i===6||i===11||i===13||i===16||i===18){
  c.transform(1-.055*beat,.08*beat,0,.84+.04*beat,0,0)
  c.drawImage(profile(i),-150,-120)
  c.restore();return
 }
 c.fillStyle='#071f40';c.beginPath()
 if(i===1||i===15){
  c.moveTo(71,0);c.quadraticCurveTo(40,-39,-40,-78-13*beat)
  c.quadraticCurveTo(-10,-13,-51,-5);c.lineTo(-136,beat*19)
  c.lineTo(-51,5);c.quadraticCurveTo(-10,13,-40,78+13*beat);c.quadraticCurveTo(40,39,71,0)
 }else{
  const w=i===8?14:i===9?48:i===5?38:26,d=beat*17
  c.moveTo(72,0);c.bezierCurveTo(58,-w,24,-w,12,-w)
  c.quadraticCurveTo(-4,-w-18,-30,-w-16);c.lineTo(-17,-w*.85)
  c.lineTo(-61,d*.48-6);c.quadraticCurveTo(-89,d-31,-111,d-31)
  c.quadraticCurveTo(-93,d,-111,d+31);c.quadraticCurveTo(-89,d+31,-61,d*.48+6)
  c.lineTo(-17,w*.85);c.lineTo(-30,w+16);c.lineTo(12,w)
  c.bezierCurveTo(24,w,58,w,72,0)
 }
 c.fill();c.restore()
}

export function sticker(c:Pen,i:number,x:number,y:number,k:number,shadow=false,t=0){
 c.save();c.translate(x,y);c.scale(k,k)
 const base=colors[i],edge='#182344',peach='#ff835e',wave=Math.sin(6*t+i)
 function fill(col:string,w=4){
  c.fillStyle=shadow?ink:col;c.fill()
  if(w){c.strokeStyle=shadow?ink:edge;c.lineWidth=w;c.stroke()}
 }
 function oval(x:number,y:number,w:number,h:number,col:string,b=4,rot=0){
  c.beginPath();c.ellipse(x,y,w,h,rot,0,Math.PI*2);fill(col,b)
 }
 function shape(col:string,path:string,b=4){
  const g=new Path2D(path)
  c.fillStyle=shadow?ink:col;c.fill(g)
  if(b){c.strokeStyle=shadow?ink:edge;c.lineWidth=b;c.stroke(g)}
 }
 function stripe(x:number,y:number,w:number,h:number,col:string){
  c.beginPath();c.roundRect(x,y,w,h,Math.min(w,h)/3);fill(col,3)
 }
 function spots(x:number,y:number,n:number,col:string){
  for(let j=0;j<n;j++)oval(x+j*10,y+j%2*5,3,3,col,0)
 }
 const sides=[-1,1],boot=i===2||i===20
 let fx=18,fy=-6
 if(boot){
  shape(base,'M-53 -65 H19 L13 -6 Q82 -12 83 28 Q83 57 52 57 H-53Z')
  stripe(-61,-77,89,24,i===2?gold:ivory);stripe(-58,43,143,20,edge)
  for(let j=0;j<4;j++)stripe(-52+34*j,53,22,15,'#49334b')
  shape('#fff0bb66','M24 4 Q61 -4 67 19 L43 13Z',0)
  if(i===2){
   stripe(-57,9,34,27,'#a35241');spots(-50,15,3,gold)
   shape(mint,'M-27 -78 Q-70 -108 -77 -82 Q-54 -63 -27 -78 Q-24 -114 9 -97 Q12 -73 -27 -78')
  }else{
   for(let j=0;j<3;j++)stripe(8,-42+j*17,20,8,ivory)
   oval(50,25,14,12,red,2)
  }
  fx=-20;fy=-21
 }else if(i===1||i===15){
  shape(base,'M15 28 Q-51 86 -115 32 Q-69 46 -35 0Z')
  for(const s of sides){
   c.save();c.scale(s,1);c.rotate(.13*wave)
   shape(i===1?mint:gold,i===1?'M0 -41 Q65 -47 121 21 Q98 6 80 31 Q55 16 29 42L0 17Z':'M0 -30 Q122 -119 85 -4 Q115 88 15 40Z')
   oval(68,-1,13,i===1?6:23,i===1?ivory:base,2,s*.45);spots(36,12,3,ivory)
   c.restore()
  }
  oval(0,2,52,46,base);oval(0,22,43,23,ivory,0)
  if(i===1){stripe(-5,-76,10,27,edge);shape(red,'M-66 -36 Q0 -110 66 -36 Q41 -50 24 -30 Q0 -42 -22 -30 Q-40 -49 -66 -36Z')}
  else for(const s of sides)oval(23*s,-51,5,19,ivory,3,.5*s)
  fx=0;fy=2
 }else if(i===10||i===12){
  for(let j=-2;j<=2;j++){
   c.save();c.translate(j*20,12);c.rotate(-j*.24+.18*Math.sin(t*6+j))
   shape(base,'M-11 0 V42 Q-6 77 25 48 Q10 51 10 32 V0Z')
   spots(-4,34,2,ivory);c.restore()
  }
  if(i===10)shape(base,'M-63 9 Q-61 -60 0 -92 Q58 -59 62 9 Z')
  else {oval(0,-18,68,58,base);for(let a=-2;a<=2;a++)oval(a*27,16,17,13,ivory,3)}
  spots(-31,-46,5,ivory);fx=0;fy=-14
 }else if(i===4||i===19||i===22){
  fx=0
  if(i===4)for(const s of sides){
   c.save();c.scale(s,1)
   for(let j=0;j<3;j++)oval(56,14+j*12,34,8,base,3,.2+j*.22)
   c.rotate(.12*wave);shape(red,'M42 2 Q102 -6 65 -64 L91 -44 L100 -76 Q145 -20 54 18Z');c.restore()
  }
  if(i===19)for(let j=0;j<5;j++){
   c.save();c.rotate(j*Math.PI*.4);shape(base,'M-42 -23 Q-3 -139 14 -79L42 -23Z');spots(-12,-61,2,gold);c.restore()
  }
  if(i===22){
   for(const s of sides)for(const j of sides)oval(s*63,j*35,35,15,base,4,j*s*.62+.17*wave)
   oval(0,1,71,59,green);stripe(-32,-78,64,23,gold)
   for(let j=-2;j<=2;j++)stripe(j*10-5,-72,10,9,j%2?ink:ivory)
  }
  oval(0,0,i===19?46:59,43,base,i===19?0:4)
  spots(-39,19,3,gold);spots(19,19,3,gold)
 }else if(i===0){
  // Citrus lobes and a curling stem.
  oval(-53,-7,33,54,base,4,-.19);oval(49,-7,33,54,base,4,.19)
  oval(-22,0,38,66,'#ffb03e');oval(15,0,41,67,base)
  shape(base,'M-10 -43 Q-22 -65 -8 -85 L1 -81 L-2 -43Z')
  shape(green,'M-7 -62 Q-48 -47 -58 -82 Q-25 -93 -7 -62Z')
  oval(14,5,53,47,base,0);oval(15,26,37,23,ivory,0)
  oval(-62,8,20,11,red,3,-.6+wave*.2);spots(-49,-26,3,ivory)
  fx=15;fy=0
 }else if(i===3){
  const stretch=1+.09*wave
  c.save();c.translate(-9,0);c.scale(stretch,1)
  stripe(-99,-59,24,118,base)
  for(let j=0;j<4;j++){
   const u=-81+j*24
   c.save();c.translate(u,0)
   shape(j%2?'#9167cd':'#bc98f9','M0 -39 L12 -65 L24 -39 V39 L12 65 L0 39Z')
   stripe(7,-41,10,82,gold);c.restore()
  }
  c.restore()
  stripe(-12,-57,98,114,base);stripe(-13,-55,16,110,gold)
  for(const j of sides)spots(18,j*40,5,ivory)
  fx=44
 }else if(i===6){
  shape(base,'M-70 -8 Q-96 -22 -121 -24 L-108 0 L-121 24 Q-96 23 -70 8Z')
  shape(base,'M-86 -10 Q-48 -44 52 -38 Q103 -35 112 5 Q105 40 34 39 Q-38 40 -86 10Z')
  shape(ivory,'M-68 13 Q15 26 103 12 Q60 58 -68 13Z',0)
  stripe(-42,-75,10,48,edge);oval(-37,-80,22,22,red);stripe(-51,-84,28,8,ivory)
  stripe(-70,-23,92,27,gold)
  for(let j=0;j<4;j++)stripe(-65+21*j,-18,16,17,'#5796ae')
  oval(-5,20,18,9,gold,3,-.37+wave*.22)
  fx=64;fy=1
 }else if(i===11){
  shape(base,'M-44 -8 Q-74 -56 -106 -39 L-91 0 L-106 39 Q-74 56 -44 8Z')
  oval(-10,0,65,50,base)
  oval(-52,17,18,12,gold,3,-.6+wave*.3)
  shape(ivory,'M21 -5 L72 -9 C111 -54 152 23 86 17 L72 6 L21 9Z')
  oval(99,-3,16,9,'#9cd7ea',0,-.07)
  fx=-9;fy=-10
 }else if(i===13){
  // Arched back, paired hind flippers and whiskered muzzle.
  c.save();c.translate(-67,26);c.rotate(wave*.18)
  oval(-25,-13,31,12,base,4,.65);oval(-27,6,31,12,base,4,-.32)
  c.restore()
  shape(base,'M-81 24 Q-70 -12 1 -21 C-13 -109 107 -106 96 -25 Q86 50 33 59 Q-54 80 -81 24Z')
  shape(ivory,'M-50 43 Q34 44 41 -7 L80 -2 Q62 79 -50 43Z',0)
  oval(-10,42,16,34,base,4,.94+wave*.18);spots(-55,5,4,'#7293ad')
  oval(48,-20,33,17,ivory,0);oval(48,-28,8,5,edge,0)
  for(const side of sides)for(let j=0;j<3;j++)oval(48+side*38,-19+j*7,19,1.6,edge,0,side*(j-1)*.22)
  fx=48;fy=-38
 }else if(i===16){
  c.save();c.translate(-56,0);c.rotate(.26*wave)
  shape(ivory,'M8 -7 H-40 Q-39 -35 -27 -44 L-21 -33 L-12 -69 L-49 -60 L-37 -54 Q-84 0 -37 54 L-49 60 L-12 69 L-21 33 L-27 44 Q-39 35 -40 7 H8Z')
  c.restore()
  shape(base,'M-65 -13 Q-26 -37 -18 -68 L0 -54 L13 -72 L32 -50 Q93 -38 94 13 L65 16 L86 23 Q56 64 -10 38 L-65 12Z')
  oval(25,20,39,17,ivory,0);oval(-33,11,19,12,gold,3,-.5+wave*.24)
  spots(-23,-26,3,mint);fx=35;fy=-8
 }else if(i===18){
  shape(base,'M-68 -4 L-114 -40 L-104 0 L-114 40 L-56 17Z')
  shape(edge,'M-80 -25 L-73 -42 L60 -96 Q85 -99 84 -77 L-28 -20Z')
  stripe(50,-71,7,61,gold)
  shape(base,'M-83 -27 Q-58 -54 -11 -29 Q13 -15 63 -29 Q106 -28 99 19 Q98 53 54 53 H-46 Q-83 41 -83 -27Z')
  for(let j=0;j<6;j++)stripe(-72+j*15,-12,15,43,ivory)
  for(const j of [1,2,4,5])stripe(-76+j*15,-11,8,23,edge)
  fx=57;fy=8
 }else{
  const h=i===8?34:i===9?66:48+i%4*4
  c.save();c.translate(-54,0);c.rotate(.27*wave)
  shape(i===21?gold:base,i===8?'M14 -23 Q-37 -59 -67 -1 Q-74 23 -95 0 Q-84 63 -51 28 Q-29 -10 5 20Z':'M7 -6 Q-25 -48 -62 -49 Q-58 -6 -42 0 Q-60 17 -59 47 Q-19 45 7 9Z')
  shape('#ffffff73','M-13 -3 L-48 -34 L-28 -6 L-50 27Z',0)
  c.restore()
  if(i===9)for(let j=0;j<14;j++){
   c.save();c.rotate(j*Math.PI/7);shape(gold,'M-12 -57 L1 -84 L13 -54Z');c.restore()
  }
  if(i===21)for(let j=0;j<3;j++)oval(-95,-30+j*29,51-j*6,7,gold,3,-.16)
  if(i!==17)shape(base,'M-51 -23 Q-50 -89 26 -52 L14 -18Z')
  oval(1,0,75,h,base)
  oval(7,h*.44,58,h*.49,ivory,0)
  oval(-27,-h*.62,24,6,'#ffffff72',0,-.24)
  oval(-54,13,24,14,gold,3,-.49+wave*.22)
  if(i===14){stripe(-36,-37,12,49,ivory);stripe(-48,-30,7,32,ivory)}
  if(i===5)for(const s of sides)oval(s*11-9,-72,7,21,mint,3,s*.66)
  if(i===7){shape(edge,'M-24 -44 Q-16 -112 56 -81 L55 -74 Q-5 -103 -13 -41Z');oval(60,-72,19,20,gold);oval(55,-79,6,6,ivory,0)}
  if(i===9)stripe(-26,-73,53,18,red)
  if(i===14)shape(green,'M-5 -51 Q-59 -89 -47 -51 Q-27 -35 -5 -51 Q20 -90 37 -68 Q33 -48 -5 -51')
  if(i===17){shape(gold,'M-62 -37 Q-54 -108 28 -78 L54 -37Z');stripe(-98,-46,196,15,gold)}
  if(i===23){stripe(-47,31,96,15,red);oval(-9,41,11,11,gold)}
  if(i===8)spots(-56,-12,4,ivory)
  fx=27;fy=i===17?1:-4
 }
 if(i===23||i===12){
  shape(gold,'M-37 -53 L-46 -92 L-18 -74 L0 -106 L18 -74 L46 -92 L37 -53Z')
  oval(0,-72,8,10,red)
 }
 if(!shadow){
  c.translate(fx,fy)
  const blink=t&&t%2.2>2.08
  for(const s of sides){
   const xx=17*s
   oval(26*s,12,8,4,peach,0)
   if(blink||i===13){shape(edge,s<0?'M-29 -1 Q-17 -21 -5 -1 Q-18 -10 -29 -1':'M5 -1 Q17 -21 29 -1 Q17 -10 5 -1',1);continue}
   oval(xx,-5,13,16,ivory,2)
   oval(xx+2,-3,8,i%4===0?11:10,edge,0)
   oval(xx+5,-8,3.6,4,'white',0)
   if(i===2||i===9||i===16)oval(xx,-24,11,3,edge,0,s*(i===16?-.4:.4))
  }
  if(i===23)shape(edge,'M0 16 Q-13 1 -36 24 Q-18 34 0 22 Q18 34 36 24 Q13 1 0 16',2)
  else if(i%4===2||i===7)oval(0,18,6,7,edge,2)
  else{shape(edge,'M-12 14 Q0 20 12 14 Q0 38 -12 14Z',2);oval(0,22,5,2,peach,0)}
 }
 c.restore()
}
const green='#178670'
export function landing(c:Pen,f:Fisher,x:number,solo:boolean,reduced:boolean,quirk:string){
 const {dot,text,box}=painter(c),a=reduced?1.8:f.age,jump=clamp(a/.61),flop=Math.max(0,a-.61)
 const y=680-(solo?317:450)*jump-174*Math.sin(jump*Math.PI)-Math.abs(Math.sin(flop*11))*Math.exp(-flop*2.4)*43
 const spin=Math.sin(jump*Math.PI)*1.4+Math.sin(flop*11)*Math.exp(-flop*2.5)*.43
 const r=solo?173:81
 if(a<.8)for(let j=0;j<24;j++){
  const k=j*2.4,d=a/.8
  dot(f.home+Math.cos(k)*d*(130+j*6),695-(86+j*7)*Math.sin(d*Math.PI),5*(1-d)+2,j%2?ivory:mint)
 }
 const cx=f.home+(x-f.home)*jump
 c.save();c.translate(cx,y);c.rotate(spin)
 if(jump===1){
  dot(0,0,r+7,ink);dot(0,0,r,gold);dot(0,0,r*.91,'#ffae3c')
  for(let j=0;j<16;j++){
   c.rotate(Math.PI/8);box(-3,r*.72,6,18,j%2?ivory:'#fff2cf80',3)
  }
 }
 // The same species is drawn larger when it is a big one.
 const k=(solo?1.42:.655)*(.52+.48*jump)*clamp(.7+.25*f.size/(12+f.id*3),.8,1.2)
 c.scale(1,1-.17*Math.cos(flop*21)*Math.exp(-flop*4)*jump)
 sticker(c,f.id,0,4,k,false,reduced?0:a)
 c.restore()
 if(jump===1){
  const w=solo?492:310,top=solo?553:321
  box(x-w/2,top,w,solo?97:51,ink,22)
  text(names[f.id]+' · '+f.size+' cm',x,top+(solo?31:27),solo?40:28,ivory,w-15)
  if(solo)text(quirk,x,top+70,26,mint,w-22)
 }
}
