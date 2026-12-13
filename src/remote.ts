import { startRecording } from './recording'
import QRCode from 'qrcode'
import type { Frame } from './rally'

type SwingHandler = (aim: number, spin: number, power: number,
  stroke: 'forehand' | 'backhand', hand: 'left' | 'right', seq?: number) => void

export interface Coach {
  type: 'coach'
  stage: 'neutral' | 'edge' | 'forehand' | 'backhand' | 'ready'
  hand: 'left' | 'right'
  reason?: 'sensor' | 'upright' | 'still' | 'weak' | 'similar' | 'rest' | 'face' | 'orientation'
  face?: 'screen' | 'case' | 'edge'
}

export type Grip = NonNullable<Frame['grip']>
type Signal = { type: 'signal'; data: string }
type Packet = (Grip & { type: 'grip'; seq: number })
  | { type: 'contact'; seq: number; hand: Coach['hand']; aim: number }
  | { type: 'swing'; seq: number; aim: number; spin: number; power: number;
      stroke: 'forehand' | 'backhand'; hand: Coach['hand'] }
type Direct = (role: 'host', socket: WebSocket, packet: (msg: Packet) => void,
  status: (connected: boolean) => void) => { signal(msg: Signal): void; close(): void }

export type MotionMessage =
  | { type: 'retry'; id: number }
  | { type: 'lab'; active: boolean }
  | {
    type: 'pose'
    q: [number, number, number, number]
    a: [number, number, number]
    g: [number, number, number]
    phase: 'still' | 'moving' | 'peak' | 'recovery'
    ms: number
    hz: number
    reason?: string
  }

export type CourtLog = (data: {
  event: 'receive' | 'cue' | 'result' | 'frame' | 'state'
  outcome?: 'serve' | 'resume' | 'early' | 'late' | 'queued' | 'hit' | 'perfect' | 'miss'
    | 'hidden' | 'replay' | 'training' | 'ready' | 'paused' | 'enabled' | 'incoming'
    | 'outgoing' | 'expired' | 'duplicate' | 'wrongHand' | 'disconnected'
  mode: 'home' | 'live' | 'paused' | 'end' | 'replay'
  score: number
  aim?: number
  stroke?: 'forehand' | 'backhand'
  hand?: Coach['hand']
  msToContact?: number
  fps?: number
  gap?: number
}) => void

export type SetupLog = (outcome: 'open' | 'qr' | 'paired' | 'hidden' | 'visible' | 'labEnter'
  | 'labExit' | 'start' | 'disconnect', hand?: Coach['hand']) => void

export function openRemote(onSwing: SwingHandler,
  onStatus: (message: string, log?: CourtLog, setup?: SetupLog, timeline?: (data: object) => void, promptRetry?: (id: number) => void) => void, onCoach: (coach: Coach) => void,
  onMotion?: (message: MotionMessage) => void, onGrip?: (grip: Grip) => void, requestCloud = false,
  onContact?: (aim: number, seq: number) => void,
  seat?: { player: 0 | 1; show: (link: HTMLAnchorElement) => void }): () => void {
  const flags = new URLSearchParams(seat ? '' : location.search)
  const cloud = requestCloud || flags.get('record') === 'cloud'
  const record = cloud || flags.get('record') === '1'
  const opened = Math.round(performance.now())
  let cloudToken = false
  let replacement: (() => void) | undefined
  let offer = false
  let recording: ReturnType<typeof startRecording> | undefined
  const debug = !record && flags.get('debug') === '1'
  const trace = debug && flags.get('trace') === '1'
  let notice: HTMLElement | undefined
  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-label', 'Pair your phone')
  dialog.innerHTML = `
    <svg class="insignia" viewBox="0 0 50 40" aria-hidden="true"><use href="#serve"/></svg>
    <strong>Pair your phone</strong>
    <p role="status">Connecting…</p>
    <a target="_blank" rel="noopener noreferrer"></a>
    <div class="pairActions">
      <button>Cancel</button>
      <button type="button" class="cloudInvite" hidden>Get cloud recording QR</button>
    </div>`
  dialog.className = 'racket'
  const info = dialog.querySelector('p')!
  const link = dialog.querySelector('a')!
  const button = dialog.querySelector('button')!
  const invite = dialog.querySelector<HTMLButtonElement>('.cloudInvite')!
  invite.onclick = () => {
    if (stopped || paired || !cloudToken || record || debug) return
    // The relay binds the mode to the invitation. Retire the old QR and
    // request a fresh one without persisting the choice across pairings.
    stop()
    replacement = openRemote(onSwing, onStatus, onCoach, onMotion, onGrip, true, onContact)
  }
  if (!seat) {
    document.body.append(dialog)
    dialog.showModal()
  }
  let socket: WebSocket | undefined
  let stopped = false
  let paired = false
  let direct: ReturnType<Direct> | undefined
  const stats = flags.get('stats') === '1' ? document.getElementById('stats') : null
  let readyHand: Coach['hand'] | undefined
  let labActive = false
  let gripSeq = 0, swingSeq = 0, lastSwing = -Infinity
  let contactSeq: number | undefined
  let path = 'relay'
  let arrival: { route: string; seq?: number; aim: number; spin: number; power: number } | undefined
  function route(connected: boolean) {
    if (stopped) return
    path = connected ? 'direct' : 'relay'
    recording?.host({ event: 'route', route: path })
    stats?.setAttribute('data-route', connected ? 'Direct' : 'Relay')
  }
  function receive(msg: Packet, via = 'relay') {
    if (stopped || !paired || socket?.readyState !== WebSocket.OPEN) return
    if (!Number.isSafeInteger(msg.seq) || msg.seq <= 0) return
    // A grip can overtake a swing. Order each independently across both paths.
    const ready = !labActive && readyHand && readyHand === msg.hand
    if (msg.type === 'grip') {
      const { side, lift, roll, hand } = msg
      if (msg.seq <= gripSeq || ![side, lift, roll].every(n => Number.isFinite(n) && Math.abs(n) <= 1)) return
      gripSeq = msg.seq
      if (ready) onGrip?.({ side, lift, roll, hand })
    } else if (msg.type === 'contact') {
      if (!ready || msg.seq !== contactSeq || !Number.isFinite(msg.aim) || Math.abs(msg.aim) > 1
        || performance.now() - lastSwing > 170) return
      contactSeq = undefined
      onContact?.(msg.aim, msg.seq)
    } else if (msg.type === 'swing' && msg.seq > swingSeq) {
      const { aim, spin, power, stroke, hand } = msg
      if (![aim, spin, power].every(n => Number.isFinite(n) && Math.abs(n) <= 1)
        || power < 0 || (stroke !== 'forehand' && stroke !== 'backhand')) return
      // Consume blocked sequences too so delayed copies cannot resume play.
      swingSeq = msg.seq
      contactSeq = undefined
      const now = performance.now()
      if (!ready || now - lastSwing < 350) return
      lastSwing = now
      contactSeq = msg.seq
      arrival = { route: via, seq: msg.seq, aim, spin, power }
      onSwing(aim, spin, power, stroke, hand, msg.seq)
      arrival = undefined
    }
  }
  let tracing = false
  const pending: { event: 'setup'; ms: number; outcome: string; hand?: Coach['hand'] }[] = []
  function sendDiagnostic(packet: string) {
    if (!stopped && socket?.readyState === WebSocket.OPEN && socket.bufferedAmount <= 4096
      && packet.length < 512) socket.send(packet)
  }
  const setup: SetupLog = (outcome, hand) => {
    if ((!trace && !record) || stopped) return
    const row = { event: 'setup' as const, ms: Math.round(performance.now()), outcome, hand }
    if (recording) recording.host(row, row.ms)
    else if (tracing) sendDiagnostic(JSON.stringify({ type: 'diag', ...row }))
    else if (!paired && pending.length < 12) pending.push(row)
  }
  function visibility() {
    setup(document.hidden ? 'hidden' : 'visible')
  }
  setup('open')
  if (trace || record) document.addEventListener('visibilitychange', visibility)
  function stop() {
    if (stopped) return
    setup('disconnect')
    recording?.stop()
    if (trace || record) document.removeEventListener('visibilitychange', visibility)
    pending.length = 0
    stopped = true
    direct?.close()
    stats?.removeAttribute('data-route')
    notice?.remove()
    socket?.close()
    dialog.close()
    dialog.remove()
    window.removeEventListener('pagehide', stop)
  }
  function cancel() {
    stop()
    onStatus('Pairing cancelled')
  }
  button.onclick = cancel
  dialog.oncancel = cancel
  window.addEventListener('pagehide', stop)
  function fail(message: string) {
    stop()
    onStatus(message)
  }
  const offline = 'Start npm run remote and open its address to pair.'
  try {
    socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/racket`)
    socket.onopen = () => socket?.send(JSON.stringify({ type: 'host', record: record || undefined, cloud: cloud || undefined, debug: debug || undefined, trace: trace || undefined }))
    socket.onclose = event => {
      if (!stopped) fail(paired ? 'Phone disconnected. Select Pair phone to reconnect.'
        : event.code === 4001 ? 'Code expired. Select Pair phone for a new code.' : offline)
    }
    socket.onmessage = async event => {
      if (stopped) return
      const msg = JSON.parse(event.data)
      if (msg.token) {
        const url = new URL('/controller.html', location.origin)
        cloudToken = /^[a-f0-9]{80}$/.test(msg.token)
        offer = record && cloudToken
        if (offer) url.searchParams.set('record', cloud ? 'cloud' : '1')
        if (debug) url.searchParams.set('debug', '1')
        if (trace) url.searchParams.set('trace', '1')
        if (seat) url.searchParams.set('player', String(seat.player + 1))
        url.hash = msg.token
        const canvas = document.createElement('canvas')
        try {
          await QRCode.toCanvas(canvas, url.href, { width: 600, color: { dark: '#161637' } })
        } catch {
          if (!stopped && !paired) fail('Could not create a QR code.')
          return
        }
        if (stopped || paired) return
        const local = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(location.hostname)
        info.textContent = 'Scan within two minutes and allow motion on your phone. Then watch this screen for practice.'
        if (local) info.textContent += ' For another device, open the court at its HTTPS address.'
        if (offer && cloud) info.textContent += ' Choose “Enable motion with cloud recording” on your phone to save motion, orientation, setup and game events privately in the cloud for 7 days. Lab samples are excluded.'
        else if (cloud) info.textContent += ' Cloud recording unavailable on this relay.'
        else if (cloudToken && !record && !debug) {
          info.textContent += ' Recording is off. For cloud recording, get a new QR and opt in on your phone.'
          invite.hidden = false
        } else if (offer) info.textContent += ' Optional recording sends motion, orientation and setup through the relay to this laptop. Save log includes game timing and excludes Lab samples.'
        else if (trace) info.textContent += ' If enabled, the server will log setup, game timing and full-resolution phone motion during Court calibration and play. Motion Lab samples are excluded.'
        else if (debug) info.textContent += ' If enabled, the server will log motion summaries and game timing.'
        link.href = url.href
        link.replaceChildren(canvas, 'Open controller')
        if (seat) {          canvas.removeAttribute('style')
          link.setAttribute('aria-label', 'Pair player ' + (seat.player + 1))
          seat.show(link)
        }
        setup('qr')
      } else if (!paired && msg.paired === true) {
        paired = true
        dialog.close()
        dialog.remove()
        let log: CourtLog | undefined
        const diagnostics = debug && msg.debug === true
        tracing = diagnostics && trace && msg.trace === true
        let timeline: ((data: object) => void) | undefined
        const credentials = msg.archive
        const archive = cloud && typeof credentials?.id === 'string' && typeof credentials.token === 'string'
          && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(credentials.id)
          && /^[a-f0-9]{64}$/.test(credentials.token) ? credentials : undefined
        if (offer && msg.record === true && (!cloud || archive)) {
          recording = startRecording(opened, archive)
          // Record only the Vite bundle hash, never a URL or the pairing fragment.
          const entry = document.querySelector?.('script[type="module"][src]')?.getAttribute?.('src')
          const build = entry?.match(/^\/assets\/index-([\w-]{8})\.js$/)?.[1]
          if (archive) timeline = data => {
            if (!stopped && !labActive) recording?.host(data)
          }
          log = data => {
            if (stopped) return
            const delivery = data.event === 'receive' && arrival
              ? archive ? arrival : { route: arrival.route, seq: arrival.seq }
              : undefined
            recording?.host({ ...data, build: data.event === 'state' && data.outcome === 'enabled' ? build : undefined,
              route: path, ...delivery, buffer: socket?.bufferedAmount })
          }
        } else if (!seat && (record || diagnostics || trace || cloudToken)) {
          notice = document.createElement('small')
          notice.id = 'courtLog'
          notice.setAttribute('role', 'status')
          const cloudOff = cloud || (cloudToken && !record && !diagnostics && !trace)
          notice.textContent = cloudOff ? 'Cloud recording off · Disconnect and pair again to opt in'
            : record ? 'Phone connected · Recording off'
            : !trace ? 'Diagnostics active'
            : tracing ? 'Motion trace active'
            : diagnostics ? 'Phone connected · Trace off · Diagnostics active'
            : 'Phone connected · Trace off · Diagnostics off'
          if (cloudOff || (trace && !tracing)) notice.className = 'traceOff'
          document.getElementById('court')!.append(notice)
        }
        if (tracing || recording) {
          for (const row of pending) {
            if (recording) recording.host(row, row.ms)
            else sendDiagnostic(JSON.stringify({ type: 'diag', ...row }))
          }
          setup('paired')
        }
        pending.length = 0
        if (diagnostics) {
          log = data => sendDiagnostic(JSON.stringify({ type: 'diag', ms: Math.round(performance.now()),
            buffer: socket?.bufferedAmount, ...data }))
        }
        onStatus('Phone connected', log, tracing || recording ? setup : undefined, timeline, id => {
          if (!stopped && socket?.readyState === WebSocket.OPEN)
            socket.send(JSON.stringify({ type: 'retryPrompt', id }))
        })
        route(false)
        const { courtDirect } = globalThis as typeof globalThis & { courtDirect?: Direct }
        try {
          direct = courtDirect?.('host', socket!, packet => receive(packet, 'direct'), route)
        } catch {
          route(false)
        }
      } else if (recording && !labActive && (msg.type === 'trace' || msg.type === 'diag')) {
        recording.phone(msg)
      } else if (paired && msg.type === 'retry' && readyHand && !stopped && socket?.readyState === WebSocket.OPEN) {
        onMotion?.(msg)
      } else if (paired && msg.type === 'signal') {
        direct?.signal(msg)
      } else if (paired && (msg.type === 'grip' || msg.type === 'contact')) {
        receive(msg)
      } else if (paired && (msg.type === 'lab' || msg.type === 'pose')) {
        if (msg.type === 'lab') {
          contactSeq = undefined
          labActive = msg.active
          readyHand = undefined
        }
        onMotion?.(msg)
      } else if (paired && msg.type === 'coach') {
        if (msg.stage !== 'ready' || msg.hand !== readyHand) contactSeq = undefined
        readyHand = !labActive && msg.stage === 'ready' ? msg.hand : undefined
        onCoach(msg)
      } else if (paired && !msg.type && Number.isFinite(msg.aim)) {
        if (msg.seq !== undefined) receive({ ...msg, type: 'swing' })
        else {
          contactSeq = undefined
          arrival = { route: 'relay', aim: msg.aim, spin: msg.spin, power: msg.power }
          onSwing(msg.aim, msg.spin, msg.power, msg.stroke, msg.hand)
          arrival = undefined
        }
      }
    }
  } catch { fail(offline) }
  return () => replacement ? replacement() : stop()
}
