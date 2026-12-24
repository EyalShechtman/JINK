import test from 'node:test'
import assert from 'node:assert/strict'
import {cues} from '../src/sdk/cue.ts'
import {names,signature} from '../src/games/nightcatch/rules.ts'
test('tiny repeated pulses stay silent and dark without vibration',()=>{
  const cue=cues()
  for(const ms of [6,8,9,12])assert.deepEqual(cue([ms],1000,false),{flash:false,tones:[]})
})
test('never more than three flashes in any second',()=>{
  for(const gap of [16,90,170,250,333]){
    const cue=cues(),lit=[]
    for(let t=0;t<5000;t+=gap)if(cue([16,18,31],t,false).flash)lit.push(t)
    for(const t of lit)assert.ok(lit.filter(u=>u>=t&&u<=t+1000).length<=3)
    assert.ok(lit.length>=7)
  }
})
test('every fish bites with its own rhythm on a phone that cannot vibrate',()=>{
  const cue=cues(),heard=names.map((_,id)=>JSON.stringify(cue(signature(id),id*1000,false).tones))
  assert.equal(new Set(heard).size,names.length)
  assert.deepEqual(cue([20,28,38],1e6,false).tones.map(t=>t.at),[0,.048])
  assert.deepEqual(cue([20,28,38],2e6,true).tones,[])
})
test('a phone answering its own touch never lights the border',()=>{
  const cue=cues()
  assert.equal(cue([40],1000,false,false).flash,false)
  assert.equal(cue([40],1001,false).flash,true)
})
