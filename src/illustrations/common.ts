import type { Tempo, TimeOfDay } from '../../shared/protocol.ts'

/*
 * Shared drawing kit. Every part is a fixed drawing; only enum tags pick
 * parts and colours, so output never contains user or model text and is
 * safe to inline as markup.
 */

export const ink = '#3a2815'
export const parchment = '#f3e6c4'
export const gold = '#c8962e'
export const skin = '#f0c9a0'
export const steel = '#aab0b6'
export const line = `stroke="${ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`
export const thin = `stroke="${ink}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`
export const groundY = 228

export type Ctx = {
  accent: string
  time: TimeOfDay
  tempo: Tempo
  rand: () => number
}

/** Draws one theme's parts. Characters and props are drawn around (0, 0) = feet. */
export type ThemeArt = {
  sky: Record<TimeOfDay, string>
  ground: Record<TimeOfDay, string>
  /** Backdrops that paint the whole frame themselves (e.g. underwater). */
  enclosed?: readonly string[]
  /** Stars at every time of day (space). */
  starry?: boolean
  standY?: (backdrop: string) => number
  backdrop: (id: string, ctx: Ctx) => string
  character: (id: string, ctx: Ctx) => string
  prop: (id: string, ctx: Ctx, backdrop: string) => string
  /** Some props sit at a fixed spot (a flag on the castle, a boat at sea). */
  propAt?: (id: string, backdrop: string) => [number, number] | null
}

export const at = (x: number, y: number, body: string, scale = 1) =>
  `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})${scale === 1 ? '' : ` scale(${scale})`}">${body}</g>`

const hillAmplitude: Record<Tempo, number> = { calm: 5, steady: 11, lively: 18 }

export function hills(ctx: Ctx, baseY: number, fill: string, stroke = line) {
  const amp = hillAmplitude[ctx.tempo]
  let d = `M0 ${baseY}`
  for (let x = 0; x < 400; x += 80) {
    const peak = baseY - amp - ctx.rand() * amp
    d += ` Q${x + 40} ${peak.toFixed(1)} ${x + 80} ${baseY}`
  }
  return `<path d="${d} V300 H0 Z" fill="${fill}" ${stroke}/>`
}

export function pine(x: number, y: number, s: number, fill = '#3f6b45', snow = false) {
  const caps = snow
    ? `<path d="M-15 -54 L0 -80 L15 -54 Q8 -58 0 -54 Q-8 -58 -15 -54 Z M-21 -34 L-10 -46 Q0 -40 10 -46 L21 -34 Q10 -38 0 -34 Q-10 -38 -21 -34 Z" fill="#fbfdff" ${thin}/>`
    : ''
  return at(x, y,
    `<rect x="-4" y="-14" width="8" height="14" fill="#6b4a2b" ${line}/>` +
    `<path d="M-26 -14 L0 -44 L26 -14 Z M-21 -34 L0 -62 L21 -34 Z M-15 -54 L0 -80 L15 -54 Z" fill="${fill}" ${line}/>` +
    caps, s)
}

/** A round broadleaf tree. */
export function oak(x: number, y: number, s: number, leaf = '#6f8f55') {
  return at(x, y,
    `<path d="M-7 0 C-5 -14 -6 -26 -4 -40 H4 C6 -26 5 -14 7 0 Z" fill="#7a5532" ${line}/>` +
    `<path d="M-34 -50 C-44 -70 -26 -92 -8 -84 C0 -100 26 -96 30 -78 C46 -72 44 -48 28 -44 C20 -32 -26 -32 -34 -50 Z" fill="${leaf}" ${line}/>` +
    `<path d="M-14 -62 q6 -6 12 0 M10 -70 q6 -6 12 0" fill="none" ${thin} opacity=".5"/>`, s)
}

export function sun(cx: number, cy: number) {
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6
    return `M${(cx + Math.cos(a) * 26).toFixed(1)} ${(cy + Math.sin(a) * 26).toFixed(1)} L${(cx + Math.cos(a) * 36).toFixed(1)} ${(cy + Math.sin(a) * 36).toFixed(1)}`
  }).join(' ')
  return `<path d="${rays}" ${line}/><circle cx="${cx}" cy="${cy}" r="20" fill="${gold}" ${line}/>` +
    `<path d="M${cx - 8} ${cy - 3} h3 M${cx + 5} ${cy - 3} h3 M${cx - 6} ${cy + 6} q6 5 12 0" fill="none" ${line}/>`
}

export function moon(cx: number, cy: number, skyFill: string) {
  return `<circle cx="${cx}" cy="${cy}" r="22" fill="${gold}" ${line}/>` +
    `<circle cx="${cx + 10}" cy="${cy - 7}" r="19" fill="${skyFill}"/>`
}

export function smallStar(x: number, y: number, r: number) {
  const p = (dx: number, dy: number) => `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`
  return `<path d="M${p(0, -r * 2)} L${p(r * 0.5, -r * 0.5)} L${p(r * 2, 0)} L${p(r * 0.5, r * 0.5)} L${p(0, r * 2)} L${p(-r * 0.5, r * 0.5)} L${p(-r * 2, 0)} L${p(-r * 0.5, -r * 0.5)} Z" fill="#f3d27a"/>`
}

export function bigStar(x: number, y: number) {
  const points = Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 === 0 ? 18 : 7
    const a = (i * Math.PI) / 8 - Math.PI / 2
    return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`
  }).join(' ')
  return `<polygon points="${points}" fill="${gold}" ${line}/>`
}

export function eye(x: number, y: number, r = 2) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/>`
}

export function smile(x: number, y: number, w = 6) {
  return `<path d="M${x - w / 2} ${y} q${w / 2} ${w / 2.5} ${w} 0" fill="none" ${thin}/>`
}

export function seeded(seed: number) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), t | 1)
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
