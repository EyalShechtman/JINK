import test from 'node:test'
import assert from 'node:assert/strict'
import {act,aim,stamp,inspector,defend,pose} from '../../src/games/lasttrain/rules.ts'
test('pointer slows without snapping and converges at any aspect',()=>{
 const p=inspector(),q=inspector()
 aim(p,.6,.4,[{x:.05,y:0,r:.2}],1.6);aim(q,.6,.4,[],1.6)
 assert.ok(p.x>0&&p.x<q.x)
 for(let i=0;i<30;i++)aim(p,.6,.4,[p],2)
 assert.ok(Math.abs(.6-p.x)<.00001)
})
test('shield tolerates wobble but expires, downed inspectors recover',()=>{
 const p=inspector()
 pose(p,.81,false,.03);pose(p,.55,false,.21)
 assert.ok(defend(p));pose(p,0,false,.12)
 for(let i=0;i<5;i++)defend(p)
 assert.equal(p.down,9);pose(p,0,false,9);assert.equal(p.hp,3)
})
test('a miss breaks the chain and head stamps pay double base',()=>{
 const p=inspector()
 stamp(p,true);stamp(p,true,true);stamp(p,false)
 assert.deepEqual([p.score,p.best,p.combo,p.ammo,p.hits,p.shots,p.critical],[330,2,0,5,2,3,1])
 assert.deepEqual([0,79,80,160,240,320].map(act),[0,0,1,2,3,3])
})
test('each six-piece formation passes through the playable field',async()=>{
 const {formation}=await import('../../src/games/lasttrain/rules.ts')
 for(let stage=0;stage<3;stage++)for(let slot=0;slot<6;slot++){
   const a=formation(stage,slot,3)
   assert.ok(Math.abs(a.x)<.8&&Math.abs(a.y)+a.r<.72)
 }
})
test('the vault opens before the slam and goes straight to the podium',async()=>{
 const {finale}=await import('../../src/games/lasttrain/rules.ts')
 assert.equal(finale(0).open,0)
 assert.equal(finale(.55).open,1)
 assert.deepEqual(finale(1.01),{open:0,slam:true,done:false})
 assert.ok(finale(2.1).done)
})
