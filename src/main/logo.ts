/**
 * Logo do canvas ("Logo e guia de uso") desenhada em pixels, sem dependências:
 * - ícone do app: anel do timer com abertura de 80° no topo e a folha de tomate;
 * - ícone da bandeja: o mesmo anel, numa cor só, com um ponto no lugar da folha.
 * Usado pelo processo principal (bandeja) e por scripts/generate-icon.mjs.
 * Sem imports: o script roda este arquivo direto no Node (type stripping).
 */

type Rgb = readonly [number, number, number]

type Shape =
  | { kind: 'roundRect'; x: number; y: number; w: number; h: number; r: number; color: Rgb }
  | {
      kind: 'arc'
      cx: number
      cy: number
      r: number
      width: number
      startDeg: number
      sweepDeg: number
      color: Rgb
    }
  | { kind: 'polygon'; points: readonly (readonly [number, number])[]; color: Rgb }
  | { kind: 'segment'; x1: number; y1: number; x2: number; y2: number; width: number; color: Rgb }
  | { kind: 'disc'; cx: number; cy: number; r: number; color: Rgb }

/** Desenho num quadrado de lado `size`, formas na ordem de pintura. */
interface Scene {
  size: number
  shapes: readonly Shape[]
}

export function hexToRgb(hex: string): Rgb {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

function cubic(
  p0: readonly [number, number],
  p1: readonly [number, number],
  p2: readonly [number, number],
  p3: readonly [number, number],
  steps = 32,
): [number, number][] {
  const out: [number, number][] = []
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    const a = u * u * u
    const b = 3 * u * u * t
    const c = 3 * u * t * t
    const d = t * t * t
    out.push([
      a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
      a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    ])
  }
  return out
}

/** Abertura de 80° no topo: o traço começa em -50° e percorre 280° (SVG: rotate(-50), dasharray). */
const RING_START = -50
const RING_SWEEP = 280

/** Ícone do app (LogoMark), em 512 de lado. */
export function appIconScene(opts: { background?: boolean } = {}): Scene {
  const ring = hexToRgb('#FF6B57')
  const leaf = hexToRgb('#3FCFB0')
  const shapes: Shape[] = []
  if (opts.background ?? true) {
    shapes.push({
      kind: 'roundRect',
      x: 0,
      y: 0,
      w: 512,
      h: 512,
      r: 114,
      color: hexToRgb('#16171C'),
    })
  }
  shapes.push({
    kind: 'arc',
    cx: 256,
    cy: 276,
    r: 150,
    width: 52,
    startDeg: RING_START,
    sweepDeg: RING_SWEEP,
    color: ring,
  })
  const tip = [256, 134] as const
  shapes.push({
    kind: 'polygon',
    points: [
      tip,
      ...cubic(tip, [236, 104], [206, 96], [184, 104]),
      ...cubic([184, 104], [196, 128], [226, 140], tip),
    ],
    color: leaf,
  })
  shapes.push({
    kind: 'polygon',
    points: [
      tip,
      ...cubic(tip, [276, 104], [306, 96], [328, 104]),
      ...cubic([328, 104], [316, 128], [286, 140], tip),
    ],
    color: leaf,
  })
  shapes.push({ kind: 'segment', x1: 256, y1: 136, x2: 256, y2: 106, width: 12, color: leaf })
  return { size: 512, shapes }
}

/** Ícone da bandeja (TrayMark), em 32 de lado, numa cor só. */
export function trayIconScene(hex: string): Scene {
  const color = hexToRgb(hex)
  return {
    size: 32,
    shapes: [
      {
        kind: 'arc',
        cx: 16,
        cy: 17,
        r: 10.5,
        width: 4,
        startDeg: RING_START,
        sweepDeg: RING_SWEEP,
        color,
      },
      { kind: 'disc', cx: 16, cy: 4.5, r: 2.2, color },
    ],
  }
}

function insidePolygon(x: number, y: number, pts: readonly (readonly [number, number])[]): boolean {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i] as readonly [number, number]
    const [xj, yj] = pts[j] as readonly [number, number]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function distToSegment(
  x: number,
  y: number,
  s: { x1: number; y1: number; x2: number; y2: number },
): number {
  const dx = s.x2 - s.x1
  const dy = s.y2 - s.y1
  const len2 = dx * dx + dy * dy
  const t = len2 ? Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / len2)) : 0
  return Math.hypot(x - (s.x1 + t * dx), y - (s.y1 + t * dy))
}

function contains(shape: Shape, x: number, y: number): boolean {
  switch (shape.kind) {
    case 'roundRect': {
      const { r } = shape
      const cx = Math.min(Math.max(x, shape.x + r), shape.x + shape.w - r)
      const cy = Math.min(Math.max(y, shape.y + r), shape.y + shape.h - r)
      return (
        x >= shape.x &&
        x <= shape.x + shape.w &&
        y >= shape.y &&
        y <= shape.y + shape.h &&
        Math.hypot(x - cx, y - cy) <= r
      )
    }
    case 'disc':
      return Math.hypot(x - shape.cx, y - shape.cy) <= shape.r
    case 'segment':
      return distToSegment(x, y, shape) <= shape.width / 2
    case 'polygon':
      return insidePolygon(x, y, shape.points)
    case 'arc': {
      const half = shape.width / 2
      const dx = x - shape.cx
      const dy = y - shape.cy
      // Pontas arredondadas.
      for (const deg of [shape.startDeg, shape.startDeg + shape.sweepDeg]) {
        const a = (deg * Math.PI) / 180
        if (Math.hypot(dx - Math.cos(a) * shape.r, dy - Math.sin(a) * shape.r) <= half) return true
      }
      if (Math.abs(Math.hypot(dx, dy) - shape.r) > half) return false
      // Ângulo em coordenadas de tela (y para baixo): cresce no sentido horário, como no SVG.
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI
      const rel = (((deg - shape.startDeg) % 360) + 360) % 360
      return rel <= shape.sweepDeg
    }
  }
}

/**
 * Rasteriza a cena em `size`×`size` pixels, com supersampling para bordas suaves.
 * `order` define a ordem dos canais: RGBA (PNG) ou BGRA (nativeImage.createFromBitmap).
 */
export function rasterize(
  scene: Scene,
  size: number,
  order: 'rgba' | 'bgra' = 'rgba',
  ss = 4,
): Buffer {
  const buf = Buffer.alloc(size * size * 4)
  const scale = scene.size / size
  const shapes = [...scene.shapes].reverse() // a última pintada fica por cima
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0
      let g = 0
      let b = 0
      let hits = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = (px + (sx + 0.5) / ss) * scale
          const y = (py + (sy + 0.5) / ss) * scale
          const shape = shapes.find((s) => contains(s, x, y))
          if (!shape) continue
          r += shape.color[0]
          g += shape.color[1]
          b += shape.color[2]
          hits++
        }
      }
      const i = (py * size + px) * 4
      const [c0, c2] = order === 'rgba' ? [r, b] : [b, r]
      buf[i] = hits ? Math.round(c0 / hits) : 0
      buf[i + 1] = hits ? Math.round(g / hits) : 0
      buf[i + 2] = hits ? Math.round(c2 / hits) : 0
      buf[i + 3] = Math.round((hits / (ss * ss)) * 255)
    }
  }
  return buf
}
