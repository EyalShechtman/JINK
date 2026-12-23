import './style.css'

function start() {
  const mode = new URLSearchParams(location.search).get('play')
  if (mode === 'local' || mode === 'online' || mode === 'solo') {
    void import('./multiplayer').then(({ lobby }) => lobby(mode))
  } else {
    void import('./main')
  }
}

// The QR controller has its own page. A phone opening the court link can
// hand it off without loading WebGL, creating a room or consuming an invite.
if (matchMedia('(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 500px)').matches) {
  const guide = document.getElementById('handoff')!
  guide.hidden = false
  const copy = guide.querySelector('button')!
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      copy.textContent = 'Link copied'
    } catch {
      copy.textContent = 'Copy the link from your address bar'
    }
  }
  guide.querySelector('button:last-of-type')!.addEventListener('click', () => {
    guide.hidden = true
    start()
  }, { once: true })
} else {
  start()
}

// Preserve an existing arcade room while Court owns the dedicated racket.
if(sessionStorage.getItem('party-host'))void import('./sdk/link').then(({connect})=>{
  const room=connect({role:'host'},seats=>{
    for(const s of seats)if(s.seat&&s.connected)room.send(s.seat,{type:'layout',slug:'court',modes:[],controls:[],
      status:'Scan the Court QR for your racket. Keep this tab for the arcade.'})
  },()=>{},()=>{})
})
