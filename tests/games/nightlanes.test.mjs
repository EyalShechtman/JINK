import test from 'node:test'
import assert from 'node:assert/strict'
import {rack,delivery,simulate,card} from '../../src/games/nightlanes/physics.ts'
import {pendulum} from '../../src/games/nightlanes/swing.ts'
test('perfect, spare, open, mixed, short game',()=>{
 for(const [rolls,total] of [[Array(12).fill(10),300],[Array(21).fill(5),150],[Array(20).fill(4),80],[[10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1],167]]){
 assert.equal(card(rolls).total,total)
 assert.equal(card(rolls).done,true)
 assert.equal(card(rolls.slice(0,-1)).done,false)
 }
 assert.equal(card(Array(7).fill(10),5).total,150)
 assert.equal(card([10,7],1).fresh,false)
 assert.equal(card([10,7,3],1).marks[0],'X7/')
 assert.equal(card([6,4],1).fresh,true)
})
test('oil, pin chains, reproducibility and gutters',()=>{
 const fire=(line,hook)=>{
 const b=delivery(0,line,1,hook),p=rack()
 for(let i=0;i<150;i++){simulate(b,p,1/60);if(i===30&&hook)assert.ok(Math.abs(b.x)<.05)}
 return {b,p}
 }
 const pocket=fire(.2,0)
 assert.deepEqual(pocket,fire(.2,0))
 assert.equal(pocket.p.filter(p=>p.down).length,10)
 assert.equal(fire(4,0).p.some(p=>p.down),false)
 assert.ok(fire(0,1).b.x>.5)
})
test('short swings work from a non-neutral grip at different rates',()=>{
 for(const hz of [30,60,120]){
 const m={pitch:-.1,x:0,roll:.1,wind:.6,spin:.4},s=pendulum(m)
 for(let i=0;i<hz/2;i++){m.pitch=-.4+i/hz;s.sample(1/hz,m)}
 assert.equal(s.release(m,.2).power,.6)
 assert.ok(s.release(m,.2).hook>.3)
 }
})
test('a chain can travel back toward an earlier row',()=>{
 const pins=rack([1,2]),b=delivery(0,0,0,0)
 pins[1].x=0;pins[1].vz=-8;pins[1].down=true
 for(let i=0;i<32;i++)simulate(b,pins,1/60)
 assert.ok(pins[0].down)
})
test('scoreboard leaves unresolved bonuses blank',()=>{
 assert.deepEqual(card([10,7]).totals,[])
 assert.deepEqual(card([10,7,3,9,0]).totals,[20,39,48])
 assert.deepEqual(card(Array(12).fill(10)).totals,[30,60,90,120,150,180,210,240,270,300])
})
