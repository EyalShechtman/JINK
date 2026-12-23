export const ink='#211d39',paper='#fff0c9',gold='#ffc142',brass='#bd652c',green='#167574',mint='#59e0bb',red='#f45134',shade='#113c4b'
export type Pen=CanvasRenderingContext2D
export function tools(c:Pen){
 c.lineJoin='round';c.lineCap='round'
 function fill(color:string,border=0){
  c.fillStyle=color;c.fill()
  if(border){c.lineWidth=border;c.strokeStyle=ink;c.stroke()}
 }
 function box(x:number,y:number,w:number,h:number,col:string,r=0,b=0){
  c.beginPath();c.roundRect(x,y,w,h,r);fill(col,b)
 }
 function eye(x:number,y:number,r:number,col:string,h=r,b=0){
  c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);fill(col,b)
 }
 function poly(col:string,...pts:number[]){
  c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  c.closePath();fill(col,4)
 }
 function line(color:string,width:number,...pts:number[]){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath()
  for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1])
  c.stroke()
 }
 function text(s:string,x:number,y:number,size:number,color=paper,max=1550,serif=false){
  c.fillStyle=color;c.font=serif?'900 '+size+'px Georgia,serif':size+'px "Lilita One",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max)
 }
 function at(x:number,y:number,k:number,rot:number,draw:()=>void){
  c.save();c.translate(x,y);c.scale(k,k);c.rotate(rot);draw();c.restore()
 }
 function rays(x:number,y:number,r:number,n:number,color:string){
  at(x,y,1,0,()=>{
   for(let i=0;i<n;i++){
    c.rotate(2*Math.PI/n);c.fillStyle=color;c.beginPath();c.moveTo(0,0);c.lineTo(r,0);c.lineTo(r,r*2.85/n);c.fill()
   }
  })
 }
 return {line,box,eye,at,poly,text,rays}
}
export function wheel(c:Pen,x:number,y:number,r:number,turn:number,numeric:boolean,hot:boolean){
 const {at,eye,line,box,text,poly}=tools(c)
 at(x,y,r/240,0,()=>{
  eye(0,18,245,ink);eye(0,0,241,brass,241,8)
  eye(0,-5,233,gold,232,4);eye(0,-8,220,paper);eye(0,0,216,shade,216,5)
  at(0,0,1,turn,()=>{
   for(let j=0;j<24;j++){
    at(0,0,1,-Math.PI*j/12,()=>{
     line(j%3?paper:gold,j%3?5:8,0,-201,0,j%3?-187:-179)
     for(let k=1;k<4;k++)at(0,0,1,k*Math.PI/48,()=>line(mint,2,0,-201,0,-195))
     if(numeric)text(String(j),0,-157,25,j%3?paper:gold)
    })
   }
   eye(0,6,131,ink);eye(0,-3,129,hot?mint:green,129,6);eye(0,1,117,shade);eye(0,6,114,green)
   for(let j=0;j<12;j++){
    c.rotate(Math.PI/6);box(-9,-111,18,39,shade,8);box(-4,-106,7,26,'#ffffff32',3)
   }
   eye(0,7,67,ink);eye(0,0,64,brass);eye(0,-5,61,hot?paper:gold);eye(0,-5,47,brass);eye(0,-2,43,gold)
   box(-30,-11,60,19,ink,9)
  })
  poly(hot?mint:red,-22,-245,22,-245,0,-204)
 })
}
export function turnPhone(c:Pen,x:number,y:number,t:number,k:number){
 const {box,eye,at}=tools(c)
 at(x,y,k,Math.sin(t*3)*.86,()=>{
  box(-27,-51,54,102,ink,11);box(-22,-45,44,82,gold,7);eye(0,-5,17,green);eye(0,-16,4,paper);eye(0,44,4,paper)
 })
}
export function wires(c:Pen,x:number,y:number,r:number,pts:number[][],index:number){
 const {box,line,eye,text}=tools(c)
 box(x-r,y-r,r*2,r*2,shade,r*.1,4)
 for(let i=0;i<pts.length;i++){
  const [u,v]=pts[i],a=x+u*r,b=y+v*r
  if(i){const [l,h]=pts[i-1];line(i<index?mint:ink,.13*r,x+l*r,y+h*r,a,b)}
 }
 pts.forEach(([u,v],i)=>{
  eye(x+u*r,y+v*r,.137*r,i===index?gold:i<index?mint:paper,.137*r,3)
  text(String(i+1),x+u*r,y+v*r,r*.16,ink)
 })
}
