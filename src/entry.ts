import './style.css'

function show() { document.body.style.visibility = '' }

const params = new URLSearchParams(location.search)
const mode = params.get('play')
if (mode === 'local' || mode === 'online' || mode === 'solo') {
  void import('./multiplayer').then(({ lobby }) => lobby(mode)).finally(show)
} else if (mode === 'rally' || ['beat', 'seed', 'record', 'debug', 'trace', 'stats'].some(key => params.has(key))) {
  void import('./main').then(() => {
    if (mode === 'rally') document.getElementById('phone')!.click()
  }).finally(show)
} else {
  void import('./home').then(({ home }) => home()).finally(show)
}
