import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../remote/party.mjs'
import {roundMotion,validMotion,validEvent} from '../remote/protocol.js'

test('eight seats, authenticated restart and ordered mailbox across retries',t=>{
  const room=new Room('TEST',()=>{})
  t.after(()=>clearInterval(room.timer))
  const open=(join,create=false)=>{
    const messages=[]
    const ws={readyState:1,send:s=>messages.push(JSON.parse(s)),close(code){this.code=code;this.readyState=3;link.close()}}
    const link=room.attach(ws,create)
    const send=m=>link.receive(JSON.stringify(m))
    send(join)
    return {messages,send,ws,...messages[0]}
  }
  let host=open({role:'host'},true)
  const join={role:'phone',name:'Jo',animal:'Fox'}
  assert.equal(open({...join,secret:'wrong'}).ws.readyState,3)
  const phone=open({...join,secret:host.secret})
  for(let i=2;i<=8;i++) assert.equal(open(join).seat,i)
  assert.equal(open(join).ws.code,4005)
  assert.equal(open({...join,secret:'wrong'}).ws.code,4004)
  host.ws.close()
  const event={type:'control',id:'jump',down:true,x:0,y:0}
  for(const id of [1,1,2]) phone.send({event,to:0,id})
  host=open({role:'host',resume:host.resume})
  assert.deepEqual(host.messages.filter(m=>m.event).map(m=>m.id),[1,2])
  host.send({ack:1})
  assert.equal(open({...join,resume:host.resume}).ws.readyState,3)
  phone.ws.close()
  assert.equal(open({...join,secret:host.secret}).ws.code,4006)
  assert.equal(open({...join,resume:phone.resume}).seat,1)
  host.ws.close()
  assert.deepEqual(open({role:'host',resume:host.resume}).messages.filter(m=>m.event).map(m=>m.id),[2])
})
test('motion bounds, direction and schema',()=>{
  const m={type:'motion',seq:1,q:[0,0,0,1],x:1}
  assert.ok(validMotion(m))
  for(const bad of [{q:[0,0,0,0]},{x:2},{raw:true}]) assert.ok(!validMotion({...m,...bad}))
  assert.ok(!validEvent({type:'sound',hz:40,duration:1},false))
  assert.ok(!validEvent({type:'layout',slug:'x',modes:[],controls:[],color:'url(x)'},true))
})

test('a bad motion packet is dropped, abuse still disconnects',t=>{
  const room=new Room('TEST',()=>{})
  t.after(()=>clearInterval(room.timer))
  const open=(join,create=false)=>{
    const messages=[],ws={readyState:1,send:s=>messages.push(JSON.parse(s)),close(code){this.code=code;this.readyState=3;link.close()}}
    const link=room.attach(ws,create)
    link.receive(JSON.stringify(join))
    return {messages,ws,send:m=>link.receive(JSON.stringify(m)),raw:link.receive}
  }
  const host=open({role:'host'},true),join={role:'phone',name:'Jo',animal:'Fox'}
  const motion=(seq,more)=>({to:0,event:{type:'motion',seq,...more}})
  const heard=()=>host.messages.filter(m=>m.event?.type==='motion').map(m=>m.event.seq)
  const phone=open(join)
  phone.send(motion(1,{q:[0,0,0,1.0000000000000002]}))
  phone.send(motion(2,{x:7}))
  phone.send(motion(3,{q:[0,0,0,1]}))
  assert.equal(phone.ws.readyState,1)
  assert.deepEqual(heard(),[3])
  for(let i=0;i<200;i++) phone.send(motion(4+i,{x:7}))
  assert.equal(phone.ws.code,4004)
  const big=open(join)
  big.raw(JSON.stringify(motion(1,{x:'9'.repeat(5000)})))
  assert.equal(big.ws.code,4004)
  const other=open(join)
  other.send({to:0,event:{type:'nonsense'}})
  assert.equal(other.ws.code,4004)
  host.send({to:3,event:{type:'motion',seq:1,x:0}})
  assert.equal(host.ws.code,4004)
})
test('every centred orientation passes the relay after rounding',()=>{
  const centred=[0,0,0,1.0000000000000002]
  assert.ok(!validMotion({type:'motion',seq:1,q:centred}))
  assert.ok(validMotion({type:'motion',seq:1,...roundMotion({q:centred,x:1.0000000000000002})}))
  assert.deepEqual(roundMotion({q:[.123456,0,0,1],wheel:.98765432}),{q:[.1235,0,0,1],wheel:.9877})
})

test('shared Node and Party validators enforce role, finite face data and placement',()=>{
  const face={type:'face',state:{turn:2,tick:true,label:'Up'}}
  const custom={type:'custom',id:'draw',value:.25}
  const layout={type:'layout',slug:'bow',modes:['tilt'],bare:true,playerColor:'#ff5432',controls:[
    {id:'pull',kind:'pull-string',label:'Pull',region:'bottom-left',width:33,height:50,hidden:true}]}
  for(const e of [face,layout,custom]){
    assert.ok(validEvent(e,e!==custom))
    assert.ok(!validEvent(e,e===custom))
  }
  for(const state of [null,[],{value:NaN},{v:{}},{v:[]},{constructor:true},{v:'a'.repeat(121)},Object.fromEntries(Array.from({length:25},(_,i)=>['a'+i,i]))])
    assert.ok(!validEvent({...face,state},true))
  for(const bad of [{value:Infinity},{id:'__proto__'},{value:null},{value:{}}]) assert.ok(!validEvent({...custom,...bad},false))
  for(const bad of [{width:101},{height:-1},{region:'off'},{hidden:1}])
    assert.ok(!validEvent({...layout,controls:[{...layout.controls[0],...bad}]},true))
})

test('a replacement updates the same Player and refreshes mounted name labels only',async()=>{
  const {Player}=await import('../src/sdk/player.ts')
  const seat={seat:8,name:'Kit',animal:'Fox',connected:true}
  const p=new Player(seat,()=>{})
  const game=new AbortController(),labels=[]
  p.addEventListener('change',()=>labels.push(p.name),{signal:game.signal})
  p.updateSeat({...seat,connected:false})
  p.updateSeat(seat)
  assert.deepEqual(labels,[])
  p.seq=93
  p.updateSeat({...seat,name:'New',animal:'Rabbit'})
  assert.equal(p.seq,0)
  assert.equal(p.seat,8)
  assert.equal(p.animal,'Rabbit')
  assert.equal(p.name,'New')
  game.abort()
  p.updateSeat(seat)
  assert.deepEqual(labels,['New'])
})

test('the host hears about seat expiry even when no new phone joins',t=>{
  const room=new Room('TEST',()=>{})
  t.after(()=>clearInterval(room.timer))
  const messages=[]
  room.seats.set(0,{ws:{readyState:1,send:s=>messages.push(JSON.parse(s))},last:Date.now()})
  room.seats.set(1,{until:Date.now()+60000})
  room.sweep()
  assert.equal(messages.length,0)
  room.seats.get(1).until=Date.now()-1
  room.sweep()
  assert.deepEqual(messages[0].seats.map(s=>s.seat),[0])
})
