/**
 * Ícone da bandeja desenhado em memória: um círculo na cor do modo atual.
 * Devolve pixels BGRA, o formato de nativeImage.createFromBitmap.
 */
export function circleBitmap(size: number, hex: string): Buffer {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const buf = Buffer.alloc(size * size * 4)
  const center = size / 2
  const radius = size * 0.4
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const d = Math.hypot(px + 0.5 - center, py + 0.5 - center)
      // Borda suavizada em 1 px.
      const alpha = Math.max(0, Math.min(1, radius - d + 0.5))
      const i = (py * size + px) * 4
      buf[i] = b
      buf[i + 1] = g
      buf[i + 2] = r
      buf[i + 3] = Math.round(alpha * 255)
    }
  }
  return buf
}
