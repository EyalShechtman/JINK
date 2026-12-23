import assert from 'node:assert/strict'
import test from 'node:test'
import {plane,fly,journey,rings,boxes,landing,letters,thermals} from '../../src/games/updraft/physics.ts'
const level={bank:0,nose:0,tuck:false,flap:false}
test('diving trades height for speed and cannot create energy',()=>{
  const energy=p=>p.v**2/2+9.81*p.y
  for(const hz of [30,60,120]){
    const f=plane(),e=energy(f)
    for(let i=0;i<hz;i++)fly(f,{...level,tuck:true},1/hz)
    assert.ok(f.y<35&&f.v>20&&energy(f)<e)
    const low=f.y
    for(let i=0;i<hz;i++)fly(f,{...level,nose:.5},1/hz)
    assert.ok(f.y>low&&energy(f)<e)
  }
})
test('flap cooldown and bank',()=>{
  const p=plane()
  fly(p,{...level,flap:true,bank:.6},1/60)
  const speed=p.v
  fly(p,{...level,flap:true},1/60)
  assert.ok(p.heading>0&&speed>19&&p.v<speed+.1)
})
test('ring order and finish',()=>{
  const p=plane()
  Object.assign(p,rings[2]);journey(p,level,1/60,1,1);assert.equal(p.ring,0)
  for(const r of rings){Object.assign(p,r);journey(p,level,1/60,1,25)}
  assert.equal(p.done,25)
})
test('free route, unique letters and rooftop bonus',()=>{
  const p=plane()
  for(const a of [...letters,...letters,...boxes.slice().reverse(),...boxes,landing]){
    Object.assign(p,a);journey(p,level,1/60,0,121)
  }
  assert.equal(p.mail,boxes.length);assert.equal(p.gold,letters.length);assert.ok(p.landed)
})
test('thermals, stall and wall skimming',()=>{
  const p=plane()
  Object.assign(p,thermals[0],{y:23})
  journey(p,level,1/60,0,1);assert.ok(p.vertical>5)
  p.v=6;fly(p,{...level,nose:.6},1/60);assert.ok(p.stall&&p.vertical<0)
  p.y=3;p.v=20;journey(p,level,1/60,0,2);assert.ok(p.whoosh>1)
})
