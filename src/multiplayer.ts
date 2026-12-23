import './multiplayer.css'
import { layout, instructions, type Mode } from './lobby'
import { Match } from './match'
import { matchView } from './art/matchView'
import { openRemote, type Coach, type Grip } from './remote'
import { openMatch } from './online'
import { unlock, playSound } from './sound'
import { blend, tableGuestView, isInput, isSnapshot, type Input, type Seat, type Snapshot, type Stage } from './match-wire'

const seats = [0, 1] as const
const text = (node: HTMLElement, message: string) => {
  if (node.textContent !== message) node.textContent = message
}

export function lobby(mode: Mode) {
  const url = new URL(location.href)
  const sport = url.searchParams.get('sport') === 'table' ? 'table' : 'tennis'
  const solo = mode === 'solo'
  const online = mode === 'online'
  const guest = online && url.hash.startsWith('#join=')
  const token = guest ? url.hash.slice(6) : null
  if (guest) history.replaceState(null, '', url.pathname + url.search)
  const me = guest ? 1 : 0
  const root = layout(mode, sport, guest)
  const get = (selector: string) => root.querySelector<HTMLElement>(selector)!
  const panel = get('#lobby'), arena = get('#arena'), message = get('#instructions'), banner = get('#banner')
  const local: Seat[] = online || solo ? [me] : [0, 1]
  const players: Seat[] = solo ? [0] : [0, 1]
  const views: ReturnType<typeof matchView>[] = []
  const stage: Stage[] = ['scan', solo ? 'ready' : 'scan']
  const grip: (Grip | undefined)[] = []
  const gripTime = [0, 0]
  const stop: (() => void)[] = []
  const retry: ((id: number) => void)[] = []
  const seq = [-1, -1]
  let match = new Match(sport, solo)
  let onlineRoom: ReturnType<typeof openMatch> | undefined
  let connected = !online, failed = false, active = false, muted = true
  let countdown = 0, round = 0
  let latest: Snapshot | undefined, previous: Snapshot | undefined
  let received = 0, sent = 0, lastMessage = 0
  const screens = players.map(p => {
    const box = get('.screen.p' + p)
    return {
      canvas: box.querySelector('canvas')!,
      points: box.querySelector<HTMLElement>('.points')!,
      call: box.querySelector<HTMLElement>('.call')!,
    }
  })
  const mute = get('#mute')
  mute.onclick = () => {
    muted = !muted
    if (!muted) unlock()
    text(mute, muted ? 'Sound off' : 'Sound on')
    mute.setAttribute('aria-pressed', String(!muted))
  }

  function card(p: Seat, caption: string, contents?: Node) {
    const box = get('.seat.p' + p)
    text(box.querySelector('.caption')!, caption)
    if (contents) box.querySelector('.socket')!.replaceChildren(contents)
    box.classList.toggle('ready', stage[p] === 'ready')
  }

  function label(value: string) {
    const element = document.createElement('strong')
    element.textContent = value
    return element
  }

  function status(p: Seat, value: Stage, coach?: Coach) {
    if (stage[p] === value && !coach) return
    stage[p] = value
    if (solo && p === 1) return
    const line = coach?.reason === 'sensor' || coach?.reason === 'orientation'
      ? 'Check motion access' : instructions[value]
    const icon = { scan:'…', neutral:'1 / 4', edge:'2 / 4', forehand:'3 / 4', backhand:'4 / 4', ready:'✓', again:'✓', away:'Ⅱ' }
    card(p, line, label(icon[value]))
  }

  function apply(p: Seat, input: Input) {
    if (!active || countdown > 0 || match.phase !== 'rally' || document.hidden) return
    if (input.type === 'refine') {
      if (input.seq === seq[p] && input.seq >= 0) {
        match.refine(p, input.aim)
        seq[p] = -1
      }
      return
    }
    if (match.turn !== p) return
    if (match.ready) seq[p] = input.seq
    match.swing(p, input.aim, input.spin, input.power, input.stroke, input.hand)
  }
  function input(p: Seat, data: Input) {
    if (guest) onlineRoom?.send(data)
    else apply(p, data)
  }
  function again(p: Seat) {
    if (stage[p] !== 'ready') return
    status(p, 'again')
    retry[p]?.(0)
    if (guest) presence()
  }

  function pair(p: Seat) {
    stop[p]?.()
    stage[p] = 'scan'
    card(p, 'Getting a code…', label('…'))
    let lab = false
    stop[p] = openRemote((aim, spin, power, stroke, hand, seq = 0) => {
      if (stage[p] !== 'ready' || document.hidden || !active) return
      if ((guest ? latest?.phase : match.phase) === 'over') return again(p)
      input(p, { type:'swing', aim, spin, power, stroke, hand, seq })
    }, (note, _log, _setup, _timeline, prompt) => {
      if (note === 'Phone connected') {
        if (prompt) retry[p] = prompt
        status(p, 'neutral')
      } else {
        stage[p] = 'scan'
        grip[p] = undefined
        const button = document.createElement('button')
        button.textContent = 'New QR code'
        button.onclick = () => pair(p)
        card(p, note.includes('expired') ? 'Code expired' : 'Phone disconnected', button)
      }
    }, coach => {
      if (lab || (stage[p] === 'again' && coach.stage === 'ready')) return
      if (stage[p] === 'ready' && coach.stage === 'ready' && active) return
      status(p, coach.stage, coach)
    }, data => {
      if (data.type === 'lab') {
        lab = data.active
        status(p, lab ? 'away' : 'neutral')
      } else if (data.type === 'retry' && data.id === round && active &&
        (guest ? latest?.phase : match.phase) === 'over') again(p)
    }, data => {
      grip[p] = data
      gripTime[p] = performance.now()
    }, false, (aim, seq) => input(p, { type:'refine', aim, seq }),
    { player:p, show: link => card(p, instructions.scan, link) })
  }

  function visible(p: Seat): Stage {
    return document.hidden ? 'away' : stage[p]
  }
  function presence() {
    onlineRoom?.send({ type:'seat', stage:visible(1), grip:grip[1] })
  }
  function close() {
    onlineRoom?.close()
    for (const p of local) stop[p]?.()
  }
  function failure(reason: string) {
    failed = true
    arena.hidden = true
    panel.hidden = false
    close()
    text(message, reason)
    for (const p of players) {
      const back = document.createElement('a')
      back.href = url.search
      back.textContent = 'New match'
      card(p, 'Room closed', back)
    }
  }
  function connect() {
    const other = guest ? 0 : 1
    card(other, guest ? 'Joining host…' : 'Preparing invitation…', label('…'))
    onlineRoom = openMatch(token, invitation => {
      const invite = new URL(location.href)
      invite.search = '?play=online&sport=' + sport
      invite.hash = 'join=' + invitation
      const copy = document.createElement('button')
      copy.textContent = 'Copy invite link'
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(invite.href)
          text(copy, 'Link copied!')
        } catch {
          const field = document.createElement('input')
          field.readOnly = true
          field.value = invite.href
          field.setAttribute('aria-label','Match invitation')
          copy.replaceWith(field)
          field.select()
        }
      }
      card(1, 'Send to a friend’s laptop', copy)
    }, () => {
      connected = true
      lastMessage = performance.now()
      card(other, 'Friend joined · Pairing phone', label('…'))
    }, data => {
      lastMessage = performance.now()
      if (guest && isSnapshot(data)) {
        if (data.sport !== sport) return failure('Wrong sport. Reopen the original invite.')
        previous = latest
        latest = data
        received = lastMessage
        status(0, data.stage)
        if (data.phase !== 'over' && stage[1] === 'again') status(1, 'ready')
      } else if (!guest && isInput(data)) {
        if (data.type === 'seat') {
          if (data.stage === 'again' && match.phase !== 'over') return
          status(1, data.stage)
          grip[1] = data.grip
          gripTime[1] = lastMessage
        } else if (stage[1] === 'ready') apply(1, data)
      }
    }, failure)
  }

  function snapshot(): Snapshot {
    return { type:'court', sport, stage:visible(0), phase:active ? match.phase : 'lobby',
      countdown, frames:match.frames, scores:match.scores, turn:match.turn, rally:match.rally,
      ready:match.ready, winner:match.winner }
  }

  function display(state: Snapshot, now: number) {
    if (arena.hidden) {
      panel.hidden = true
      arena.hidden = false
    }
    if (!views.length) {
      for (const p of players) views.push(matchView(screens[p].canvas, sport, p))
    }
    const over = state.phase === 'over'
    if (over && !banner.dataset.over) {
      banner.dataset.over = 'yes'
      round++
      for (const p of local) retry[p]?.(round)
    }
    if (!over && banner.dataset.over) {
      delete banner.dataset.over
      for (const p of local) retry[p]?.(0)
    }
    const winner = state.winner === 0 ? 'P1' : solo ? 'CPU' : 'P2'
    const title = state.countdown > 0 ? String(Math.ceil(state.countdown))
      : over ? winner + ' wins!' : state.phase === 'point' ? winner + ' scores!' : ''
    if (banner.textContent !== title) banner.hidden = !title
    text(banner, title)
    const fraction = (now - received) / 46
    const tableViews = guest && sport === 'table' ? tableGuestView(previous, state, fraction, grip[1]) : undefined
    for (const p of players) {
      const f = state.frames[p]
      const picture = tableViews?.[p] ?? (guest && previous ? blend(previous.frames[p], f, fraction) : f)
      views[p].draw(picture, (tableViews ?? state.frames)[1-p])
      const { points, call } = screens[p]
      text(points, solo ? state.scores.join(' – ') + ' CPU' : String(state.scores[p]))
      const swing = !title && state.turn === p && state.ready
      call.classList.toggle('hot', swing)
      text(call, over ? stage[p] === 'again' ? 'Ready!' : 'Swing for rematch'
        : state.countdown > 0 ? 'Get ready' : title ? '' : swing ? 'Swing!' : state.turn === p ? 'Your ball' : '')
    }
    if (!muted) {
      const effect = state.frames[me].effect || state.frames[1 - me].effect
      if (effect && (!guest || received !== lastSoundFrame)) playSound(effect, state.rally)
      lastSoundFrame = received
    }
  }

  // The host alone steps the ball and awards points. The guest sends a
  // heartbeat with its seat status and immediately forwards swing events.
  let lastSoundFrame = -1
  function tick(now: number, dt: number) {
    for (const p of seats) if (now - gripTime[p] > 750) grip[p] = undefined
    const alive = connected && (!online || now - lastMessage < 3000)
    const ready = alive && seats.every(p => stage[p] === 'ready' || stage[p] === 'again')
    if (!guest) {
      if (match.phase === 'over' && players.every(p => stage[p] === 'again')) {
        match = new Match(sport, solo)
        for (const p of players) status(p, 'ready')
        active = false
      }
      if (ready && !document.hidden) {
        if (!active) countdown = match.phase === 'over' ? 0 : 3
        active = true
        if (countdown > 0) countdown = Math.max(0, countdown - dt)
        else match.step(dt)
      } else active = false
      for (const p of seats) match.frames[p].grip = grip[p]
    } else active = !!latest && latest.phase !== 'lobby' && ready
    const state = guest ? latest : snapshot()
    const event = state?.frames.some(f => f.effect)
    if (online && connected && (now - sent >= (guest ? 85 : active ? 40 : 160) || (!guest && event))) {
      if (guest) presence()
      else onlineRoom?.send(state)
      sent = now
    }
    if (active && state) display(state, now)
    else {
      if (panel.hidden) {
        panel.hidden = false
        arena.hidden = true
      }
      text(message,
        !isSecureContext ? 'Open the court over HTTPS for phone motion.' :
        online && !connected ? (guest ? 'Connecting to your friend…' : 'Open the invite within two minutes. Each player needs a laptop or desktop and a phone.') :
        online && !alive ? 'Waiting for the other screen…' :
        mode === 'local' ? 'One laptop or desktop + two phones. Allow motion and finish practice on both phones.' :
        'Laptop or desktop + phone required. Allow motion and finish practice on your phone.')
    }
    if (!guest) for (const f of match.frames) f.effect = null
  }

  let last = performance.now()
  function animate(now: number) {
    if (failed) return
    tick(now, Math.max(0, Math.min(.1, (now - last) / 1000)))
    last = now
    requestAnimationFrame(animate)
  }
  for (const p of local) pair(p)
  if (online) connect()
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    active = false
    if (online && connected) {
      if (guest) presence()
      else onlineRoom?.send(snapshot())
    }
  })
  window.addEventListener('pagehide', () => {
    failed = true
    close()
    for (const view of views) view.dispose()
  })
  requestAnimationFrame(animate)
}
