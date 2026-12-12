import assert from 'node:assert/strict'
import test from 'node:test'
import { orientation } from '../src/lab.ts'

test('viewer orientation uses the phone top and glass normals, including flat and inverted poses', () => {
  const r = Math.SQRT1_2
  for (const [q, label] of [
    [[0, 0, 0, 1], 'Upright · Screen toward you'],
    [[0, 1, 0, 0], 'Upright · Case toward you'],
    [[0, r, 0, r], 'Upright · Edge toward you'],
    [[0, 0, 1, 0], 'Upside down · Screen toward you'],
    [[0, 0, r, r], 'Landscape · Screen toward you'],
    [[-r, 0, 0, r], 'Flat · Screen up'],
    [[r, 0, 0, r], 'Flat · Case up'],
    [[0, 0, Math.sin(Math.PI/8), Math.cos(Math.PI/8)], 'Tilted · Screen toward you'],
  ]) {
    assert.equal(orientation(q).label, label)
    assert.equal(orientation(q.map(n => -n)).label, label)
  }
  assert.ok(orientation([0, 0, r, r]).transform.startsWith('rotate3d(0,0,-'))
})
