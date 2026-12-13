import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/match.ts'

function until(m, condition) {
  for (let i = 0; i < 600; i++) {
    if (condition()) return
    m.step(1 / 120)
    const [a, b] = m.frames
    assert.ok(a.x === -b.x && a.z === -b.z && a.y === b.y)
    assert.ok(a.playerX === -b.cpuX && b.playerX === -a.cpuX)
    assert.equal(a.playerSwing, b.cpuSwing)
    assert.equal(b.playerSwing, a.cpuSwing)
  }
  assert.fail('match did not reach expected state')
}

function hit(m, player, aim = 0) {
  m.swing(player, aim, 0.5, 0.8, 'backhand', 'left')
}

for (const sport of ['tennis', 'table']) {
  test(sport + ' mirrors both views, accepts only the receiver and refines local aim', () => {
    const m = new Match(sport)
    hit(m, 0)
    assert.equal(m.frames[0].effect, 'early')
    for (const player of [0, 1]) {
      until(m, () => m.ready)
      hit(m, 1 - player)
      assert.ok(m.ready)
      hit(m, player, -1)
      assert.ok(!m.ready)
      m.refine(player, 1)
      until(m, () => m.turn !== player)
      const f = m.frames[player]
      assert.equal(f.hand, 'left')
      assert.equal(f.stroke, 'backhand')
      assert.ok(f.impact.z >= 9.39)
      until(m, () => m.frames[player].z < -8)
      assert.ok(f.x > 3.5)
    }
    assert.equal(m.rally, 2)
    assert.deepEqual(m.scores, [0, 0])
  })

  test(sport + ' serves and returns bounce on the correct sides', () => {
    const m = new Match(sport)
    for (const player of [0, 1]) {
      const sides = []
      const f = m.frames[player]
      until(m, () => {
        if (f.effect === 'bounce') sides.push(Math.sign(f.z))
        f.effect = null
        if (m.ready) hit(m, player)
        return m.turn !== player
      })
      assert.deepEqual(sides, sport === 'table' && !player ? [-1, 1] : [1])
    }
  })

  test(sport + ' tolerates late input, then awards a miss and auto-serves', () => {
    const m = new Match(sport)
    until(m, () => m.frames[0].z >= 9.4)
    m.step(0.16)
    hit(m, 0)
    assert.equal(m.rally, 1)
    m.refine(0, -1)
    until(m, () => m.phase === 'point')
    assert.ok(m.frames[0].x < -4)
    assert.equal(m.winner, 0)
    assert.deepEqual(m.scores, [1, 0])
    until(m, () => m.phase === 'rally')
    assert.equal(m.rally, 0)
    assert.equal(m.turn, 1)
  })
}

test('first to five ends the match and locks the result', () => {
  const m = new Match('tennis')
  for (let i = 1; i <= 9; i++) {
    until(m, () => m.phase === 'rally')
    until(m, () => m.phase !== 'rally')
    assert.deepEqual(m.scores, [Math.floor(i / 2), Math.ceil(i / 2)])
  }
  assert.equal(m.phase, 'over')
  assert.equal(m.winner, 1)
  hit(m, 0)
  m.step(10)
  assert.deepEqual(m.scores, [4, 5])
  assert.equal(m.ready, false)
})

test('table is faster and solo opponent can return and miss', t => {
  const tennis = new Match('tennis')
  const m = new Match('table', true)
  const random = t.mock.method(Math, 'random', () => 0.9)
  until(m, () => m.ready)
  tennis.step(m.frames[0].time)
  assert.ok(!tennis.ready)
  hit(m, 0)
  until(m, () => m.rally === 2)
  random.mock.mockImplementation(() => 0)
  until(m, () => m.ready)
  hit(m, 0, 1)
  until(m, () => m.phase === 'point')
  assert.equal(m.winner, 0)
})
