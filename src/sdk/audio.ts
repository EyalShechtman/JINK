let context:AudioContext|undefined
export function unlock(){
  context??=new AudioContext({latencyHint:'interactive'})
  void context.resume()
}
export function mixer(){
  const params=new URLSearchParams(location.search)
  const duration=Math.min(300,Math.max(1,Number(params.get('seconds'))||12))
  const offline=params.has('capture')?new OfflineAudioContext(1,Math.ceil(44100*duration),44100):undefined
  const ctx=offline??(context??=new AudioContext())
  let elapsed=0
  const time=()=>offline?elapsed:ctx.currentTime
  const bus=()=>{const g=ctx.createGain();g.connect(ctx.destination);return g}
  const fx=bus(),music=bus()
  const loops:OscillatorNode[]=[]
  let notes=[48,55,60,63,67],tempo=108,level=.3,beat=0,next=0
  function tone(hz:number,duration=.13,gain=.1,end=hz,type:OscillatorType='sine',out=fx){
    const play=(ac:BaseAudioContext,t:number,target:AudioNode)=>{
      const o=ac.createOscillator(),g=ac.createGain()
      o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
      o.connect(g).connect(target);o.start(t);o.stop(t+duration+.01)
    }
    if(offline||ctx.state==='running')play(ctx,time(),out)
  }
  function duck(){
    const t=time()
    music.gain.cancelScheduledValues(t);music.gain.setValueAtTime(.2,t);music.gain.linearRampToValueAtTime(1,t+.45)
  }
  return {context:ctx,time,fx,music,tone,duck,
    sting(){
      const t=time()
      for(const [i,hz] of [392,523,659,784,1046].entries()){
        const o=ctx.createOscillator(),g=ctx.createGain(),at=t+i*.09
        o.type='triangle';o.frequency.value=hz
        g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(.13,at+.012)
        g.gain.exponentialRampToValueAtTime(.001,at+.5)
        o.connect(g).connect(ctx.destination);o.start(at);o.stop(at+.52)
      }
    },
    hit(power=1){tone(190,.13,.18*power,54);tone(740,.067,.07*power,216,'triangle');duck()},
    loop(){
      const o=ctx.createOscillator(),g=ctx.createGain()
      loops.push(o);o.type='triangle';g.gain.value=0;o.connect(g).connect(fx);o.start(time())
      return (hz:number,volume:number)=>{
        o.frequency.setTargetAtTime(hz,time(),.025)
        g.gain.setTargetAtTime(volume,time(),.03)
      }
    },
    theme(midi:number[],bpm=108){notes=midi;tempo=bpm},
    intensity(v:number){level=v},
    async soundtrack(seconds:number){
      if(!offline)throw Error('Enable capture to render the mix')
      const pcm=(await offline.startRendering()).getChannelData(0).subarray(0,Math.ceil(44100*seconds))
      const bytes=new Uint8Array(Int16Array.from(pcm,v=>Math.max(-1,Math.min(1,2*v))*32767).buffer)
      let data=''
      for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192))
      return btoa(data)
    },
    step(dt:number){
      elapsed+=dt
      if((next-=dt)>0)return
      next+=30/tempo
      if(beat%2===0||level>.55){
        const freq=440*2**((notes[(beat*3)%notes.length]-69)/12)
        tone(freq,.26,.034*level,freq,'triangle',music)
      }
      if(beat++%4===0)tone(105,.17,.07*level,48,'sine',music)
    },
    pause(paused:boolean){music.gain.cancelScheduledValues(ctx.currentTime);fx.gain.value=music.gain.value=paused?0:1},
    dispose(){loops.forEach(o=>o.stop(time()));if(!offline){fx.disconnect();music.disconnect()}}
  }
}
