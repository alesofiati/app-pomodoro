// Gera build/icon.png (512×512): fundo escuro arredondado com o anel do timer.
// Ícone provisório, nas cores do canvas. Troque o arquivo quando houver um definitivo.
// Uso: node scripts/generate-icon.mjs
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const SIZE = 512
const SS = 4 // supersampling por eixo, para bordas suaves
const BG = [0x16, 0x17, 0x1c]
const TRACK = [0x24, 0x26, 0x2e]
const FOCUS = [0xff, 0x6b, 0x57]

const CORNER = 112
const RING_R = 168
const RING_W = 46
// Arco aceso: de 12h no sentido horário, 75% da volta (o timer esvaziando).
const ARC = 0.75

function insideRoundedSquare(x, y) {
  const cx = Math.min(Math.max(x, CORNER), SIZE - CORNER)
  const cy = Math.min(Math.max(y, CORNER), SIZE - CORNER)
  return Math.hypot(x - cx, y - cy) <= CORNER
}

function sample(x, y) {
  if (!insideRoundedSquare(x, y)) return null
  const dx = x - SIZE / 2
  const dy = y - SIZE / 2
  const d = Math.hypot(dx, dy)
  // Ângulo a partir de 12h, sentido horário, de 0 a 1.
  const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1
  // Pontas arredondadas do arco (antes do trilho, para ficarem por cima).
  for (const t of [0, ARC]) {
    const a = t * 2 * Math.PI
    const ex = Math.sin(a) * RING_R
    const ey = -Math.cos(a) * RING_R
    if (Math.hypot(dx - ex, dy - ey) <= RING_W / 2) return FOCUS
  }
  const onRing = Math.abs(d - RING_R) <= RING_W / 2
  if (onRing) return turn <= ARC ? FOCUS : TRACK
  return BG
}

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1))
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0 // filtro "none"
  for (let x = 0; x < SIZE; x++) {
    let r = 0,
      g = 0,
      b = 0,
      a = 0
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const c = sample(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS)
        if (!c) continue
        r += c[0]
        g += c[1]
        b += c[2]
        a++
      }
    }
    const i = y * (SIZE * 4 + 1) + 1 + x * 4
    raw[i] = a ? Math.round(r / a) : 0
    raw[i + 1] = a ? Math.round(g / a) : 0
    raw[i + 2] = a ? Math.round(b / a) : 0
    raw[i + 3] = Math.round((a / (SS * SS)) * 255)
  }
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8 // bits por canal
ihdr[9] = 6 // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])
writeFileSync(new URL('../build/icon.png', import.meta.url), png)
console.log(`build/icon.png gerado (${png.length} bytes)`)
