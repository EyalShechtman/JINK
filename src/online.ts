const invite = /^[a-f0-9]{80}$/
const encoder = new TextEncoder()

export function openMatch(
  token: string | null,
  onInvite: (token: string) => void,
  onConnected: () => void,
  onData: (data: unknown) => void,
  onClose: (message: string) => void,
): { send(data: unknown): void, close(): void } {
  let closed = false
  let paired = false
  let ws: WebSocket | undefined

  function close(message?: string) {
    if (closed) return
    closed = true
    ws?.close()
    if (message) onClose(message)
  }

  const connection = {
    close: () => close(),
    send(data: unknown) {
      if (!paired || closed || !ws || ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > 10240) return
      if (!data || typeof data !== 'object' || Array.isArray(data)) return
      let raw: string
      try { raw = JSON.stringify(data) } catch { return }
      if (raw?.startsWith('{') && raw.length <= 5120 && encoder.encode(raw).length <= 5120) ws.send(raw)
    },
  }

  if (token !== null && !invite.test(token)) {
    queueMicrotask(() => close('Invalid match link.'))
    return connection
  }
  const url = new URL('/match', location.href)
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  // Route by public room ID. Send the secret only inside the socket.
  if (token) url.searchParams.set('room', token.slice(0, 32))
  const socket = ws = new WebSocket(url.href)
  socket.onopen = () => {
    if (!closed) socket.send(JSON.stringify(token ? { type: 'join', token } : { type: 'host' }))
  }
  socket.onmessage = ({ data }) => {
    if (closed) return
    let msg
    try { msg = JSON.parse(data) } catch { return close('Invalid match message.') }
    if (paired) return onData(msg)
    if (msg?.paired === true) {
      paired = true
      onConnected()
    } else if (!token && typeof msg?.token === 'string' && invite.test(msg.token)) {
      onInvite(msg.token)
    } else close('Invalid match response.')
  }
  socket.onclose = ({ code }) => {
    if (code === 4001) close('Match link expired.')
    else if (!paired && token && code === 1008) close('Match link expired or already used.')
    else close(paired ? 'Match disconnected.' : 'Could not connect to match.')
  }
  return connection
}
