import test from 'node:test'
import assert from 'node:assert/strict'
import {flight,chain,hit,kite,move,medal} from '../../src/games/kitearrow/physics.ts'
test('power flattens trajectory, gust and cant add signed drift',()=>{
 assert.ok(flight(.2,0,0).dy>flight(1,0,0).dy)
 assert.ok(flight(.8,1,-.6).dx<0)
})
test('tether follows a moving anchor under wind without stretching apart',()=>{
 const a=chain(0,0,8,18)
 for(let i=0;i<200;i++)a.step(i,3,2)
 assert.ok(a.nodes.at(-1).x>220)
 a.nodes.slice(1).forEach((n,i)=>assert.ok(Math.hypot(n.x-a.nodes[i].x,n.y-a.nodes[i].y)<22))
})
test('frame, string, spent kites, boss and range rings',()=>{
 const a=kite('fish',1,0,1)
 assert.equal(hit(a,a),50);assert.equal(hit(a,a.tail.nodes[7]),125)
 a.fall=.01;move(a,0,.1,1);assert.equal(hit(a,a),0)
 const b=kite('dragon',0,2,4);assert.equal(b.hp,12);b.hp=1;assert.equal(hit(b,b),300)
 const r=kite('target',0,0,1);assert.equal(hit(r,r),100);assert.equal(hit(r,{x:r.x+72,y:r.y}),25)
 assert.equal(medal(1500),'Gold')
})
import {arc} from '../../src/games/kitearrow/physics.ts'
test('each bow fires from its own lane and converges on the ballistic impact',()=>{
 const a=t=>arc(240,900,330,20,40,t)
 assert.deepEqual(a(0),{x:240,y:780})
 assert.deepEqual(a(1),{x:920,y:370})
 assert.ok(a(.5).y<(780+370)/2)
})
