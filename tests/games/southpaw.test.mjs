import test from 'node:test'
import assert from 'node:assert/strict'
import {match,boxer,strike,resolve,punch} from '../../src/games/southpaw/fight.ts'
const input=(move=-1)=>({move,hand:1,lean:0,duck:false,wind:0})
test('screen directions tolerate diagonal motions and either hand',()=>{
  assert.deepEqual([[1,1,-4],[-3,1,2],[3,-1,2],[1,4,2],[1,-4,2]].map(punch),[0,1,1,2,3])
})
test('late dodge earns a counter, stale lean gets hit',()=>{
  const a=boxer(),b=boxer()
  b.lean=.4;b.dodge=.26
  assert.equal(resolve(a,b,0,false,false),0)
  assert.equal(b.stars,1)
  assert.equal(resolve(b,a,0,true,false),12)
  b.dodge=1
  assert.ok(resolve(a,b,0,false,false)>0)
})
test('recovery, stamina and star spending',()=>{
  const f=boxer()
  assert.ok(strike(f,2,1))
  assert.ok(!strike(f,1,-1))
  f.cool=0;f.gas=0
  assert.ok(!strike(f,0,1))
  f.stars=3;f.cool=0
  assert.ok(strike(f,4,-1));assert.equal(f.stars,0)
})
test('ladder can be cleared with well spaced combinations',()=>{
  const m=match(false);m.start(false)
  for(let i=0;i<12000&&m.state.phase!=='done';i++){
    const a=m.f[0],weak=[1,3,2][m.state.level]
    m.step(1/60,[input(i%52===0?0:i%52===21?(a.stars===3?4:weak):-1)])
  }
  assert.equal(m.state.wins,3)
})
test('bag ends, only one score per beat',()=>{
  const m=match(false);m.start(true)
  for(let i=0;i<3800;i++)m.step(1/60,[input(i%30?-1:m.state.target)])
  assert.equal(m.state.phase,'done')
  assert.ok(m.f[0].lands>10&&m.f[0].lands<65)
})
test('four taps revive once',()=>{
  const m=match(true);m.start(false);m.f[1].hp=1
  for(let i=0;i<10;i++)m.step(1/60,[input(i?-1:0),input()])
  assert.equal(m.state.phase,'down')
  for(let i=0;i<4;i++)m.step(1/60,[input(),input(0)])
  assert.equal(m.f[1].hp,32)
})
test('hook catches a lean, uppercut catches a duck',()=>{
  const a=boxer(),b=boxer()
  b.dodge=.1;b.lean=.4;a.move=1
  assert.ok(resolve(a,b,0,false,false)>0)
  b.duck=true
  assert.equal(resolve(a,b,0,false,false),0)
  a.move=2
  assert.ok(resolve(a,b,0,false,false)>0)
})
test('versus requires both ready and concludes after three bells',()=>{
  const m=match(true)
  for(let i=0;i<30;i++)m.step(1/60,[input(i===0?0:-1),input()])
  assert.equal(m.state.phase,'practice')
  for(let i=0;i<9100;i++)m.step(1/60,[input(),input(i===0?1:-1)])
  assert.equal(m.state.level,2)
  assert.equal(m.state.phase,'done')
  assert.equal(m.state.winner,-1)
})
test('hit stop releases while the referee counts',()=>{
  const m=match(true)
  m.start(false);m.f[1].hp=1
  for(let i=0;i<10;i++)m.step(1/60,[input(i?-1:3),input()])
  assert.ok(m.state.freeze>0)
  for(let i=0;i<60;i++)m.step(1/60,[input(),input()])
  assert.equal(m.state.phase,'down')
  assert.equal(m.state.freeze,0)
  assert.equal(m.f[1].hurt,0)
})
test('a Bag rematch waits for a punch, and can go back to the fight',()=>{
  const m=match(false,true)
  assert.deepEqual([m.state.bag,m.state.phase,m.state.left],[true,'practice',60])
  for(let i=0;i<60;i++)m.step(1/60,[input(i===30?0:-1)])
  assert.deepEqual([m.state.bag,m.state.phase],[true,'fight'])
  const n=match(false,true);n.box()
  assert.deepEqual([n.state.bag,n.state.phase,n.state.left],[false,'practice',45])
  for(let i=0;i<60;i++)n.step(1/60,[input(i===30?0:-1)])
  assert.deepEqual([n.state.bag,n.state.phase],[false,'fight'])
})
