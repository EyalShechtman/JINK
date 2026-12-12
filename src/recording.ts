import { uploadRecording, type Archive } from './archive'

let currentSession: string | undefined
// One bounded download per page, with a new replay session for each consenting pair.
const lines: string[] = []
let size = 0
let full = false
let controls: HTMLElement | undefined
let statusLabel: HTMLElement | undefined

function save() {
  const url = URL.createObjectURL(new Blob(lines, { type: 'application/x-ndjson' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'court-motion.jsonl'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function startRecording(start: number, archive?: Archive) {
  const session = archive?.id ?? crypto.randomUUID()
  currentSession = session
  if (!statusLabel) {
    controls = document.createElement('div')
    controls.id = 'courtRecording'
    statusLabel = document.createElement('span')
    statusLabel.setAttribute('role', 'status')
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Save log'
    button.onclick = save
    controls.append(statusLabel, button)
    document.getElementById('court')!.append(controls)
  }
  const label = statusLabel
  let stopped = false
  let lastStatus = ''
  function status(message: string) {
    lastStatus = message
    if (currentSession !== session) return
    const text = full && archive ? message + ' · Local log full' : message
    if (label.textContent === text) return
    label.textContent = text
    const warning = /incomplete|retrying/.test(message) || full
    controls?.setAttribute('data-state', warning ? 'warning' : archive && !stopped ? 'active' : 'idle')
  }
  const upload = archive && uploadRecording(archive, status)
  if (!upload && !full) status('Recording motion')
  if (!upload && full) status('Log full · Recording stopped')

  function write(role: 'host' | 'phone', fields: object, now = performance.now()) {
    if (stopped || (full && !upload)) return
    const hostMs = Math.round(now - start)
    const line = JSON.stringify({ ...fields, role, session, hostMs }) + '\n'
    upload?.append(line)
    if (full) return
    // Validated fields are ASCII. Preserve the beginning for calibration and replay.
    if (size + line.length > 16 * 1024 * 1024) {
      full = true
      status(upload ? lastStatus : 'Log full · Recording stopped')
      return
    }
    lines.push(line)
    size += line.length
  }
  return {
    host(fields: object, now = performance.now()) {
      write('host', { ms: Math.round(now), ...fields }, now)
    },
    // Project only the Worker-validated replay fields. Never copy envelopes or signals.
    phone(packet: Record<string, unknown>) {
      const { type, ms, hand, outcome, seq, age, o, a, b, g, portrait, gate, stage, face, armed, progress } = packet
      if (type === 'trace') {
        write('phone', { event: 'trace', seq, ms, age, o, a, b, g, portrait, gate, stage, face, armed, progress, hand })
      } else if (type === 'diag' && packet.event === 'setup') {
        write('phone', { event: 'setup', ms, hand, outcome })
      }
    },
    stop() {
      stopped = true
      if (upload) upload.stop()
      else if (!full) status('Recording stopped')
    },
  }
}
