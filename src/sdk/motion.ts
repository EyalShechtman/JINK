import type {Motion,Stroke} from './types.ts'
type Vector=number[]
const clamp=(x:number)=>Math.min(1,Math.max(-1,x))
const tau=2*Math.PI
const angle=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))
export function product([a,b,c,d]:Vector,[x,y,z,w]:Vector){
  return [a*w+d*x+b*z-c*y,b*w+d*y+c*x-a*z,c*w+d*z+a*y-b*x,d*w-a*x-b*y-c*z]
}
function euro(){
  let last=0,speed=0,value=0
  return (x:number,dt:number)=>{
    const alpha=(hz:number)=>dt*tau*hz/(1+dt*tau*hz)
    speed+=((x-last)/dt-speed)*alpha(2)
    last=x
    return value+=(x-value)*alpha(2.5+Math.abs(speed)*1.4)
  }
}
export function circle(){
  let prev:number|undefined,total=0
  return (x:number,y:number)=>{
    if(Math.hypot(x,y)<.12) prev=undefined
    else{
      const a=Math.atan2(y,x)
      if(prev!==undefined) total+=angle(a-prev)/tau
      prev=a
    }
    return total
  }
}
export function sensor(){
  let ref:Vector|undefined,last=0,prev=0,dial=0,shake=0,rest=0,scale=14,cool=0
  const fx=euro(),fy=euro(),reel=circle()
  let stroke:Stroke|undefined
  return ({q,a,g,ms}:{q:Vector,a:Vector,g:Vector,ms:number},degrees=0)=>{
    const dt=Math.min(.1,Math.max(.001,(ms-last)/1000))
    if(ms-last>200) stroke=undefined
    last=ms
    const rad=degrees*Math.PI/180
    const current=product(q,[0,0,-Math.sin(rad/2),Math.cos(rad/2)])
    ref??=current
    const [i,j,k,l]=ref
    const relative=product([-i,-j,-k,l],current)
    const [x,y,z,w]=relative
    // Project the initial vertical onto the current screen for a calibrated slope.
    const gravity=([x,y,z,w]:Vector)=>[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)]
    const [right,top]=gravity(current),[r0,t0,normal]=gravity(ref)
    const roll=clamp(Math.asin(clamp(r0))-Math.asin(clamp(right)))
    const pitch=clamp(Math.asin(clamp(top))-Math.asin(clamp(t0)))
    const twist=-2*Math.atan2(z,w)
    dial+=angle(twist-prev)
    prev=twist
    const turn=angle(twist)
    const wheel=Math.sign(turn)*clamp(Math.max(0,Math.abs(turn)-.035)/1.36)**1.18
    // Yaw about gravity for both grips. Pitch about the local right edge.
    const yaw=-2*Math.atan2(y*t0+z*normal+x*r0,w)
    const amp=Math.hypot(...a),speed=Math.hypot(...g)
    const energy=Math.min(999,Math.max(amp,speed/33))
    rest=energy<.55?rest+dt:0
    if(rest>1.5&&Math.abs(angle(yaw))<.12){
      const d=angle(yaw)*dt*.032
      ref=product([0,-Math.sin(d),0,Math.cos(d)],ref)
    }
    const spin=clamp(g[0]/450)
    shake+=(clamp(amp/10)-shake)*(1-Math.exp(-dt*9))
    let hit:Stroke|undefined
    if(!stroke && energy>1.8 && ms>=cool)
      stroke={type:'swing',onset:ms,peak:0,duration:0,direction:[],power:0,spin}
    if(stroke){
      stroke.duration=ms-stroke.onset
      if(energy>stroke.peak){
        stroke.peak=energy
        const [ax,ay,az]=amp>1?a:g
        const n=Math.hypot(ax,ay,az)||1
        stroke.direction=[clamp((ax*Math.cos(rad)-ay*Math.sin(rad))/n),clamp((ay*Math.cos(rad)+ax*Math.sin(rad))/n),az/n]
        stroke.spin=spin
      }
      if(energy<stroke.peak*.53||stroke.duration>430){
        if(stroke.peak>=4&&stroke.duration>=24&&stroke.duration<1000){
          scale=.8*scale+.2*Math.max(6,stroke.peak)
          stroke.power=clamp(stroke.peak/scale)
          hit=stroke
          cool=ms+135
        }
        stroke=undefined
      }
    }
    const state:Motion={roll,pitch,wheel,q:relative,x:clamp(fx(angle(yaw)/.59,dt)),y:clamp(fy(-angle(2*Math.atan2(x,w))/.44,dt)),
      wind:stroke?clamp(energy/scale):0,steady:clamp(1-energy/3),jolt:clamp(energy/12),shake,spin,
      dial,detent:Math.round(dial*24/tau),reel:reel(roll*4,pitch*4)}
    return {state,hit}
  }
}
