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

