export type Animal='Fox'|'Rabbit'|'Bear'|'Cat'|'Panda'|'Mouse'
export type Mode='tilt'|'wheel'|'pointer'|'orientation'|'swing'|'dial'|'steady'|'jolt'|'shake'|'flick'|'reelCircle'
export type Control={id:string,label:string,color?:string,kind:'stick'|'button'|'trigger'|'slider'|'pull-string'|'dial'|'d-pad'|'hold'}
export type Layout={slug:string,modes:Mode[],controls:Control[],landscape?:boolean,color?:string,icon?:string,status?:string,private?:string,gesture?:string}
export type Seat={seat:number,name:string,animal:Animal,connected:boolean}
export type Stroke={type:'swing'|'flick',onset:number,peak:number,duration:number,direction:number[],power:number,spin:number}
export type Axis={x:number,y:number,down:boolean}
export type Motion={roll:number,pitch:number,wheel:number,x:number,y:number,q:number[],wind:number,steady:number,jolt:number,shake:number,spin:number,dial:number,reel:number,detent:number}
export type EventFrame=Stroke|({type:'control',id:string}&Axis)|({type:'layout'}&Layout)|
  {type:'sound',hz:number,duration:number}|{type:'haptic',pattern:number[]}|({type:'motion',seq:number}&Partial<Motion>)
export type Meta={slug:string,name:string,pitch:string,players:[number,number],minutes:number,role:string,
  colors:[string,string],steps:string[],keys:string,poster:string,video:string}
