let context:AudioContext|undefined
export function unlock(){
  context??=new AudioContext({latencyHint:'interactive'})
  void context.resume()
}
export function mixer(){
  const ctx=context??=new AudioContext()
  const bus=()=>{const g=ctx.createGain();g.connect(ctx.destination);return g}
  const fx=bus(),music=bus()
  const loops:OscillatorNode[]=[]
  let notes=[48,55,60,63,67],tempo=108,level=.3,beat=0,next=0
  function tone(hz:number,duration=.13,gain=.1,end=hz,type:OscillatorType='sine',out=fx){
    if(ctx.state!=='running')return
    const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
    o.type=type;o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(end,t+duration)
    g.gain.value=0;g.gain.linearRampToValueAtTime(gain,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    o.connect(g).connect(out);o.start();o.stop(t+duration+.01)
  }
  function duck(){
    const t=ctx.currentTime
    music.gain.cancelScheduledValues(t);music.gain.setValueAtTime(.2,t);music.gain.linearRampToValueAtTime(1,t+.45)
  }
  return {fx,music,tone,duck,
    hit(power=1){tone(190,.13,.18*power,54);tone(740,.067,.07*power,216,'triangle');duck()},
    loop(){
      const o=ctx.createOscillator(),g=ctx.createGain()
      loops.push(o);o.type='triangle';g.gain.value=0;o.connect(g).connect(fx);o.start()
      return (hz:number,volume:number)=>{
        o.frequency.setTargetAtTime(hz,ctx.currentTime,.025)
        g.gain.setTargetAtTime(volume,ctx.currentTime,.03)
      }
    },
    theme(midi:number[],bpm=108){notes=midi;tempo=bpm},
    intensity(v:number){level=v},
    step(dt:number){
      if((next-=dt)>0)return
      next+=30/tempo
      if(beat%2===0||level>.55){
        const freq=440*2**((notes[(beat*3)%notes.length]-69)/12)
        tone(freq,.26,.034*level,freq,'triangle',music)
      }
      if(beat++%4===0)tone(105,.17,.07*level,48,'sine',music)
    },
    pause(paused:boolean){fx.gain.value=music.gain.value=paused?0:1},
    dispose(){loops.forEach(o=>o.stop());fx.disconnect();music.disconnect()}
  }
}
