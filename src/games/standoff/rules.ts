export const rules=['Draw at the bell','Wait for bell three','Red flag only','Hit the bottle']
export const rivals=[
  ['Pip the Polite','Mouse',1250,'Cough'],
  ['Doorstop Dot','Bear',1000,'Slam'],
  ['Whistle Kit','Cat',820,'Bird'],
  ['Copper Tail','Fox',680,'Chime'],
  ['Two Bells','Panda',575,'Double'],
  ['Quick Clover','Rabbit',490,'Echo']
] as const
export const foul=9001,miss=9000
export type Entry={index:number,time:number,rate:number}
export function rank(entries:Entry[],eliminate:boolean){
  const sorted=[...entries].sort((a,b)=>eliminate?b.time-a.time:a.time-b.time)
  const [a,b]=sorted
  const tolerance=Math.ceil(Math.max(a.rate,b.rate))
  return {index:Math.abs(a.time-b.time)<=tolerance?-1:a.index,tolerance}
}
export function offset(sent:number,arrived:number,echo:number){
  return {latency:arrived-sent,delta:echo-(sent+arrived)/2}
}
// Absolute elevation of the top edge, independent of yaw and roll.
export const elevation=(beta:number)=>Math.asin(Math.sin(beta*Math.PI/180))*180/Math.PI
export function holster(){
  let since=-1,left=-1,last=-1,interval=16.7,ready=false,armed=false,result=0,bell=0,level=-1
  function sample(angle:number,now:number){
    const gap=now-last
    if(last>=0&&gap>3&&gap<150)interval=interval*.8+gap*.2
    last=now
    if(angle<-49){
      if(since<0)since=now
      if(now-since>=260)ready=true
      left=-1
    }else if(angle>-36){
      since=-1;ready=false
      if(left<0)left=now
      if(armed&&!result&&left<bell&&now-left>=30)result=foul
    }
    if(Math.abs(angle)<28)level=now
  }
  return {sample,
    arm(at:number){armed=true;bell=at;if(!ready)result=foul},
    fire(now:number,correct=true){
      if(!armed||result)return
      if(now<bell||left>=0&&left<bell)result=foul
      else if(!correct)result=miss
      else if(level>=bell&&now-level<=Math.max(95,interval*2))result=Math.max(1,Math.round(now-bell))
    },
    get time(){return result},get ready(){return ready},get rate(){return Math.ceil(interval)}
  }
}
