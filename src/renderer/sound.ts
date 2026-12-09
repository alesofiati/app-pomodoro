/**
 * Som curto de fim de etapa, gerado com Web Audio (sem arquivo, funciona offline).
 * Duas notas suaves subindo.
 */
export function playChime(): void {
  const ctx = new AudioContext()
  const notes = [
    { freq: 880, at: 0 },
    { freq: 1318.5, at: 0.18 },
  ]
  for (const { freq, at } of notes) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    const start = ctx.currentTime + at
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.25, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + 0.65)
  }
  setTimeout(() => void ctx.close(), 1200)
}
