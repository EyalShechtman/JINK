Phone faces: ready
# Writing a Jink game

Read `src/games/tilthouse/{index,house,physics}.ts` together. Keep rules pure, put art in a separate module and use the entry point for input, sound and presentation.

## Registration and lifecycle

1. Own `src/games/<slug>/`. Update the existing default export in `meta.ts` with real help, colors and media paths. Keep it data only. Use six-digit hex colors. The build reads it with Node 24. The first color is the accent, the second the background.
2. Add `index.ts` with a named `mount` export. The host discovers it by glob. The game loads on Play. The build emits `dist/<slug>/index.html` with social metadata. Court has its own HTML and racket pairing.
3. Add `play.script.mjs` and `tests/games/<slug>.test.mjs`. Node can import pure TypeScript with explicit .ts extensions and erasable syntax.

```ts
import * as T from 'three'
import type {Context, Game} from '../../sdk'

export function mount(ctx:Context):Game {
  const {screen,players,keyboard,ui,audio}=ctx
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.1,150)
  scene.background=ctx.art.sky()
  scene.add(new T.HemisphereLight(0xfff5dd,0x675291,2))
  camera.position.set(0,2,7)
  const p=players[0], pet=ctx.art.cast(scene,p.animal,p.color)
  const score=ui.label('0',10,8,5)
  let points=0
  p.layout({slug:ctx.meta.slug,modes:['tilt'],status:'Ready',
    controls:[{kind:'button',id:'jump',label:'Jump'},
              {kind:'button',id:'pauseGame',label:'Pause'}]})
  return {
    step(dt){
      const steer=p.seat?p.input.roll:keyboard.axis('ArrowLeft','ArrowRight')*.45
      pet.root.position.x+=steer*dt*4
      pet.pose(ctx.now(),p.buttons.jump?.down||keyboard.keys.has('Space')?'cheer':'idle')
      for(const e of p.events)if(e.type==='control'&&e.id==='jump'&&e.down){
        score.textContent=String(++points)
        p.haptic(20)
        audio.hit(.6)
      }
      if(ctx.now()>=30)ctx.finish({title:'Time up',score:points,stat:points+' jumps'})
    },
    render(){screen.draw(scene,camera)},
    pause(){},resume(){},dispose(){}
  }
}
```

This sketch illustrates one player. Build a real practice moment and loop over all `ctx.players` for a shared world or independent lanes. Use `p.seat` for stable identity, the array index for viewports. A replacement phone reuses the Player. Read `p.name` when drawing. For cached labels use `p.addEventListener('change', refreshLabel, {signal:ctx.signal})`. The SDK redraws a paused game after those listeners run. The host takes connected phones up to the manifest limit. Extra phones watch. Seat zero is keyboard try-it mode. Implement your own CPU and turn rules.

- The host owns the lobby, QR, chips, Escape/pause, disconnect overlay, results and rematch. Rematch mounts a fresh instance. `ctx.finish({title,stat,score})` ends the round. Higher scores win. Include `winnerSeat` for one winner, `winnerSeats` for all tied winners, or `cooperative:true` for a shared result. Supply `scores` keyed by seat and `unit` for numeric values. The podium and Game Night ignore names in titles. `ctx.best()` reads the saved best. Keep player-provided text out of HTML.
- `step(dt)` runs at 60 Hz, seconds throughout. `ctx.now()` starts at zero and freezes during pause. `ctx.random()` is seeded with 42 by default or the URL seed. Use it instead of Math.random. Keep state mutation in step. Render may run zero or several times per step. `render(alpha)` can interpolate previous and current state.
- `ctx.keyboard.keys` holds KeyboardEvent.code strings. `axis(negative,positive)` returns −1, 0 or 1. Mouse x/y run from −1 top left to +1 bottom right, with `mouse.down`. Use `ctx.signal` on extra listeners. Prefer simulation time to timers.
- The simulation stops on phone loss. A reconnect within 60 seconds restores the seat and last layout. Resume uses the host button or phone. Host reload restores the room and returns to the lobby. It does not restore a match. Court keeps the arcade room alive but uses a separate QR for the racket.
- Game Night counts connected voters only. After the first vote, the host can wait up to 20 seconds or choose Next. The first tied option wins. Next with no votes selects the first option. If a player disconnects mid-game, Resume waits for them. Next reopens voting for the same round without changing wins. Seat expiry does this automatically. Rejoining during the reservation restores wins. A replacement starts with zero. A player returning to an already running round can join the next ballot.

## Phone contract

See `src/sdk/types.ts`, `player.ts`, `motion.ts` and `remote/protocol.js`. Send a full layout on mount and when instructions change. Do not send it per frame. Status and private text can change without rebuilding controls.

```ts
p.layout({slug:ctx.meta.slug,landscape:true,color:'#ffbc40',icon:'P1',
  modes:['wheel','jolt'],gesture:'Turn into the bend',status:'Lap 2',private:'Boost ready',
  controls:[{id:'stop',kind:'button',label:'Brake'},
            {id:'gas',kind:'trigger',label:'Go'}]})
p.sound(660,.16)
p.haptic([18,36,22])
```

- Player fields are name, animal, color, seat, connected, input, buttons and events. `p.input` holds the latest values. Read only requested modes. `p.events` contains reliable control and stroke events for this step, then clears. Repeated analog movement also produces down events. Track edges for analog actions.
- `p.buttons[id]` is initially absent. Read `?.down`, x and y. Stick and d-pad use +right and +down. A slider uses x. A trigger uses y from 0 at bottom to 1 at top. A pull-string increases from 0 at top to 1 at bottom. Touch dial gives x/y, pass them to `circle()` from sdk/motion.ts for turns. Button and hold report down/up. Each control owns one pointer. The pad rotates by CSS when landscape is requested under portrait lock.
- IDs start with a letter, then letters, numbers, underscore or hyphen, max 24 characters. Reserve start, select, again, home, substitute and pauseGame. Use pauseGame to invoke host pause. Up to ten controls. Keep labels short. Layout fields are limited to 120 characters and a whole message to 4096 bytes. Phone sounds use 20–8000 Hz for up to two seconds. Haptics take up to nine alternating pulse/gap durations, each 0–500 ms.
- The phone requests sensor access once per page from Connect. Recentre resets the reference to the next sample. Missing sensors reveal a touch field. Always give a usable action button if your design relies on timing. A new slug resets calibration. Changing modes alone preserves it.
- Motion is sequenced and lossy, normally direct over unordered WebRTC. The relay fallback sends at most about 31 Hz. Actions, layouts and effects use ordered, acknowledged WebSocket messages. Never count motion frames as time. Add `?debug` to see relay round-trip time and direct peer count. No raw samples on the party relay.

| Mode | Values |
| --- | --- |
| tilt | roll and pitch in radians relative to the calibrated gravity projection, clamped ±1. Right edge down gives positive roll. Top edge up gives positive pitch. |
| wheel | wheel ±1, clockwise positive, dead zone about 2 degrees, full around 80 degrees. |
| pointer | x/y normalized ±1, right/down positive. Aim at the center and recentre. One Euro smoothing and slow small-angle yaw correction at rest. |
| orientation | q as [x,y,z,w] in calibrated device space. Use quaternion.fromArray and multiply by your prop grip offset. |
| swing, flick | live wind 0–1 and spin ±1. Stroke events have type, onset in phone milliseconds, duration in ms, peak activity (max of acceleration in m/s² and angular speed in degrees/s divided by 33), adaptive power 0–1, spin and direction [right,top,out of glass] in the screen frame. Direction is [0,0,0] when the phone only turned or shook without a clear push. Acceleration is corrected on iPhones, which report it reversed. Wind-up, hit and follow-through make one event. The next needs a brief lull or 450 ms, and moves far weaker than the last few are skipped for about two seconds. Flick selects short strokes under 270 ms. Requesting both can deliver both. |
| dial | accumulated clockwise radians in dial, signed detent index at 24 per turn. |
| steady, jolt, shake | matching scalar 0–1. Steady is high at rest, jolt is instantaneous, shake is smoothed. |
| reelCircle | reel in signed turns of the tilt vector. Clockwise positive. |

## Graphics and sound

- Use `ctx.screen.draw(scene,camera,i,count)` for each viewport. Perspective aspect is set automatically. Orthographic cameras can query `screen.view(i,count)` first. A shared WebGLRenderer lives in `screen.gl`. Set toneMapping and exposure there. Optional `screen.post({bloom:.18,outline:.15,vignette:.2})` adds one five-tap pass per viewport. Default is off. Profile with it on.
- `const rig=ctx.cameraRig(camera)`, then `rig.cut(position)`, `rig.follow(position,target,dt,7)`, `rig.shake(.12)`. Respect ctx.reduced for extra motion.
- `const b=new ctx.art.Batch()`, then `b.box(0xff5028,x,y,z,w,h,d,.08)`, `b.oval(color,x,y,z,rx,ry,rz)`, `b.rod(color,r,[x,y,z],[u,v,w])`, `b.build(parent,cast,receive)`. Bake parts sharing a transform. Build resets the batch. Color numbers are sRGB. Use texture(w,h,draw), sky(top,bottom), skyline(), water(scene), contactMap() from ctx.art.
- Cast supports Fox, Rabbit, Bear, Cat, Mouse, Panda. Root faces +Z. Add props to pet.grips[0 or 1]. Call pet.pose(seconds, action, lookX, lookY) each step. Look angles in radians. Actions are idle, cheer, sulk and swing.
- `const bits=ctx.art.pool(parent,ctx.random,128)`. Call bits.burst(point,count,color,speed) and bits.step(dt,gravity). Small frequent bursts make trails. Add a hemisphere fill and a directional key. Fit the shadow camera. Keep split shadows small.
- `ctx.math` has tween(a,b,t), spring(initial) returning a function of goal, dt and Hz, sphereBox, sphereCapsule and sweep(sphere,delta,boxOrSphere) returning first travel fraction or Infinity. Box sweep expands the AABB, so refine rounded corners where it matters.
- `ctx.audio.theme([48,55,60,64,67],112)` sets MIDI notes and tempo. intensity(0…1) changes density. tone(hz,seconds,gain,endHz,wave) creates a chirp. hit(power) layers a thump and click and ducks music. loop() returns an update function of Hz and gain for rolling or engines. Buses are fx and music. TV audio may need a local tap to unlock.
- `ctx.ui.label(text,xPercent,yPercent,sizeVmin)` returns a DOM node. Use pop, banner and countdown for brief cues. `ctx.ui.root` is the stage. Lilita One uses var(--title), body uses Nunito. The host and pad render gesture(slug,caption) from sdk/catalog.ts. Aim for 3 vmin or larger and check the HUD in split view.
- The host disposes drawn scenes, the audio buses and the stage on exit. Dispose removed subtrees with `disposeTree` from the SDK. Clean up extra render targets, listeners, animation handles and detached assets yourself. Never dispose the shared renderer.

## Real-page harness

Run Node 24. Use your assigned port and the GPU lock from the design bible for check and video. Use --dev while builders share dist. A production run needs a fresh build.

```sh
npm test
npm run build
node tools/play.mjs shot tilthouse --port 4300 --phones 2 --dev
node tools/play.mjs check tilthouse --port 4300 --phones 4 --hub
node tools/play.mjs shot tilthouse --phones 0 --width 1920 --height 1080
node tools/play.mjs video tilthouse --port 4300 --frames 360 --width 1280 --height 720
```

Chromium comes from the Mac Playwright cache or CHROMIUM. Video needs ffmpeg. Output is under $PANE_SCRATCH_DIR/<slug> or .pane/scratch/<slug>. Override the parent with --out. Never publish the lobby QR capture.

The harness starts the site and relay, pairs separate phone contexts, captures lobby and presses Play. Phone 2 types the code. Others use the QR URL. With zero phones it starts keyboard mode. Add --no-sensors for touch fallback, --iphone to send acceleration with the sign iPhones use, or --hub to aim and select a game with the first phone. check also measures 120 animation frames, checks browser errors and compares GL resource counts across three remounts. This is a smoke test. Assert actual game behavior yourself.

```js
// play.script.mjs, entered after mount
export default async function play({host,phones,n,shot,sample,tap,wait,pair,touch}){
  await shot('tutorial')
  if(n){
    await sample(0,{gamma:18,beta:-8})
    await host.waitForFunction(()=>window.arcade.session.ctx.players[0].input.roll>.1)
    await tap(0,'brake')
  }else await host.keyboard.down('ArrowRight')
  await wait(450)
  await shot('roll')
}
```

- host and phones are Playwright pages. sample(i,{alpha,beta,gamma,a,g}) dispatches browser orientation and motion events. Angles in degrees persist at about 60 Hz. Send acceleration and angular rate triples repeatedly for sustained motion. Allow a neutral sample after calibration.
- `touch(i,id,x,y,phase,pointerId)` dispatches pointer events in fractional screen bounds. Use pointerdown, pointermove and pointerup. `tap(i,id)` uses a real touchscreen tap. `pair(i,true)` reloads a pad and reconnects. Resume after the disconnect overlay.
- Harness pages expose window.arcade.session with ctx, game, advance(dt,render=true). Expose your own read-only probes on the returned game. `--capture` disables real time. `await advance(frames)` steps explicitly. For lengthy simulations call session.advance(seconds,false) in the page.
- video calls a named async frame(api,frameNumber) export before each 1/60 s step, starting at zero. Synchronize inputs with observed state before returning. The capture clock is deterministic. Browser events and network delivery still run in wall time. play.mp4 includes offline SDK tone events and music. loop.mp4 is silent. Loops and custom nodes share the offline graph. Create them with ctx.audio.context, connect to ctx.audio.fx or music and schedule with ctx.audio.time(), including start and stop. In capture mode currentTime stays at zero until rendering, so automate AudioParams with setValueAtTime instead of assigning .value each frame. Keep captures under five minutes.
- Test keyboard, sensor loss, portrait lock, results, rematch and navigation. Simulated traces cannot establish hardware feel. Keep each game under 120 kB gzipped beyond the shared kit. Inspect real screenshots, especially text over bright geometry.

## Phone faces

Add `src/games/<slug>/pad.ts`. The phone lazy-loads it for gameplay. Import **types** from ../../sdk/face. Avoid runtime imports from the SDK barrel or Three on mobile. See tilthouse/pad.ts.

```ts
import type {FaceAPI,Face} from '../../sdk/face'
export function face(a:FaceAPI):Face {
  const motor=a.loop('triangle')
  let rpm=0,was=false
  return {
    event(state){rpm=Number(state.rpm)||0},
    frame(dt){
      const {ctx:c,width:w,height:h}=a
      c.clearRect(0,0,w,h)
      c.translate(w/2,h/2)
      c.rotate(-a.motion.wheel*1.36)
      c.strokeStyle=a.color;c.lineWidth=12
      c.beginPath();c.arc(0,0,h*.31,0,Math.PI*2);c.stroke()
      c.fillStyle='#ffce49';c.fillRect(-6,-h*.31,12,28)
      motor(65+rpm*.025,.025)
      a.zone('horn',w*.4,h*.36,w*.2,h*.28)
      const down=!!a.buttons.horn?.down
      if(down&&!was){a.tone(330);a.haptic(15);a.send('beep',true)}
      was=down
    },
    layout(l){}, dispose(){}
  }
}
```

- Set `p.layout({slug:ctx.meta.slug,modes:['wheel'],landscape:true,bare:true,controls:[]})` for a fully drawn face. bare hides the header, status, gesture and footer. Provide your own recentre zone calling a.recentre() in that case. Use a.zone('pauseGame',x,y,w,h) for pause. Do not duplicate a zone in controls. Non-bare keeps the stock controls over the canvas. Face lifecycle ends on slug change, lobby, pause, results or sensor fallback.
- Canvas dimensions, safe.{top,right,bottom,left} and zone rectangles use **logical CSS pixels**, already rotated for landscape lock. DPR transform and save/restore are automatic. a.motion and a.buttons are local, before network delivery. Also available are a.animal, a.color, a.reduced, a.dpr and a.canvas.
- Controls allow optional region (center, left, right, top, bottom, top-left, top-right, bottom-left, bottom-right), width and height in percentages 1–100 and hidden:true for transparent hit areas. For free placement a.zone registers a transparent stick control, updated in place. Read local buttons or normal host p.buttons and p.events.
- `p.face({rpm:3400})` delivers reliable state through event(state). Send changes, at most 10 Hz. Up to 24 flat fields. Values are numbers within ±1e9, booleans or strings up to 120 chars. Same ID rules as controls. `a.send('beep',true)` delivers to **p.custom** as {type:'custom',id,value} for one simulation step. Use it for discrete actions.
- a.tone(hz,seconds,gain,endHz), a.noise(seconds,gain), a.loop(wave) returning (hz,gain)=>void, a.haptic(msOrPattern). All loop sources stop automatically. Optional dispose handles custom resources.

Results accept optional `scores: Record<number,string|number>` keyed by seat. Supply each player's own display value including units, e.g. `scores:{1:'3 goals',2:'1 goal'}`. Keep score numeric for bests. Set winnerSeat to -1 for a loss. Scores of zero never crown a winner.

For a motion benchmark, export async busy({phones,measure}) in your play script. Start continuous inputs on the pads, call await measure(10), then stop inputs. Run check with --busy --width 1920 --height 1080 and max phones. The first 120 frames run before busy. The reported low1 is the inverse of p99 frame time.
For video, --show-pad adds the first live pad in the bottom right. --highlights uses exported cuts (source frame pairs, end exclusive) with matching audio. Supply --frames covering the last cut. --loop sets silent loop seconds, default 6.

Video automatically runs FFmpeg two-pass loudnorm to −16 LUFS, checks decoded AAC at or below −1.5 dBTP, and copies the video stream. If a retry still misses the target, the recorder compresses the original audio and applies a lookahead limiter, then verifies the decoded AAC again. Silent loops stay silent. For an existing clip run `node tools/loudness.mjs public/media/tilthouse.mp4` with your own path. It replaces the clip only after verification. Keep clips below 12,000,000 bytes. For busy scenes try `--crf 24` on video (default 23) and inspect gradients.
