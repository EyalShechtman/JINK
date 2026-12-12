export type Archive = { id: string; token: string }

const batchLimit = 60_000

export function uploadRecording(archive: Archive, status: (message: string) => void) {
  const encoder = new TextEncoder()
  let body = ''
  let bytes = 0
  let nextPart = 0
  let pending = 0
  let failures = 0
  let retrying = 0
  let stopped = false
  const interval = setInterval(flush, 2000)

  function update() {
    if (failures) status('Cloud upload incomplete · Use Save log')
    else if (retrying) status('Cloud upload retrying · Save log available')
    else if (!stopped) status('Recording motion · Saving to cloud')
    else status(pending ? 'Finishing cloud upload…' : 'Saved to cloud · 7 days')
  }

  async function send(part: number, data: string, attempt = 0) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15_000)
    let success = false
    let transient = true
    try {
      const response = await fetch('/replay', {
        method: 'POST', body: data, keepalive: true, redirect: 'error',
        signal: controller.signal,
        headers: {
          Authorization: 'Bearer ' + archive.token,
          'X-Session': archive.id,
          'X-Part': String(part),
          'Content-Type': 'application/x-ndjson',
        },
      })
      success = response.ok
      transient = response.status >= 500 || response.status === 429 || response.status === 408
    } catch {
      // Network failures can follow a successful write. Retry the same immutable part.
    } finally {
      clearTimeout(timeout)
    }
    if (!success && transient && attempt < 3) {
      if (!attempt) retrying++
      setTimeout(() => send(part, data, attempt + 1), 1000 * 2 ** attempt)
    } else {
      if (attempt) retrying--
      if (!success) failures++
      pending--
    }
    update()
  }

  function flush() {
    if (!body) return
    pending++
    void send(nextPart++, body)
    body = ''
    bytes = 0
  }

  update()
  return {
    append(line: string) {
      const length = encoder.encode(line).length
      if (length > batchLimit) {
        failures++
        update()
        return
      }
      if (bytes + length > batchLimit) flush()
      body += line
      bytes += length
    },
    stop() {
      stopped = true
      clearInterval(interval)
      flush()
      update()
    },
  }
}
