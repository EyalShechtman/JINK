import assert from 'node:assert/strict'
import test from 'node:test'
import { Match } from '../src/match.ts'
import { isSnapshot, isInput, blend } from '../src/match-wire.ts'

const wire = data => JSON.parse(JSON.stringify(data))
const snapshot = m => ({
  type:'court', sport:'table', stage:'ready', countdown:0, frames:m.frames,
  turn:m.turn, ready:m.ready, scores:m.scores, rally:m.rally, phase:m.phase, winner:m.winner,
})

test('host snapshots fit the room and are accepted through a rally, miss and serve', () => {
  const m = new Match('table')
  for (let i = 0; i < 420; i++) {
    if (m.ready && m.rally < 3) m.swing(m.turn, 0.9, -0.6, 1, 'backhand', 'left')
    m.step(1 / 60)
    const s = snapshot(m)
    assert.ok(isSnapshot(wire(s)))
    assert.ok(Buffer.byteLength(JSON.stringify(s)) < 5120)
    assert.equal(isInput(wire(s)), false)
  }
  assert.ok(m.scores.some(n => n > 0))
})

test('rejects invalid player controls, camera poses and fabricated score shapes', () => {
  const shot = { type:'swing', hand:'right', stroke:'forehand', seq:1, aim:.5, power:1, spin:-.4 }
  assert.ok(isInput(shot))
  for (const extra of [{seq:-1}, {seq:1.5}, {aim:2}, {spin:NaN}, {power:-1}, {stroke:'serve'}, {hand:null}])
    assert.equal(isInput({ ...shot, ...extra }), false)
  assert.ok(isInput({type:'refine', seq:1, aim:-1}))
  assert.ok(isInput({type:'seat', stage:'ready', grip:{side:1, lift:0, roll:.5, hand:'left'}}))
  assert.equal(isInput({type:'seat', stage:'ready', grip:{side:1}}), false)
  const state = snapshot(new Match('table'))
  for (const extra of [{scores:[1,6]}, {scores:[1]}, {phase:'pause'}, {turn:2}, {stage:'invalid'}, {countdown:-1}])
    assert.equal(isSnapshot({ ...state, ...extra }), false)
  for (const extra of [{x:Infinity}, {impact:{}}, {grip:'bad'}, {hand:'unknown'}, {z:null}])
    assert.equal(isSnapshot({...state, frames:[{...state.frames[0], ...extra}, state.frames[1]]}), false)
})

test('guest blends positions without changing authoritative frames or blending resets', () => {
  const a = new Match('tennis').frames[0]
  const b = {...a, x:2, time:.05}
  assert.equal(blend(a, b, .5).x, 1)
  assert.equal(a.x, 0)
  assert.equal(b.x, 2)
  const serve = {...b, z:9.4}
  assert.equal(blend(a, serve, .2), serve)
})
