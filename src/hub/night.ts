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
  constructor(rounds:number,roster:Player[],games:Listing[]){
    this.rounds=rounds;this.roster=roster
    this.games=games.filter(g=>g.players[0]<=roster.length&&g.players[1]>=roster.length)
    for(const p of roster)this.wins.set(p.seat,0)
  }
  deal(){
    this.votes.clear()
    if(this.used.size===this.games.length)this.used.clear()
    const deck=this.games.filter(g=>!this.used.has(g.slug))
    this.choices=[]
    while(deck.length&&this.choices.length<3)this.choices.push(...deck.splice(Math.floor(Math.random()*deck.length),1))
    return this.choices
  }
  expire(seat:number){
    if(!this.wins.delete(seat))return false
    this.roster=this.roster.filter(p=>p.seat!==seat)
    this.votes.delete(seat)
    return true
  }
  vote(p:Player,index:number){
    if(!this.roster.includes(p)||!this.choices[index])return
    this.votes.set(p.seat,index)
    return this.resolve()
  }
  resolve(){
    if(!this.choices.length||!this.roster.length||!this.roster.every(x=>x.connected!==false&&this.votes.has(x.seat)))return
    const totals=this.choices.map((_,i)=>[...this.votes.values()].filter(x=>x===i).length)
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
    return this.roster.slice().sort((a,b)=>this.wins.get(b.seat)!-this.wins.get(a.seat)!)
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
  if(r.winnerSeats)return r.winnerSeats
  if(r.winnerSeat!==undefined)return [r.winnerSeat]
  // Legacy numeric results use high score. Team results and formatted units are never parsed.
  if(!r.cooperative&&players.every(p=>typeof r.scores?.[p.seat]==='number')){
    const best=Math.max(...players.map(p=>Number(r.scores![p.seat])))
    if(best<=0)return []
    return players.filter(p=>r.scores![p.seat]===best).map(p=>p.seat)
  }
  return players.map(p=>p.seat)
}
export function card(season:Season,el:HTMLElement){
  const c=document.createElement('canvas')
  c.width=1200;c.height=750
  const g=c.getContext('2d')!
  g.fillStyle='#211d43';g.fillRect(0,0,1200,750)
  g.textAlign='center'
  g.fillStyle='#ffcd46';g.font='54px "Lilita One"'
  g.fillText('JINK   /   GAME NIGHT',600,94)
  g.fillStyle='#fff3dc';g.font='92px "Lilita One"'
  g.fillText(season.champions.map(p=>p.name).join(' + '),600,212,1100)
  const rendered=el.querySelector<HTMLCanvasElement>('#podium canvas')
  if(rendered){
    const w=Math.min(1160,390*rendered.width/rendered.height),h=w*rendered.height/rendered.width
    g.drawImage(rendered,600-w/2,425-h/2,w,h)
  }
  g.fillStyle='#ffcd46';g.font='56px "Lilita One"'
  g.fillText('Champion'+(season.champions.length>1?'s':'')+'   ·   '+season.rounds+' rounds',600,680)
  const a=document.createElement('a')
  a.href=c.toDataURL('image/png')
  a.download='jink-game-night.png'
  a.click()
}
