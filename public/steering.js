// The face sets the outgoing normal. Tangential impulse over the drive
// approximates cross-body travel, with less influence than the normal.
// Bound the effect of a single practice stroke and soften early estimates.
export function contactAim(contact, practice) {
  const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v))
  const center = clamp(practice?.angle ?? 0, Math.PI / 7)
  const across = contact.travel - (practice?.travel ?? 0)
  const offset = contact.angle - center + .26 * clamp(across, 1.5)
  const error = Math.max(0, Math.abs(offset) - .04)
  return error ? Math.sign(offset) * Math.tanh(error / .38) : 0
}

// Use the face pointing downcourt, with a quiet zone around square.
export function steer(glassRight, face) {
  const right = face === 'screen' ? glassRight : -glassRight
  if (Math.abs(right) <= .04) return 0
  return Math.sign(right) * Math.min(1, (Math.abs(right) - .04) / .38)
}
