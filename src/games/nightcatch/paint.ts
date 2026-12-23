export const ink='#102443',gold='#ffca51',ivory='#fff2cf',mint='#44edce',red='#ff5639'
export function painter(c:CanvasRenderingContext2D){
 c.lineCap='round';c.lineJoin='round'
 function box(x:number,y:number,w:number,h:number,color:string,r=0){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
 }
 function dot(x:number,y:number,r:number,color:string,h=r){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()
 }
 function poly(color:string,...pts:number[]){
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  c.fill()
 }
 function text(s:string,x:number,y:number,size:number,color=ivory,max=1600){
  c.font=size+'px "Lilita One",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y,max)
 }
 function phone(x:number,y:number,t:number,k=1){
  c.save();c.translate(x,y);c.scale(k,k);c.rotate(-.46+.85*Math.sin(t*4));box(-19,-36,38,72,ivory,8);box(-15,-31,30,55,mint,5);dot(0,29,3,ink);dot(1,4,9,red)
  box(-7,Math.sin(t*4)*12,16,44,'#ffac70',8);c.restore()
 }
 return {dot,box,poly,text,phone}
}

export function sticker(c:CanvasRenderingContext2D,i:number,x:number,y:number,k:number,shadow=false){
 c.save();c.translate(x,y);c.scale(k,k)
 const {dot,box,poly}=painter(c),color=shadow?ink:[red,mint,'#ef9759','#fc7193',gold,'#69a8fe'][i%6],light=shadow?ink:ivory
 const h=31+i%5*7
 if(i===2||i===20){
  box(-40,-67,69,103,color,9);box(-40,-3,114,54,color,22);box(-45,40,125,14,ink,6);box(-46,-70,82,14,light,4)
 }else if(i===1||i===12||i===10||i===15){
  for(let j=-2;j<=2;j++){
   c.save();c.translate(21*j,0);c.rotate(-j*.21);box(-6,0,12,63-9*Math.abs(j),color,6);c.restore()
  }
  dot(0,-16,i===1?103:65,color,45)
  if(i===15)for(const s of [-1,1])dot(52*s,-18,38,light,57)
 }else if(i===4||i===19||i===22){
  for(let j=0;j<6;j++){
   c.rotate(Math.PI/3);dot(0,55,i===4?10:19,color,27)
  }
  dot(0,0,61,color,43)
  if(i===4)for(const s of [-1,1])dot(s*72,-38,24,color)
 }else{
  poly(color,-44,0,-101,-h,-94,0,-102,h)
  poly(color,-41,-14,-35,-h-21,35,-h+4)
  dot(0,0,i===9?56:75,color,i===8?19:h)
  if(i!==8)dot(9,h*.54,49,light,h*.33)
  if(i===7){box(22,-88,6,49,ink);dot(25,-87,15,gold)}
  if(i===11)box(-116,-5,111,10,color)
  if(i===17||i===13)box(-32,-h-6,100,17,light,9)
  for(let j=0;j<i%5+1;j++)dot(-46+j*14,-5,4,light,h*.28)
 }
 if(i===1)poly(color,-101,-14,0,-9,-78,66,-68,10,82,-34,103,-12,91,25)
 if(i===5){for(let j=-1;j<=1;j++)dot(8+j*12,-64+Math.abs(j)*12,5,mint,12)}
 if(i===6){box(-44,-41,78,29,gold,5);for(let j=0;j<4;j++)box(-39+18*j,-36,13,17,ink,3)}
 if(i===9)for(let j=0;j<14;j++){c.rotate(Math.PI/7);poly(color,-9,48,0,74,9,48)}
 if(i===13)for(let j=0;j<2;j++)box(36,j*7,52,3,light)
 if(i===14)box(-21,-75,49,25,mint,12)
 if(i===16){box(-42,-36,6,66,ink);box(-56,-23,34,7,ink);box(-61,22,44,8,ink)}
 if(i===18)for(let j=0;j<6;j++){box(-49+j*11,-25,10,31,light);box(-50+j*11,-25,4,15,ink)}
 if(i===21)for(let j=0;j<3;j++)poly(gold,-56,0,-146+j*23,-53+j*43,-58,24)
 if(i===22)box(-28,-69,55,25,gold,5)
 if(!shadow){
  const ex=i===2||i===20?1:33
  dot(ex,-10,16,ivory);dot(ex+4,-10,10,ink);dot(ex+7,-14,3,ivory)
  if(i===23||i===12)poly(gold,-32,-50,-42,-92,-13,-72,0,-99,14,-72,42,-92,32,-50)
  if(i===23){dot(49,8,23,ink,7);box(-25,-76,65,13,red)}
 }
 c.restore()
}
