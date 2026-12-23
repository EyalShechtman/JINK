import test from 'node:test'
import assert from 'node:assert/strict'
import {Season,winner} from '../src/hub/night.ts'
const players=[{seat:2,name:'Pip'},{seat:4,name:'Bun'}]
const games=['a','b','c'].map(slug=>({slug,players:[1,2]}))
test('a season waits for all votes, ignores spectators and deals eligible games once',()=>{
  const night=new Season(3,players,[...games,{slug:'solo',players:[1,1]}])
  for(let i=0;i<3;i++){
    const options=night.deal()
    assert.equal(options.length,3-i)
    assert.equal(night.vote({seat:9},0),undefined)
    assert.equal(night.vote(players[1],9),undefined)
    assert.equal(night.vote(players[0],0),undefined)
    assert.equal(night.vote(players[1],0),options[0])
    night.score(i?4:2)
  }
  assert.deepEqual(new Set(games.map(g=>g.slug)),night.used)
  assert.ok(night.over)
  assert.deepEqual(night.champions,[players[1]])
})
test('explicit seats take priority and shared rounds preserve ties',()=>{
  assert.equal(winner(players,{winnerSeat:4,title:'Pip'}),4)
  assert.equal(winner(players,{title:'Pip wins'}),2)
  const night=new Season(3,players,games)
  night.score(winner(players,{title:'Draw'}))
  assert.deepEqual(night.champions,players)
})
test('empty rounds never award a win or name a champion',()=>{
  const season=new Season(1,players,games)
  season.score(winner(players,{title:'Pip',score:0,winnerSeat:2}))
  assert.deepEqual(season.champions,[])
})
