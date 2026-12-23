// Optional motion transport. The paired WebSocket remains the session owner.
globalThis.courtDirect = function courtDirect(role, socket, onPacket, onStatus, validate) {
  const host = role === 'host'
  const width = 392, limit = 120
  let peer, channel, timeout
  let closed = false, sent = false, received = false
  let parts = '', next = 0, count = 0

  function close() {
    if (closed) return
    closed = true
    clearTimeout(timeout)
    socket.removeEventListener?.('close', close)
    parts = ''
    channel?.close()
    peer?.close()
    onStatus?.(false)
  }

  // Rebuild packets on both boundaries so diagnostics and raw samples stay out.
  function motion(packet) {
    if (validate) return validate(packet) ? packet : undefined
    if (!packet) return
    const { type, seq, hand } = packet
    if (!Number.isSafeInteger(seq) || seq < 1 || (hand !== 'left' && hand !== 'right')) return
    const unit = n => Number.isFinite(n) && Math.abs(n) <= 1
    if (type === 'grip') {
      const { side, lift, roll } = packet
      if (![side, lift, roll].every(unit)) return
      return { type, seq, hand, side, lift, roll }
    } else if (type === 'contact') {
      if (unit(packet.aim)) return { type, seq, hand, aim: packet.aim }
    } else if (type === 'swing') {
      const { aim, spin, power, stroke } = packet
      if (unit(aim) && unit(spin) && unit(power) && power >= 0 &&
          (stroke === 'forehand' || stroke === 'backhand')) {
        return { type, seq, hand, aim, spin, power, stroke }
      }
    }
  }

  function send(packet) {
    if (host || closed || socket.readyState !== 1 || channel?.readyState !== 'open' ||
        channel.bufferedAmount > 0) return false
    const clean = motion(packet)
    if (!clean) return false
    try {
      channel.send(JSON.stringify(clean))
      return true
    } catch {
      close()
      return false
    }
  }

  function attach(stream) {
    if (closed || channel || stream.label !== 'motion' || stream.ordered || stream.maxRetransmits !== 0) {
      stream.close()
      return
    }
    channel = stream
    channel.onclose = channel.onerror = close
    if (host) channel.onmessage = ({ data }) => {
      if (closed || socket.readyState !== 1 || typeof data !== 'string' || data.length > 512) return
      let packet
      try { packet = motion(JSON.parse(data)) } catch { return }
      if (packet) onPacket(packet)
    }
    function opened() {
      if (closed) return
      clearTimeout(timeout)
      channel.onopen = null
      onStatus?.(true)
    }
    if (channel.readyState === 'open') opened()
    else channel.onopen = opened
  }

  // One SDP per direction, including all ICE candidates. Fixed-width ASCII
  // framing keeps even escaped SDP below the relay's 512-byte envelope.
  function publish() {
    if (closed || sent || peer.iceGatheringState !== 'complete' || !peer.localDescription) return
    sent = true
    try {
      const sdp = peer.localDescription.sdp
      if (!sdp || sdp.length > width * limit * 3 / 4 || socket.readyState !== 1) return close()
      const encoded = btoa(sdp)
      const total = Math.ceil(encoded.length / width)
      const digits = n => String(n).padStart(3, '0')
      for (let i = 0; i < total; i++) {
        const data = digits(i) + digits(total) + encoded.slice(i * width, (i + 1) * width)
        socket.send(JSON.stringify({ type: 'signal', data }))
      }
    } catch { close() }
  }

  async function describe() {
    const description = host ? await peer.createOffer() : await peer.createAnswer()
    if (closed) return
    await peer.setLocalDescription(description)
    publish()
  }

  async function accept(sdp) {
    const media = sdp.match(/^m=.*$/gm)
    if (media?.length !== 1 || !media[0].startsWith('m=application ')) return close()
    await peer.setRemoteDescription({ type: host ? 'answer' : 'offer', sdp })
    if (!closed && !host) await describe()
  }

  function signal(msg) {
    if (closed || received || msg?.type !== 'signal') return
    const data = msg.data
    if ((host && !sent) || typeof data !== 'string' || data.length > width + 6 ||
        !/^\d{6}[A-Za-z0-9+/]+={0,2}$/.test(data)) return close()
    const index = Number(data.slice(0, 3)), total = Number(data.slice(3, 6))
    if (index !== next || total <= index || total > limit || (next && total !== count) ||
        (index < total - 1 && data.length !== width + 6)) return close()
    count = total
    parts += data.slice(6)
    if (++next !== count) return
    received = true
    try { accept(atob(parts)).catch(close) } catch { close() }
    parts = ''
  }

  try {
    if ((!host && role !== 'phone') || socket.readyState !== 1) throw new Error()
    peer = new RTCPeerConnection({ iceServers: [] })
    timeout = setTimeout(close, 15000)
    socket.addEventListener?.('close', close)
    peer.onicegatheringstatechange = publish
    peer.onconnectionstatechange = peer.oniceconnectionstatechange = () => {
      const offline = state => ['failed', 'disconnected', 'closed'].includes(state)
      if (offline(peer.connectionState) || offline(peer.iceConnectionState)) close()
    }
    peer.ondatachannel = ({ channel }) => host ? channel.close() : attach(channel)
    if (host) {
      attach(peer.createDataChannel('motion', { ordered: false, maxRetransmits: 0 }))
      describe().catch(close)
    }
  } catch { close() }
  return { signal, send, close }
}
