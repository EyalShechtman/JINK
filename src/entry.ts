import './style.css'

const mode = new URLSearchParams(location.search).get('play')
if (mode === 'local' || mode === 'online' || mode === 'solo') {
  void import('./multiplayer').then(({ lobby }) => lobby(mode))
} else {
  void import('./main')
}
