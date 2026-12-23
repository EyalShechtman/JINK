import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync,existsSync} from 'node:fs'
import {rank} from '../src/games/standoff/rules.ts'
import {parseSync} from 'vite'
import {runInNewContext} from 'node:vm'

// Exercise the actual score expressions with non-consecutive seat numbers, without mounting WebGL.
test('every multiplayer finish supplies one result per controller seat',()=>{
  const players=[{seat:2},{seat:7}]
  const lanes=players.map((p,i)=>({p,level:i,hits:2,total:i+4,f:{score:33+i}}))
  const cars=[{rank:1,finish:82},{rank:2,s:500}]
  const fixture={clears:5,closest:3,players,lanes,cars,clock:String,solo:false,party:false,hands:[{wins:3},{wins:1}],
    bestTimes:[330,450],miss:9000,moves:[4,2],crew:[{score:3},{score:8}],scores:[100,110],
    planes:[{ring:1,points:400},{ring:1,points:300}],mode:1,duel:1,fighters:players.map(p=>({p,wins:1})),
    bows:players.map(p=>({p,score:20})),bag:false,vs:true,m:{cars:[{score:2},{score:3}],f:[{damage:2},{damage:3}]}}
  for(const slug of readdirSync('src/games')){
    const file='src/games/'+slug+'/index.ts'
    if(!existsSync(file))continue
    const source=readFileSync(file,'utf8')
    const {program,errors}=parseSync(file,source)
    assert.deepEqual(errors,[])
    let calls=0
    const bindings=new Map()
    function check(result,single=false){
      if(result.type==='ConditionalExpression'){
        // Spare challenge and daily pin are solo. The other branch is multiplayer.
        const solo=['nightlanes','skylinks'].includes(slug)
        check(result.alternate)
        check(result.consequent,solo)
        return
      }
      let expr=result.properties?.find(p=>p.key?.name==='scores')?.value
      if(expr?.type==='Identifier')expr=bindings.get(expr.name)
      assert.ok(expr,slug+' missing scores')
      const rows=runInNewContext('('+source.slice(expr.start,expr.end)+')',fixture)
      assert.deepEqual(Object.keys(rows),single?['2']:['2','7'],slug)
      if(slug==='updraft')assert.deepEqual(Object.values(rows),['1 ring · 400 pts','1 ring · 300 pts'])
      const evaluate=(node,ctx)=>runInNewContext('('+source.slice(node.start,node.end)+')',ctx)
      const field=name=>result.properties.find(p=>p.key?.name===name)?.value
      if(!single&&['kitearrow','nightlanes','skylinks','lasttrain','dustup','hairpin','nightcatch','tilthouse','updraft'].includes(slug)){
        assert.ok(field('winnerSeats'),slug+' must identify tied or shared winners')
        const players=[{seat:2},{seat:5},{seat:7}]
        const scores=[100,0,100]
        const game={players,scores,score:100,left:0,phase:3,
          bows:players.map((p,i)=>({p,score:scores[i]})),
          planes:scores.map(points=>({ring:1,points})),
          cars:[{rank:1},{rank:2},{rank:1}],
          m:{cars:scores.map((score,i)=>({score,i,points:score}))},
          lanes:players.map((p,i)=>({p,total:i===1?7:3,level:2,hits:i===1?2:1,f:{score:scores[i]}}))}
        game.winner={score:100,rank:1,...game.planes[0],...game.lanes[0]}
        game.f=game.winner.f
        if(slug==='skylinks'||slug==='dustup')game.best=evaluate(bindings.get('best'),game)
        if(slug==='dustup'||slug==='tilthouse')game.leaders=evaluate(bindings.get('leaders'),game)
        const tied=field('winnerSeats')
        const seats=()=>[...evaluate(tied.type==='Identifier'?bindings.get(tied.name):tied,game)]
        if(slug==='lasttrain'){
          assert.equal(evaluate(field('cooperative'),game),true)
          assert.deepEqual(seats(),[2,5,7])
          game.phase=2
          assert.deepEqual(seats(),[])
        }else assert.deepEqual(seats(),[2,7],slug)
      }
      if(slug==='standoff'){
        const {index}=rank([610,320].map((time,index)=>({time,index,rate:10})),false)
        assert.equal(evaluate(field('winnerSeat'),{players,winner:index}),7)
      }
      for(const value of Object.values(rows))assert.ok(Number.isFinite(value)||typeof value==='string'&&value.trim()&&!/undefined|NaN|Played/.test(value),slug)
    }
    function visit(node){
      if(!node||typeof node!=='object')return
      if(node.type==='VariableDeclarator')bindings.set(node.id.name,node.init)
      if(node.type==='CallExpression'&&node.callee.property?.name==='finish'&&node.callee.object?.name==='ctx'){
        calls++
        check(node.arguments[0])
      }
      Object.values(node).forEach(visit)
    }
    visit(program)
    assert.ok(calls,slug+' has no finish')
  }
})
