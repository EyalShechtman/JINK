import {display,cameraRig} from './render'
import {mixer} from './audio'
import {hud} from './ui'
import {keyboard,Player} from './player'
import {randomSource} from './math'
import * as art from './art'
import * as math from './math'
import type {Meta} from './types'
export * from './types'
export {Player,art,math,cameraRig}
export {disposeTree} from './render'
export type Game={step(dt:number):void,render(alpha:number):void,pause():void,resume():void,dispose():void}
export type Result={title:string,stat:string,score:number,winnerSeat?:number,winnerSeats?:number[],cooperative?:boolean,mode?:number,unit?:string,scores?:Record<number,string|number>}
export type Context={
  meta:Meta,players:Player[],random:()=>number,now:()=>number,signal:AbortSignal,reduced:boolean,
  screen:ReturnType<typeof display>,audio:ReturnType<typeof mixer>,ui:ReturnType<typeof hud>,
  keyboard:ReturnType<typeof keyboard>,art:typeof art,math:typeof math,cameraRig:typeof cameraRig,
  finish:(result:Result)=>void,best:()=>number,mode?:number
}
export type Module={mount:(ctx:Context)=>Game}
// Only a rematch keeps the mode a game ended in. It starts in the same breath as the old game is
// disposed; leaving a game disposes it and starts nothing, so the mode is dropped.
let ended:{slug:string,count:number,mode?:number}|undefined
export function run(mod:Module,root:HTMLElement,meta:Meta,players:Player[],finish:(r:Result,best:number)=>void,
  seed=Number(new URLSearchParams(location.search).get('seed')??42),clock=()=>performance.now()){
  const controller=new AbortController(),signal=controller.signal
  const screen=display(root),audio=mixer(),ui=hud(root)
  const key='jink-best-'+meta.slug+(meta.scoring?'-'+meta.scoring:'')
  let elapsed=0,previous=clock(),acc=0,paused=false,done=false,frame=0
  let stepping=false
  const best=()=>Number(localStorage.getItem(key))||0
  const mode=ended?.slug===meta.slug&&ended.count===players.length?ended.mode:undefined
  ended=undefined
  const ctx:Context={meta,players,screen,audio,ui,art,math,cameraRig,signal,best,mode,
    now:()=>elapsed,random:randomSource(seed),keyboard:keyboard(signal),
    reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,
    finish(result){
      if(done)return
      done=true;ended={slug:meta.slug,count:players.length,mode:result.mode}
      localStorage.setItem(key,String(Math.max(result.score,best())))
      audio.dispose()
      if(!stepping)game?.render(0)
      finish(result,best())
    }}
  let game:Game
  game=mod.mount(ctx)
  // Refresh the paused frame after game listeners update their labels, without advancing time.
  for(const p of players)p.addEventListener('change',()=>{
    if(paused&&!done)game.render(acc/step)
  },{signal})
  const step=1/60
  function advance(dt:number,render=true){
    if(paused||done)return
    screen.resize(dt)
    acc+=dt
    while(acc>=step&&!done){
      elapsed+=step
      stepping=true;audio.step(step);game.step(step);stepping=false
      players.forEach(p=>{p.events.length=p.custom.length=0})
      acc-=step
    }
    if(render||done)game.render(acc/step)
  }
  function tick(){
    const t=clock()
    advance(Math.min(.1,(t-previous)/1000))
    previous=t
    if(!done)frame=requestAnimationFrame(tick)
  }
  if(new URLSearchParams(location.search).has('capture'))advance(0)
  else tick()
  return {advance,game,ctx,
    pause(value:boolean){
      if(done||paused===value)return
      paused=value
      audio.pause(value)
      if(value)game.pause();else game.resume()
    },
    dispose(){
      const kept=ended
      queueMicrotask(()=>{if(ended===kept)ended=undefined})
      cancelAnimationFrame(frame)
      controller.abort()
      game.dispose();screen.dispose()
      if(!done)audio.dispose()
      root.replaceChildren()
    }}
}
export type {FaceAPI,Face} from './face'
