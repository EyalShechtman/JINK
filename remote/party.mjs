import { validEvent, validMotion, animals } from './protocol.js'

const token = () => crypto.randomUUID().replaceAll('-','')
const validToken = x=>typeof x==='string' && /^[a-f0-9]{32}$/.test(x)
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)),v=>String.fromCharCode(65+v%26)).join('')
const send = (ws,msg)=>{
  if(ws?.readyState!==1) return
  if(ws.bufferedAmount>131072) return ws.close(4000)
  ws.send(JSON.stringify(msg))
}

// One instance per code on both runtimes. Only reliable frames enter mailboxes.
// Sender ids dedupe retries. Independent receiver ids order the eight streams.
export class Room {
  seats = new Map()
  secret = token()
  constructor(code,empty){
    this.code=code
    this.empty=empty
    this.expires=Date.now()+7000
    this.timer=setInterval(()=>this.sweep(),2000)
    this.timer.unref?.()
  }
  sweep(){
    const now=Date.now(),before=this.seats.size
    for(const [i,s] of this.seats){
      if(s.ws && now-s.last>20000) s.ws.close(4000)
      if(!s.ws && now>s.until) this.seats.delete(i)
    }
    if(!this.seats.has(0) && now>this.expires){
      clearInterval(this.timer)
      this.dead=true
      this.empty()
      for(const s of this.seats.values()) s.ws?.close(4004)
      this.seats.clear()
    }else if(this.seats.size!==before)this.roster()
  }
  roster(){
    const seats=Array.from(this.seats,([seat,s])=>({seat,name:s.name,animal:s.animal,connected:!!s.ws}))
    for(const s of this.seats.values()) send(s.ws,{seats})
  }
  attach(ws,create){
    let me,seat,start=Date.now(),count=0
    const fail=()=>ws.close(4004)
    const timer=setTimeout(fail,5000)
    const close=()=>{
      clearTimeout(timer)
      if(me?.ws===ws){
        me.ws=null
        me.until=Date.now()+60000
        this.roster()
      }
    }
    const receive=raw=>{
      if(this.dead||typeof raw!=='string'||raw.length>4096||new TextEncoder().encode(raw).length>4096) return fail()
      const now=Date.now()
      if(now-start>=1000){start=now;count=0}
      if(++count>(seat===0?1000:160)) return fail()
      let m
      try{m=JSON.parse(raw)}catch{return fail()}
      if(!m||typeof m!=='object'||Array.isArray(m)) return fail()
      if(!me){
        if(!['host','phone'].includes(m.role)||Object.keys(m).some(k=>!['role','resume','secret','animal','name'].includes(k))) return fail()
        const host=m.role==='host'
        if(m.resume!==undefined){
          if(!validToken(m.resume)) return fail()
          seat=[...this.seats.keys()].find(i=>this.seats.get(i).resume===m.resume)
          if(seat===undefined||host!==(seat===0)) return fail()
        }else{
          if(host?!create||this.seats.size:!this.seats.has(0)||
             (m.secret!==undefined&&m.secret!==this.secret)||!animals.includes(m.animal)||
             typeof m.name!=='string'||!/^[-\p{L}\p{N} ._]{1,16}$/u.test(m.name)) return fail()
          seat=0
          while(this.seats.has(seat)) seat++
          if(seat>8){
            const held=[...this.seats].some(([id,s])=>id!==0&&!s.ws)
            return ws.close(held?4006:4005,held?'Seat held for reconnect':'Room full')
          }
          this.seats.set(seat,{resume:token(),name:host?'TV':m.name,animal:host?'Fox':m.animal,
            sent:0,received:0,pending:new Map()})
        }
        clearTimeout(timer)
        me=this.seats.get(seat)
        const old=me.ws
        me.ws=ws
        me.last=now
        old?.close(4009)
        send(ws,{code:this.code,seat,resume:me.resume,secret:host?this.secret:undefined,received:me.received})
        this.roster()
        for(const frame of me.pending.values()) send(ws,frame)
        return
      }
      if(me.ws!==ws) return fail()
      me.last=now
      if(Number.isFinite(m.ping)) return send(ws,{pong:m.ping})
      if(Number.isSafeInteger(m.ack)&&m.ack>0&&m.ack<=me.sent) return void me.pending.delete(m.ack)
      if(!Number.isInteger(m.to)||(seat===0?m.to<1||m.to>8:m.to!==0)) return fail()
      const peer=this.seats.get(m.to)
      if(seat && validMotion(m.event)){
        if(peer?.ws && !(peer.ws.bufferedAmount>8192)) send(peer.ws,{from:seat,event:m.event})
        return
      }
      // A bad reading is lost like any late one. The rate and size limits above still apply.
      if(seat && m.event?.type==='motion') return
      if(!validEvent(m.event,seat===0)) return fail()
      if(m.event.type==='signal') return send(peer?.ws,{from:seat,event:m.event})
      if(!Number.isSafeInteger(m.id)||m.id<1||m.id>me.received+1) return fail()
      if(m.id>me.received){
        if(peer){
          if(peer.pending.size>=256) return ws.close(4000)
          const frame={from:seat,id:++peer.sent,event:m.event}
          peer.pending.set(frame.id,frame)
          send(peer.ws,frame)
        }
        me.received=m.id
      }
      send(ws,{ack:m.id})
    }
    return {receive,close}
  }
}
