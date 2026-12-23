import type {Seat,Layout,Motion,Axis,Stroke,EventFrame,Custom,FaceState} from './types'
export const palette=['#ff6039','#4cbfff','#ffd038','#63dd9f','#ff86ae','#b597f5','#70dedc','#ff982c']
export function blank():Motion{
  return {roll:0,pitch:0,wheel:0,x:0,y:0,q:[0,0,0,1],wind:0,steady:1,jolt:0,shake:0,spin:0,dial:0,reel:0,detent:0}
}
export class Player extends EventTarget {
  private identity:Seat
  get seat(){return this.identity.seat}
  get name(){return this.identity.name}
  get animal(){return this.identity.animal}
  connected=true
  color:string
  input=blank()
  buttons:Record<string,Axis>=Object.create(null)
  custom:Custom[]=[]
  events:(Stroke|({type:'control',id:string}&Axis))[]=[]
  last?:Layout
  seq=0
  send:(event:EventFrame)=>void
  constructor(s:Seat,send:(event:EventFrame)=>void){
    super()
    this.identity=s;this.connected=s.connected
    this.color=palette[Math.max(0,s.seat-1)]
    this.send=send
  }
  updateSeat(s:Seat){
    const changed=s.name!==this.name||s.animal!==this.animal
    this.identity=s;this.connected=s.connected
    if(changed||!s.connected)this.reset()
    if(changed)this.dispatchEvent(new Event('change'))
  }
  reset(){this.input=blank();this.buttons=Object.create(null);this.custom=[];this.events=[];this.seq=0}
  layout(l:Layout){this.last=l;this.send({playerColor:this.color,...l,type:'layout'})}
  face(state:FaceState){this.send({type:'face',state})}
  haptic(pattern:number|number[]){this.send({type:'haptic',pattern:typeof pattern==='number'?[pattern]:pattern})}
  sound(hz:number,duration=.12){this.send({type:'sound',hz,duration})}
  accept(e:EventFrame){
    if(e.type==='motion'){
      if(e.seq<=this.seq)return
      this.seq=e.seq
      const {type,seq,...values}=e
      Object.assign(this.input,values)
    }else if(e.type==='custom'){
      this.custom.push(e);if(this.custom.length>128)this.custom.shift()
    }else if(e.type==='control'||e.type==='swing'||e.type==='flick'){
      if(e.type==='control')this.buttons[e.id]=e
      this.events.push(e)
      if(this.events.length>128)this.events.shift()
    }
  }
}
export function keyboard(signal:AbortSignal){
  const keys=new Set<string>(),mouse={x:0,y:0,down:false}
  addEventListener('keydown',e=>keys.add(e.code),{signal})
  addEventListener('keyup',e=>keys.delete(e.code),{signal})
  addEventListener('blur',()=>{keys.clear();mouse.down=false},{signal})
  addEventListener('pointermove',e=>{mouse.x=e.clientX/innerWidth*2-1;mouse.y=e.clientY/innerHeight*2-1},{signal})
  addEventListener('pointerdown',()=>mouse.down=true,{signal})
  addEventListener('pointerup',()=>mouse.down=false,{signal})
  return {keys,mouse,axis:(neg:string,pos:string)=>Number(keys.has(pos))-Number(keys.has(neg))}
}
