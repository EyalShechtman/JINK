export const tick=Math.PI/12
export const wrap=(v:number)=>((v%24)+24)%24
export function distance(a:number,b:number){return Math.abs(wrap(a-b+12)-12)}
export function dial(){
 let last=0,value=0,detent=0
 return {
  centre(v:number){last=v},
  advance(radians:number,extra=0){
   const d=radians-last;last=radians
   // Ignore sensor reference discontinuities. Accumulate small movements across either seam.
   if(Math.abs(d)<1.7)value+=d/tick
   value+=extra
   if(Math.abs(value-detent)>.58)detent=Math.round(value)
   return {value,detent}
  }
 }
}
