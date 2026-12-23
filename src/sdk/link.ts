import {validMotion} from '../../remote/protocol.js'
import type {EventFrame, Seat} from './types'
type Signal={type:'signal',data:string}
type Channel={close():void,signal(e:Signal):void,send(e:EventFrame):boolean}
declare const courtDirect:(role:string,ws:object,receive:(e:EventFrame)=>void,status:(active:boolean)=>void,validate:typeof validMotion)=>Channel
type Hello={role:'host'|'phone',code?:string,secret?:string,name?:string,animal?:string}
type Ticket={code:string,resume:string,seat:number,secret?:string,received:number}
export function connect(hello:Hello, roster:(s:Seat[],ticket:Ticket)=>void, receive:(from:number,e:EventFrame)=>void, lost:(expired:boolean,reason?:'full'|'held')=>void){
  const host=hello.role==='host', key='party-'+hello.role
  let ticket:Ticket|undefined=JSON.parse(sessionStorage.getItem(key)||'null')
  if(hello.code && ticket?.code!==hello.code) ticket=undefined
  const peers=new Map<number,Channel>(), queue=new Map<number,string>(), fast=new Set<number>()
  let ws:WebSocket, retry=0, running=true, online=false, sent=0, last=0, slow=0, rtt=0
  let seen=Number(sessionStorage.getItem(key+'-seen'))||0
  const debug=document.createElement('output')
  if(new URLSearchParams(location.search).has('debug')){
    debug.style.cssText='position:fixed;bottom:0;left:0;background:#15152b;color:white;padding:6px;z-index:999;pointer-events:none'
    document.body.append(debug)
  }
  function write(data:string){if(online&&ws.readyState===1) ws.send(data)}
  function send(to:number,event:EventFrame|Signal){
    if(event.type==='motion'){
      const now=performance.now()
      if(peers.get(to)?.send(event)||now-slow<32||ws.bufferedAmount>4096) return
      slow=now
    }
    if(event.type==='motion'||event.type==='signal') return write(JSON.stringify({to,event}))
    if(!ticket) return
    const data=JSON.stringify({to,event,id:++sent})
    queue.set(sent,data)
    write(data)
  }
  function heartbeat(){
    if(online && performance.now()-last>14000) ws.close()
    write(JSON.stringify({ping:performance.now()}))
  }
  function start(){
    const code=ticket?.code||hello.code
    ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/party'+(code?'?code='+code:''))
    ws.onopen=()=>ws.send(JSON.stringify(ticket?{role:hello.role,resume:ticket.resume}:{...hello,code:undefined}))
    ws.onmessage=({data})=>{
      last=performance.now()
      const m=JSON.parse(data)
      if(m.resume){
        if(!ticket){seen=0;sessionStorage.removeItem(key+'-seen')}
        ticket=m
        sessionStorage.setItem(key,data)
        sent=Math.max(sent,m.received)
        online=true
        for(const [id,frame] of queue) if(id>m.received) write(frame); else queue.delete(id)
        heartbeat()
      }else if(m.seats && ticket){
        const ids=m.seats.filter((s:Seat)=>s.connected&&(host?s.seat:!s.seat)).map((s:Seat)=>s.seat)
        for(const [id,ch] of peers) if(!ids.includes(id)){ch.close();peers.delete(id)}
        for(const id of ids) if(!peers.has(id)){
          const socket={get readyState(){return ws.readyState},send:(s:string)=>send(id,JSON.parse(s))}
          peers.set(id,courtDirect(hello.role,socket,e=>receive(id,e),ok=>{if(ok) fast.add(id);else fast.delete(id)},validMotion))
        }
        roster(m.seats,ticket)
      }else if(m.ack) queue.delete(m.ack)
      else if(m.pong!==undefined){
        rtt=Math.round(last-m.pong)
        debug.textContent='Relay RTT '+rtt+' ms · '+fast.size+' direct'
      }else if(m.event?.type==='signal') peers.get(m.from)?.signal(m.event)
      else if(m.event){
        if(m.id){
          write(JSON.stringify({ack:m.id}))
          if(m.id<=seen) return
          sessionStorage.setItem(key+'-seen',String(seen=m.id))
        }
        receive(m.from,m.event)
      }
    }
    ws.onclose=e=>{
      online=false
      peers.forEach(c=>c.close())
      peers.clear()
      if(!running) return
      if(e.code===4005||e.code===4006){
        lost(true,e.code===4005?'full':'held')
        return
      }
      if(e.code===4004||e.code===4009){
        sessionStorage.removeItem(key)
        ticket=undefined
        sent=0
        queue.clear()
        if(!host||e.code===4009){lost(true);return}
      }
      lost(false)
      retry=window.setTimeout(start,800)
    }
  }
  start()
  const timer=setInterval(heartbeat,3000)
  function stop(){running=false;clearInterval(timer);clearTimeout(retry);ws.close();debug.remove()}
  addEventListener('pagehide',stop,{once:true})
  addEventListener('pageshow',e=>{if(e.persisted) location.reload()})
  return {send,stop}
}
