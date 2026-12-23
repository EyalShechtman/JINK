import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {normalize} from '../tools/loudness.mjs'

test('wide dynamics survive AAC normalization without changing the video',t=>{
  if(spawnSync('ffmpeg',['-version']).error?.code==='ENOENT')return t.skip('FFmpeg unavailable')
  const scratch=process.env.PANE_SCRATCH_DIR||'.pane/scratch'
  mkdirSync(scratch,{recursive:true})
  const dir=mkdtempSync(join(scratch,'loudness-test-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const video=join(dir,'picture.mp4'),clip=join(dir,'clip.mp4')
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=s=32x32:r=10:d=6','-c:v','mpeg4',video])
  // Five-millisecond bursts over a quiet tone used to drive the retry above -5 LUFS.
  const pcm=Buffer.alloc(6*44100*2)
  for(let i=0;i<pcm.length/2;i++){
    const amplitude=i%44100<250?32000:240
    pcm.writeInt16LE(Math.round(amplitude*Math.sin(i*2*Math.PI*997/44100)),i*2)
  }
  normalize(video,clip,pcm)
  const picture=file=>execFileSync('ffmpeg',['-v','error','-i',file,'-map','0:v','-c:v','copy','-f','data','-'])
  assert.deepEqual(picture(clip),picture(video))
  const result=spawnSync('ffmpeg',['-nostats','-i',clip,'-map','0:a','-af','loudnorm=print_format=json','-f','null','-'],{encoding:'utf8'})
  assert.equal(result.status,0,result.stderr)
  const stats=JSON.parse(result.stderr.slice(result.stderr.lastIndexOf('{'),result.stderr.lastIndexOf('}')+1))
  assert.ok(Math.abs(Number(stats.input_i)+16)<=0.3,stats.input_i)
  assert.ok(Number(stats.input_tp)<=-1.5,stats.input_tp)
})
