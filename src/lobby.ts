import type { Seat, Sport, Stage } from './match-wire'
export type Mode = 'local' | 'online' | 'solo'

const pet = (p: Seat) => `<svg class="pet" viewBox="0 0 96 90" aria-hidden="true">
  <g stroke="#25375c" stroke-width="3.6" stroke-linejoin="round">
  ${p ? '<path fill="#fff" d="M30 41C-1-3 36-13 43 34H53C68-16 97 7 66 44Z"/><path stroke="#f5ada8" stroke-width="7" d="M29 16l6 14m35-12-8 14"/>' :
    '<path fill="#fa8742" d="M17 49L9 12Q28 12 37 28H58Q70 13 88 12L78 54Z"/>'}
  <path fill="${p?'#fff':'#ff9846'}" d="M12 55Q14 27 48 27Q80 27 84 55L89 65Q71 85 48 85T7 65Z"/>
  <path fill="#fff9e4" stroke="none" d="M11 64Q28 51 48 64Q65 51 85 64Q50 101 11 64Z"/>
  <path fill="${p?'#5285ff':'#ff574b'}" d="M13 51L15 39Q47 28 81 39L83 51Q48 43 13 51Z"/>
  <path d="M32 56v5m32-5v5M45 65h6l-3 3Z" stroke-width="5"/>
  <path d="M41 71q3 5 7 0 4 5 7 0" fill="none"/></g></svg>`

export const instructions: Record<Stage,string> = {
  scan:'Scan with your phone', neutral:'Screen facing you · Hold upright',
  edge:'Point the top at the laptop · Glass left', forehand:'Practice a forehand', backhand:'Practice a backhand',
  ready:'Ready!', away:'Waiting for player', again:'Ready for rematch',
}

export function layout(mode: Mode, sport: Sport, guest: boolean) {
  const solo = mode === 'solo'
  const root = document.createElement('div')
  root.id = 'duel'
  const players: Seat[] = solo ? [0] : [0,1]
  const link = (m: Mode, s: Sport) => m === 'solo' && s === 'tennis' ? '/court/' : '?play=' + m + '&sport=' + s
  const label = sport === 'tennis' ? 'Tennis' : 'Table tennis'
  const chip = (p: Seat) => `<span class="tag">${pet(p)} P${p+1}</span>`
  root.innerHTML = `
    <section id="arena" hidden>
      ${players.map(p=>`<div class="screen p${p}${mode === 'online' && p === Number(guest) ? ' you' : ''}"><canvas aria-label="Player ${p+1} view"></canvas>
        <div class="badge">${chip(p)}<span class="points">0</span></div><div class="call"></div></div>`).join('')}
      <div id="strip">${label} · First to 5</div>
      <div id="banner" role="status" hidden></div>
    </section>
    <section id="lobby">
      <div class="sports" aria-label="Choose sport">${guest ? label :
        (['tennis','table'] as Sport[]).map(s=>`<a href="${link(mode,s)}" aria-current="${s===sport}">${s==='tennis'?'Tennis':'Table tennis'}</a>`).join('')}</div>
      <h1>${solo?'Pair your phone':guest?'Join the match':mode==='online'?'Invite a friend':'Choose your side'}</h1>
      <div class="modes">${guest ? 'Online · You are P2' :
        (['solo','local','online'] as Mode[]).map((m,i)=>`<a href="${link(m,sport)}" aria-current="${m===mode}">${['Solo','Same screen','Online'][i]}</a>`).join('')}</div>
      <div class="seats">
        ${players.map(p=>`<section class="seat p${p}" aria-label="Player ${p+1}">
          <div class="player">${pet(p)}Player ${p+1}</div>
          <div class="socket"></div>
          <div class="caption" role="status"></div>
        </section>`).join('')}
      </div>
      <div id="instructions" role="status"></div>
    </section>
    <a class="home" href="/court/" aria-label="Back to solo court">‹ Home</a>
    <button id="mute" aria-pressed="false">Sound off</button>`
  document.body.replaceChildren(root)
  return root
}
