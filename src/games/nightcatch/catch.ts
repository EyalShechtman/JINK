import {painter,ink,mint,gold,ivory,red} from './paint'
import {clamp,names,type Fisher} from './rules'
type Pen=CanvasRenderingContext2D
const colors=['#ff9232','#4accc3','#e86d4d','#b79afa','#ff775c','#569eff','#f9be41','#465ac4','#4ad6ac','#ff718c','#c581ed','#83c5ec','#ff9dcc','#b6d1dc','#ff9d24','#ede597','#5ba3b7','#ffcd39','#5393cf','#ff7a5b','#9cc264','#ff8050','#7ccb61','#5064aa']

// Seen through water, just a back, a pair of fins and a beating tail.
export function shoalShadow(c:Pen,i:number,x:number,y:number,k:number,t:number,turn=1){
 const beat=Math.sin(t*5+i)
 c.save();c.translate(x,y);c.scale(k*turn,k*.67);c.rotate(.09*beat)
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
 }else{
  // Keep the identifying props readable even as solid Pier Log silhouettes.
  const h=i===8?34:i===9?66:i===0?61:48+i%4*4
  c.save();c.translate(-54,0);c.rotate(.27*wave)
  if(i===16){
   shape(ivory,'M12 -9 H-50 V-35 L-39 -30 L-55 -54 L-72 -30 L-61 -35 V35 L-72 30 L-55 54 L-39 30 L-50 35 V9 H12Z')
  }else if(i===0){
   oval(-33,-20,26,16,base,4,.55);oval(-33,20,26,16,base,4,-.55)
  }else{
   shape(i===21?gold:base,i===8?'M14 -23 Q-37 -59 -67 -1 Q-74 23 -95 0 Q-84 63 -51 28 Q-29 -10 5 20Z':'M7 -6 Q-25 -48 -62 -49 Q-58 -6 -42 0 Q-60 17 -59 47 Q-19 45 7 9Z')
   shape('#ffffff73','M-13 -3 L-48 -34 L-28 -6 L-50 27Z',0)
  }
  c.restore()
  if(i===9)for(let j=0;j<14;j++){
   c.save();c.rotate(j*Math.PI/7);shape(gold,'M-12 -57 L1 -84 L13 -54Z');c.restore()
  }
  if(i===11)stripe(-130,-8,106,17,ivory)
  if(i===21)for(let j=0;j<3;j++)oval(-95,-30+j*29,51-j*6,7,gold,3,-.16)
  if(i===6){
   stripe(-51,-84,10,57,edge);oval(-46,-84,20,20,red);stripe(-60,-88,28,8,ivory)
  }else if(i===3){
   shape(base,'M-55 -24 V-75 L-35 -60 L-17 -81 L2 -60 L20 -75 V-24Z')
  }else if(i===18){
   for(let j=0;j<4;j++)stripe(-55+19*j,-55-j*10,17,65,ivory)
  }else if(i!==0&&i!==17)shape(base,'M-51 -23 Q-50 -89 26 -52 L14 -18Z')
  oval(1,0,75,h,base)
  oval(7,h*.44,58,h*.49,ivory,0)
  oval(-27,-h*.62,24,6,'#ffffff72',0,-.24)
  oval(-54,13,24,14,i===0?red:gold,3,-.49+wave*.22)
  if(i===0||i===14){stripe(-36,-37,12,49,ivory);stripe(-48,-30,7,32,ivory)}
  if(i===3)for(let j=0;j<4;j++)stripe(-56+j*12,-32,10,59,j%2?gold:'#9d78de')
  if(i===5)for(const s of sides)oval(s*11-9,-72,7,21,mint,3,s*.66)
  if(i===6){stripe(-55,-55,105,22,gold);for(let j=0;j<5;j++)stripe(-50+20*j,-52,15,16,'#5796ae')}
  if(i===7){shape(edge,'M-24 -44 Q-16 -112 56 -81 L55 -74 Q-5 -103 -13 -41Z');oval(60,-72,19,20,gold);oval(55,-79,6,6,ivory,0)}
  if(i===9)stripe(-26,-73,53,18,red)
  if(i===13){for(const s of sides)oval(s*44,-46,14,12,base);oval(28,19,36,19,ivory,0)}
  if(i===14)shape(green,'M-5 -51 Q-59 -89 -47 -51 Q-27 -35 -5 -51 Q20 -90 37 -68 Q33 -48 -5 -51')
  if(i===16){stripe(-38,-21,8,38,ivory);oval(-34,-24,7,7,ivory);shape(ivory,'M-53 4 Q-35 23 -17 4 Q-34 46 -53 4',2)}
  if(i===17){shape(gold,'M-62 -37 Q-54 -108 28 -78 L54 -37Z');stripe(-98,-46,196,15,gold)}
  if(i===18)for(let j=0;j<5;j++){stripe(-61+j*10,-24,10,40,ivory);if(j!==2)stripe(-58+j*10,-24,6,20,edge)}
  if(i===23){stripe(-47,31,96,15,red);oval(-9,41,11,11,gold)}
  if(i===8)spots(-56,-12,4,ivory)
  if(i===11)oval(-26,5,19,27,'#ffffff6b',0)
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
 const k=(solo?1.42:.655)*(.52+.48*jump)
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
