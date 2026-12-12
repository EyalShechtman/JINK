// Measure intervals between draws, independent of the fixed simulation clock.
export function createStats(params: URLSearchParams) {
  if (params.get('stats') !== '1') return

  const overlay = document.createElement('div')
  overlay.id = 'stats'
  overlay.setAttribute('aria-hidden', 'true')
  overlay.style.cssText = `
    position: fixed; left: max(6px, env(safe-area-inset-left));
    bottom: max(6px, env(safe-area-inset-bottom)); z-index: 1;
    pointer-events: none; user-select: none; white-space: pre;
    font: 11px/1.3 monospace; color: white; background: #221c35cc;
    border-radius: 5px; padding: 4px 6px;
  `
  overlay.hidden = true
  document.body.append(overlay)

  const intervals: number[] = []
  let start = 0
  let last: number | undefined

  function reset() {
    last = undefined
    intervals.length = 0
    overlay.hidden = true
  }
  document.addEventListener('visibilitychange', reset)

  function rendered(now: number) {
    if (document.hidden) return
    if (last === undefined) {
      start = last = now
      return
    }
    if (now <= last) return
    intervals.push(now - last)
    last = now
    const elapsed = now - start
    if (elapsed < 1000) return

    intervals.sort((a, b) => a - b)
    const p95 = intervals[Math.ceil(intervals.length * 0.95) - 1]
    const fps = (intervals.length * 1000) / elapsed
    const text = `${fps.toFixed(1)} FPS\np95 ${p95.toFixed(1)} ms`
    if (overlay.textContent !== text) overlay.textContent = text
    if (overlay.hidden) overlay.hidden = false
    start = now
    intervals.length = 0
  }

  return { rendered, reset }
}
