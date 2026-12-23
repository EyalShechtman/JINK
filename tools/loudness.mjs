import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,renameSync,rmSync,statSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {randomUUID} from 'node:crypto'

function ffmpeg(args,input){
  const result=spawnSync('ffmpeg',['-hide_banner','-nostats',...args],{input,encoding:'utf8'})
  if(result.error)throw result.error
  if(result.status!==0)throw Error(result.stderr)
  return result.stderr
}

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const target=(i,tp)=>'loudnorm=I='+clamp(i,-70,-5)+':TP='+clamp(tp,-9,0)+':LRA=11'
function measure(source,pcm,prefix=''){
  const log=ffmpeg([...source,'-map','0:a:0','-af',prefix+target(-16,-1.5)+':print_format=json','-f','null','-'],pcm)
  const data=JSON.parse(log.slice(log.lastIndexOf('{'),log.lastIndexOf('}')+1))
  if(!Number.isFinite(+data.input_i))throw Error('No measurable audio. Leave silent loops untouched.')
  return data
}

// Feed recorder PCM directly to both passes. Existing clips decode their original AAC only once per pass.
export function normalize(video,output=video,pcm){
  const dir=process.env.PANE_SCRATCH_DIR||'.pane/scratch'
  mkdirSync(dir,{recursive:true})
  const temp=resolve(dir,'loudness-'+randomUUID()+'.mp4')
  const input=['-i',resolve(video)]
  const audio=pcm?['-f','s16le','-ar','44100','-ac','1','-i','-']:input
  const m=measure(audio,pcm)
  const measured=':measured_I='+clamp(m.input_i,-99,0)+':measured_TP='+clamp(m.input_tp,-99,99)+
    ':measured_LRA='+clamp(m.input_lra,0,99)+':measured_thresh='+clamp(m.input_thresh,-99,0)+
    ':offset='+clamp(m.target_offset,-99,99)+':linear=true'
  const compressor='acompressor=threshold=0.04:ratio=6:attack=0.2:release=90:detection=peak,'
  let intensity=-16,peak=-1.5,gain=0
  try{
    // Always encode from the original. Sparse transients can defeat loudnorm even on retry.
    for(let pass=0;pass<7;pass++){
      if(pass===2){
        console.log('Retrying with compression and a lookahead limiter')
        gain=-16-Number(measure(audio,pcm,compressor).input_i)
        peak=-3
      }
      const filter=pass<2?target(intensity,peak)+measured:
        compressor+'volume='+gain+'dB,alimiter=level=false:latency=true:limit='+clamp(10**(peak/20),0.0625,1)
      ffmpeg(['-y',...input,...(pcm?audio:[]),'-map','0:v:0','-map',pcm?'1:a:0':'0:a:0',
        '-c:v','copy','-af',filter,'-ar','48000','-c:a','aac','-b:a','160k','-movflags','+faststart',temp],pcm)
      const check=measure(['-i',temp])
      const error=-16-Number(check.input_i)
      console.log(output,check.input_i,'LUFS',check.input_tp,'dBTP',statSync(temp).size,'bytes')
      if(+check.input_tp<=-1.5&&Math.abs(error)<=.3){
        renameSync(temp,output)
        if(statSync(output).size>=12000000)console.warn('Over 12 MB. Increase --crf when recording.')
        return
      }
      if(pass<2)intensity+=error
      else{
        gain+=error
        // Raise the ceiling with the gain when the limiter is absorbing the correction.
        if(error>0)peak+=Math.min(error,Math.max(0,-2-Number(check.input_tp)))
      }
      if(+check.input_tp> -1.5)peak-=Number(check.input_tp)+1.7
    }
    throw Error('AAC missed the loudness target. Original left intact.')
  }finally{rmSync(temp,{force:true})}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const file=process.argv[2]
  if(process.argv.length!==3||!file||!existsSync(file))throw Error('Usage: node tools/loudness.mjs path/to/clip.mp4')
  normalize(file)
}
