import type {Listing} from './content'
import type {Player} from '../sdk/player'
import type {Result} from '../sdk'
export class Season {
  rounds:number
  roster:Player[]
  games:Listing[]
  wins=new Map<number,number>()
  votes=new Map<number,number>()
  choices:Listing[]=[]
  used=new Set<string>()
  played=0
  deadline=0
  vacant=new Set<number>()
  get present(){return this.roster.filter(p=>p.connected!==false)}
  get remaining(){return Math.max(0,Math.ceil((this.deadline-Date.now())/1000))}
  // Reservations keep wins, but only the phones still here take part in the ballot.
  reconnect(p:Player){
    if(!this.vacant.delete(p.seat))return
    this.roster.push(p)
    this.wins.set(p.seat,0)
  }
  constructor(rounds:number,roster:Player[],games:Listing[]){
    this.rounds=rounds;this.roster=roster
    this.games=games.filter(g=>g.players[0]<=roster.length&&g.players[1]>=roster.length)
    for(const p of roster)this.wins.set(p.seat,0)
  }
  deal(){
    this.votes.clear()
    this.deadline=0
    if(this.used.size===this.games.length)this.used.clear()
    const deck=this.games.filter(g=>!this.used.has(g.slug))
    this.choices=[]
    while(deck.length&&this.choices.length<3)this.choices.push(...deck.splice(Math.floor(Math.random()*deck.length),1))
    return this.choices
  }
  expire(seat:number){
    if(!this.wins.delete(seat))return false
    this.vacant.add(seat)
    this.roster=this.roster.filter(p=>p.seat!==seat)
    this.votes.delete(seat)
    return true
  }
  vote(p:Player,index:number){
    if(!this.present.includes(p)||!this.choices[index])return
    if(this.deadline&&!this.remaining)return this.resolve()
    this.deadline||=Date.now()+20000
    this.votes.set(p.seat,index)
    return this.resolve()
  }
  count(index:number){
    return this.present.filter(p=>this.votes.get(p.seat)===index).length
  }
  resolve(force=false){
    const active=this.present
    if(!this.choices.length||!active.length)return
    if(!force&&(!this.deadline||this.remaining)&&active.some(p=>!this.votes.has(p.seat)))return
    const totals=this.choices.map((_,i)=>this.count(i))
    const pick=this.choices[totals.indexOf(Math.max(...totals))]
    this.used.add(pick.slug)
    this.choices=[]
    return pick
  }
  score(winners:number[]){
    this.played++
    for(const [seat,n] of this.wins)if(winners.includes(seat))this.wins.set(seat,n+1)
  }
  order(){
    return this.present.sort((a,b)=>this.wins.get(b.seat)!-this.wins.get(a.seat)!)
  }
  get champions(){
    const rank=this.order()
    return rank.filter(p=>this.wins.get(p.seat)!>0&&this.wins.get(p.seat)===this.wins.get(rank[0].seat))
  }
  get over(){return this.played>=this.rounds}
}
export function scoreText(value:number|string,unit='pts'){
  if(typeof value==='string')return value==='1 pts'?'1 pt':value
  return value+' '+(value===1&&unit==='pts'?'pt':value===1&&unit==='points'?'point':unit)
}
export function winner(players:Player[],r:Result){
  if(r.score<=0)return []
  const seats=players.map(p=>p.seat)
  if(r.winnerSeats)return seats.filter(seat=>r.winnerSeats!.includes(seat))
  if(r.winnerSeat!==undefined)return seats.filter(seat=>seat===r.winnerSeat)
  if(r.cooperative||seats.length===1)return r.score>0?seats:[]
  // Only complete numeric high scores can be ranked without an explicit outcome.
  const scores=seats.map(seat=>r.scores?.[seat])
  if(!scores.every(v=>typeof v==='number'&&Number.isFinite(v)))return []
  const best=Math.max(...scores.map(Number))
  return best>0?seats.filter((_,i)=>scores[i]===best):[]
}
