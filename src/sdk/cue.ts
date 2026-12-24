// What a phone does with a vibration pattern [on, off, on, …] in milliseconds.
// iPhones cannot vibrate, so each pulse becomes a tone with the same rhythm.
export function cues(){
  let flashed=-Infinity
  return (pattern:number[],now:number,vibrates:boolean,border=true)=>{
    const longest=Math.max(0,...pattern.filter((_,i)=>i%2===0))
    // Pulses this short are texture under a grip or a drift, not news.
    if(longest<15)return {flash:false,tones:[]}
    // At most three flashes fit in any second, however fast the hits come.
    const flash=border&&now-flashed>=340
    if(flash)flashed=now
    let at=0
    const tones=vibrates?[]:pattern.flatMap((ms,i)=>{
      const start=at
      at+=ms
      // Longer pulses sound lower, like a heavier thump.
      return i%2||!ms?[]:[{at:start/1000,hz:Math.round(260-Math.min(140,ms*1.4)),duration:Math.max(.045,ms/1000)}]
    })
    return {flash,tones}
  }
}
