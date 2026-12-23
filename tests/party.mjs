import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../remote/party.mjs'
import {validMotion,validEvent} from '../remote/protocol.js'

test('eight seats, authenticated restart and ordered mailbox across retries',t=>{
  const room=new Room('TEST',()=>{})
  t.after(()=>clearInterval(room.timer))
  const open=(join,create=false)=>{
    const messages=[]
    const ws={readyState:1,send:s=>messages.push(JSON.parse(s)),close(){this.readyState=3;link.close()}}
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
  assert.equal(open(join).ws.readyState,3)
  host.ws.close()
  const event={type:'control',id:'jump',down:true,x:0,y:0}
  for(const id of [1,1,2]) phone.send({event,to:0,id})
  host=open({role:'host',resume:host.resume})
  assert.deepEqual(host.messages.filter(m=>m.event).map(m=>m.id),[1,2])
  host.send({ack:1})
  assert.equal(open({...join,resume:host.resume}).ws.readyState,3)
  phone.ws.close()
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
