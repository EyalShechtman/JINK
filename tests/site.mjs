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

function startNight(){
  const [a,b]=players.map(p=>({...p,connected:true}))
  const night=new Season(3,[a,b],games)
  const choices=night.deal()
  return {night,a,b,choices}
}

test('a ballot closes immediately for the one remaining voter',()=>{
  const {night,a,b,choices}=startNight()
  assert.equal(night.vote(a,1),undefined)
  b.connected=false
  assert.equal(night.resolve(),choices[1])
  assert.deepEqual(night.present,[a])
})

test('a disconnected vote stops counting and the host can choose Next without any votes',()=>{
  const {night,a,b,choices}=startNight()
  night.vote(b,2)
  b.connected=false
  assert.equal(night.count(2),0)
  assert.equal(night.vote(b,0),undefined)
  assert.equal(night.resolve(true),choices[0])
  const next=night.deal()
  assert.equal(night.resolve(true),next[0])
  a.connected=false
  night.deal()
  assert.equal(night.resolve(true),undefined)
})

test('20 seconds from first vote, changes do not restart the clock',t=>{
  let now=1000
  t.mock.method(Date,'now',()=>now)
  const {night,a,choices}=startNight()
  assert.equal(night.deadline,0)
  night.vote(a,1)
  assert.equal(night.remaining,20)
  now+=19000
  night.vote(a,2)
  assert.equal(night.remaining,1)
  assert.equal(night.resolve(),undefined)
  now+=1000
  assert.equal(night.resolve(),choices[2])
  night.deal()
  assert.equal(night.deadline,0)
})

test('mid-game departure permits a fresh ballot without scoring the interrupted game',()=>{
  const {night,a,b}=startNight()
  night.score([a.seat])
  night.resolve(true)
  const playing=night.present
  b.connected=false
  const next=night.deal()
  assert.equal(night.vote(a,0),next[0])
  assert.deepEqual(playing,[a,b])
  assert.deepEqual(night.present,[a])
  assert.equal(night.played,1)
  assert.equal(night.wins.get(a.seat),1)
})

test('a podium departure preserves wins on resume, but an expired seat starts over',()=>{
  const {night,a,b}=startNight()
  night.score([b.seat])
  b.connected=false
  assert.deepEqual(night.order(),[a])
  night.deal()
  b.connected=true
  night.reconnect(b)
  assert.equal(night.wins.get(b.seat),1)
  night.vote(b,2)
  assert.ok(night.expire(b.seat))
  assert.equal(night.expire(b.seat),false)
  b.name='New'
  night.reconnect(b)
  assert.equal(night.wins.get(b.seat),0)
  assert.equal(night.count(2),0)
  assert.deepEqual(night.present,[a,b])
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
test('season credits only data-backed seats regardless of display names or title',()=>{
  const roster=['Draw','🎯','Tie'].map((name,i)=>({seat:i+1,name}))
  const night=new Season(5,roster,[])
  for(const [result,expected] of [
    [{title:'Tie game',scores:{1:100,2:100,3:0}},[1,2]],
    [{title:'Draw',score:3,scores:{1:3,2:3,3:3}},[1,2,3]],
    [{title:'🎯 wins',score:0,scores:{1:0,2:0,3:0},winnerSeats:[1,2,3]},[]],
    [{title:'Tie',cooperative:true,score:42,scores:{1:40,2:0,3:2}},[1,2,3]],
    [{title:'Draw',cooperative:true,score:42,winnerSeats:[]},[]]
  ]){
    const seats=winner(roster,result)
    assert.deepEqual(seats,expected)
    night.score(seats)
  }
  assert.deepEqual([...night.wins.values()],[3,3,2])
  assert.deepEqual(night.champions,roster.slice(0,2))
  for(const result of [{score:0,cooperative:true},{score:2,winnerSeat:-1},{score:3,scores:{1:3,2:1}},
    {score:1,scores:{1:'3 s',2:'2 s',3:'1 s'}},{score:2,scores:{1:2,2:Infinity,3:2}}])
    assert.deepEqual(winner(roster,result),[])
})
