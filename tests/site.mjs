import test from 'node:test'
import assert from 'node:assert/strict'
import {Season,winner,scoreText} from '../src/hub/night.ts'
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
    night.score([i?4:2])
  }
  assert.deepEqual(new Set(games.map(g=>g.slug)),night.used)
  assert.ok(night.over)
  assert.deepEqual(night.champions,[players[1]])
})
test('explicit seats take priority and shared rounds preserve ties',()=>{
  assert.deepEqual(winner(players,{winnerSeat:4,title:'Pip',score:1}),[4])
  assert.deepEqual(winner(players,{cooperative:true,title:'Pip wins',scores:{2:3,4:1},score:4}),[2,4])
  const night=new Season(3,players,games)
  night.score(winner(players,{title:'Draw',score:1,winnerSeats:[2,4]}))
  assert.deepEqual(night.champions,players)
})
test('empty rounds never award a win or name a champion',()=>{
  const season=new Season(1,players,games)
  season.score(winner(players,{title:'Pip',score:0,winnerSeat:2}))
  assert.deepEqual(season.champions,[])
})

test('a held seat can resume voting, an expired seat cannot stall a season',()=>{
  const [a,b]=players.map(p=>({...p,connected:true}))
  const night=new Season(3,[a,b],games)
  night.score([a.seat])
  const choices=night.deal()
  b.connected=false
  assert.equal(night.vote(a,0),undefined)
  assert.equal(night.resolve(),undefined)
  b.connected=true
  assert.equal(night.vote(b,0),choices[0])
  const next=night.deal()
  b.connected=false
  night.vote(a,0)
  assert.equal(night.expire(9),false)
  assert.ok(night.expire(b.seat))
  assert.equal(night.resolve(),next[0])
  assert.deepEqual(night.order(),[a])
  assert.equal(night.wins.get(a.seat),1)
  assert.equal(night.played,1)
})

test('only tied leaders score, even when another player is called Tie',()=>{
  const roster=[...players,{seat:7,name:'Tie'}]
  for(const result of [
    {score:100,title:'Tie game',scores:{2:100,4:100,7:0}},
    {score:97,title:'Tie',scores:{2:'3 shots',4:'3 shots',7:'7 shots'},winnerSeats:[2,4]},
    {score:100,title:'Tie',scores:{2:'100 pts',4:'100 pts',7:'0 pts'},winnerSeats:[2,4]}
  ]){
    const night=new Season(3,roster,games)
    const seats=winner(roster,result)
    assert.deepEqual(seats,[2,4])
    night.score(seats)
    assert.deepEqual([...night.wins.values()],[1,1,0])
  }
})

test('score rows use singular point units and preserve distances',()=>{
  assert.equal(scoreText(1),'1 pt')
  assert.equal(scoreText(1,'points'),'1 point')
  assert.equal(scoreText('1 pts'),'1 pt')
  assert.equal(scoreText(1,'cm'),'1 cm')
  assert.equal(scoreText(12),'12 pts')
})
