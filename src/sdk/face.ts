import type {Animal,Axis,Control,FaceState,FaceValue,Layout,Motion} from './types'
import {blank} from './player'
export type Face={
  frame(dt:number):void
  layout?(layout:Layout):void
  event?(state:FaceState):void
  dispose?():void
}
export type FaceAPI={
  canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D,width:number,height:number,dpr:number
  safe:{top:number,right:number,bottom:number,left:number}
  motion:Motion,buttons:Record<string,Axis>,animal:Animal,color:string,reduced:boolean
  send(id:string,value:FaceValue):void
  tone(hz:number,duration?:number,gain?:number,endHz?:number):void
  noise(duration?:number,gain?:number):void
  loop(type?:OscillatorType):(hz:number,gain:number)=>void
  haptic(pattern:number|number[]):void
  zone(id:string,x:number,y:number,width:number,height:number):void
  recentre():void
}
type Factory={face:(api:FaceAPI)=>Face}
const faces=import.meta.glob<Factory>('../games/*/pad.ts')
export const localMotion=blank(), localButtons:Record<string,Axis>=Object.create(null)
export function surface(main:HTMLElement,animal:Animal,audio:AudioContext,send:FaceAPI['send'],
  haptic:FaceAPI['haptic'],recentre:()=>void,control:(c:Control)=>HTMLButtonElement){
  let epoch=0,raf=0,current:Face|undefined,slug='',layout:Layout|undefined,api:FaceAPI|undefined
  let pending:FaceState[]=[]
  const nodes=new Set<AudioScheduledSourceNode>()
  const zones=new Map<string,HTMLButtonElement>()
  function stop(){
    epoch++;cancelAnimationFrame(raf)
    current?.dispose?.();current=undefined
    nodes.forEach(n=>n.stop());nodes.clear()
    zones.forEach(z=>z.remove());zones.clear()
    api?.canvas.remove();api=undefined
    main.classList.remove('bare','faced')
    slug='';pending=[]
  }
  function source(n:AudioScheduledSourceNode,gain:number,duration?:number){
    const g=audio.createGain(),t=audio.currentTime
    nodes.add(n);n.onended=()=>nodes.delete(n)
    n.connect(g).connect(audio.destination)
    g.gain.value=Math.max(0,Math.min(.7,gain))
    n.start()
    if(duration){
      g.gain.exponentialRampToValueAtTime(.0001,t+duration)
      n.stop(t+duration+.01)
    }
    return g
  }
  async function show(l:Layout,missing:boolean){
    layout=l
    const load=faces['../games/'+l.slug+'/pad.ts']
    if(!load||!l.bare&&!l.controls.length&&!l.modes.length||missing&&l.modes.length||l.controls.some(c=>['home','start','again','select'].includes(c.id)))return stop()
    if(slug===l.slug){
      if(api){main.prepend(api.canvas);api.color=l.playerColor||api.color;zones.forEach(z=>main.append(z))}
      main.classList.toggle('bare',!!current&&!!l.bare)
      current?.layout?.(l)
      return
    }
    stop()
    slug=l.slug
    const id=epoch
    const mod=await load()
    if(epoch!==id)return
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!
    canvas.className='face'
    main.prepend(canvas)
    main.classList.add('faced');main.classList.toggle('bare',!!layout.bare)
    const a:FaceAPI=api={canvas,ctx,width:0,height:0,dpr:0,safe:{top:0,right:0,bottom:0,left:0},
      motion:localMotion,buttons:localButtons,animal,color:layout.playerColor||'#ff6039',
      reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,send,haptic,recentre,
      tone(hz,duration=.12,gain=.18,end=hz){
        const o=audio.createOscillator()
        o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(end,audio.currentTime+duration)
        source(o,gain,duration)
      },
      noise(duration=.05,gain=.12){
        const n=audio.createBufferSource(),buf=audio.createBuffer(1,Math.max(1,Math.floor(audio.sampleRate*duration)),audio.sampleRate)
        const data=buf.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
        n.buffer=buf;source(n,gain,duration)
      },
      loop(type='sine'){
        const o=audio.createOscillator();o.type=type
        const g=source(o,0)
        return (hz,gain)=>{o.frequency.setTargetAtTime(hz,audio.currentTime,.02);g.gain.setTargetAtTime(Math.min(.7,Math.max(0,gain)),audio.currentTime,.02)}
      },
      zone(key,x,y,w,h){
        let z=zones.get(key)
        if(!z){
          z=control({id:key,kind:'stick',label:key})
          z.classList.add('hit');zones.set(key,z);main.append(z)
        }
        z.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px'
      }}
    function resize(){
      const w=main.clientWidth,h=main.clientHeight,dpr=devicePixelRatio
      if(a.width===w&&a.height===h&&a.dpr===dpr)return
      a.width=w;a.height=h;a.dpr=dpr
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
      ctx.setTransform(dpr,0,0,dpr,0,0)
      const css=getComputedStyle(main)
      a.safe={top:parseFloat(css.paddingTop),bottom:parseFloat(css.paddingBottom),left:parseFloat(css.paddingLeft),right:parseFloat(css.paddingRight)}
    }
    resize()
    current=mod.face(a);current.layout?.(layout)
    for(const e of pending)current.event?.(e)
    pending=[]
    let last=performance.now()
    function tick(t:number){
      if(id!==epoch)return
      resize();ctx.save();current?.frame(Math.max(0,Math.min(.1,(t-last)/1000)));ctx.restore();last=t
      raf=requestAnimationFrame(tick)
    }
    tick(last)
  }
  return {show,stop,event(state:FaceState){if(current)current.event?.(state);else if(slug&&pending.length<64)pending.push(state)}}
}
