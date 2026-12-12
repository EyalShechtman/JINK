import test from 'node:test'
import assert from 'node:assert/strict'
import { createStats } from '../src/perf.ts'

test('stats require explicit opt-in and otherwise never touch the DOM', () => {
  for (const query of ['', '?stats', '?stats=0', '?stats=true']) {
    assert.equal(createStats(new URLSearchParams(query)), undefined)
  }
})

function setup(t) {
  const writes = []
  const overlay = {
    style: {},
    setAttribute() {},
    set textContent(value) {
      writes.push(value)
    },
    get textContent() {
      return writes.at(-1)
    },
  }
  const doc = new EventTarget()
  doc.createElement = () => overlay
  doc.body = { append: (node) => assert.equal(node, overlay) }
  globalThis.document = doc
  t.after(() => delete globalThis.document)
  const stats = createStats(new URLSearchParams('?seed=42&stats=1'))
  function visibility(hidden) {
    doc.hidden = hidden
    doc.dispatchEvent(new Event('visibilitychange'))
  }
  return { stats, overlay, writes, visibility }
}

test('reports actual draw rate and nearest-rank p95 once per window', (t) => {
  const { stats, writes } = setup(t)
  for (let i = 0; i <= 18; i++) stats.rendered(i * 40)
  stats.rendered(800)
  assert.deepEqual(writes, [])
  stats.rendered(1100)
  assert.deepEqual(writes, ['18.2 FPS\np95 80.0 ms'])
  for (let i = 1; i <= 100; i++) stats.rendered(1100 + i * 20)
  assert.deepEqual(writes, ['18.2 FPS\np95 80.0 ms', '50.0 FPS\np95 20.0 ms'])
})

test('pause resets and visibility changes exclude gaps and partial windows', (t) => {
  const { stats, overlay, writes, visibility } = setup(t)
  stats.rendered(0)
  stats.rendered(900)
  stats.reset()
  stats.rendered(5000)
  stats.rendered(5500)
  visibility(true)
  stats.rendered(7000)
  stats.rendered(9000)
  visibility(false)
  for (let i = 0; i < 40; i++) stats.rendered(12000 + i * 25)
  assert.deepEqual(writes, [])
  stats.rendered(13000)
  assert.deepEqual(writes, ['40.0 FPS\np95 25.0 ms'])
  assert.equal(overlay.hidden, false)
  stats.reset()
  assert.equal(overlay.hidden, true)
})
