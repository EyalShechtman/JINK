import type {Meta} from '../sdk/types.ts'
export type Listing=Meta&{tool:string,mood:string,mode:string,goal:string,path:string}
const info:Record<string,[string,string,string,string]>={
  court:['Racket','Sport','Rally, local or online','Time your swing to return the ball.'],
  table:['Paddle','Sport','Solo, local or online','Beat your rival to five points.'],
  tilthouse:['House','Chill','Solo or split-screen race','Drop through all six floors before time runs out.'],
  hairpin:['Wheel','Fast','Mountain race','Catch the slide and straighten up to boost.'],
  lasttrain:['Blaster','Fast','Metro shootout','Stop the bags before they reach you.'],
  updraft:['Glider','Chill','City flight','Ride the rising air between towers.'],
  standoff:['Blaster','Party','Quick draw','Wait for the signal before firing.'],
  nightlanes:['Bowling ball','Sport','Ten-pin','Hook the ball into the pocket.'],
  skylinks:['Golf club','Sport','Rooftop golf','Reach the cup in the fewest strokes.'],
  kitearrow:['Bow','Chill','Festival shoot','Lead the kite into the wind.'],
  paperblade:['Sword','Fast','Blade duel','Match the angle and parry the counter.'],
  southpaw:['Glove','Sport','Boxing ladder','Slip the punch and answer in the opening.'],
  dustup:['Gamepad','Party','Truck brawl','Stay on the roof longer than your rivals.'],
  nightcatch:['Fishing rod','Chill','Pier fishing','Keep the line tight until your catch surfaces.'],
  insidejob:['Safe dial','Party','Vault challenge','Listen for the clicks that open the lock.']
}
export function listings(games:Meta[]):Listing[]{
  const court=games.find(g=>g.slug==='court')!
  const table:Meta={...court,slug:'table',poster:'/media/table.jpg',name:'Table Tennis',role:'paddle',pitch:'Short, quick rallies on a rooftop table.',colors:['#11bab0','#124e70'],steps:['Hold the phone upright','Make a short stroke']}
  const all=[...games,table]
  return ['court','southpaw','hairpin','lasttrain','nightlanes','skylinks','table','kitearrow','paperblade','nightcatch','updraft','dustup','standoff','insidejob','tilthouse',...all.map(g=>g.slug).filter(k=>!info[k])].flatMap(slug=>{
    const game=all.find(g=>g.slug===slug)
    if(!game)return []
    const [tool,mood,mode,goal]=info[slug]??[game.role,'Party',game.name,game.pitch]
    return [{...game,tool,mood,mode,goal,path:slug==='table'?'/court/?play=solo&sport=table':'/'+slug+'/'}]
  })
}
export function escape(s:string){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')}
export function staticPage(list:Listing[],g?:Listing){
  const links=list.filter(x=>x!==g).map(x=>'<a href="'+x.path+'">'+escape(x.name)+'</a>').join(' · ')
  return '<header><a href="/">Jink Motion Arcade</a></header>'+(g?
    '<h1>'+escape(g.name)+'</h1><p>'+escape(g.pitch)+'</p><p>Your phone is a '+escape(g.tool.toLowerCase())+'. '+g.players.join('–')+' players · '+g.minutes+' min · '+escape(g.mode)+'</p><h2>How to play</h2><ol>'+[...g.steps.slice(0,2),g.goal].map(s=>'<li>'+escape(s)+'</li>').join('')+'</ol><p>'+escape(g.keys)+'</p>':
    '<h1>Pick a game.</h1><p>Your phone becomes the controller. Choose a game, scan its code and play together in Jink City.</p>')+
    '<p><a href="/pad/">Join a room on your phone</a></p><h2>Games</h2>'+links
}
