import { eye, gold, ink, line, parchment, smile, thin, type Ctx, type ThemeArt } from '../common.ts'

const water = { day: '#86b7c6', dusk: '#8a9fb8', night: '#3b5d82' }
const seabedY = 258

function underwater(ctx: Ctx, extra: string) {
  const rays = [40, 150, 270].map((x) =>
    `<path d="M${x} 0 L${x + 40} 0 L${x + 90} ${seabedY} L${x + 30} ${seabedY} Z" fill="#ffffff" opacity="${ctx.time === 'night' ? 0.04 : 0.12}"/>`,
  ).join('')
  const bubbles = Array.from({ length: 8 }, () => {
    const x = 20 + ctx.rand() * 360
    const y = 30 + ctx.rand() * 170
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2 + ctx.rand() * 4).toFixed(1)}" fill="none" stroke="${parchment}" stroke-width="1.4" opacity=".8"/>`
  }).join('')
  return `<rect width="400" height="300" fill="${water[ctx.time]}"/>` + rays + extra +
    `<path d="M0 ${seabedY} Q100 ${seabedY - 10} 200 ${seabedY} T400 ${seabedY - 4} V300 H0 Z" fill="#e0cf9c" ${line}/>` +
    `<path d="M40 276 q6 -3 12 0 M180 284 q6 -3 12 0 M310 274 q6 -3 12 0" fill="none" ${thin} opacity=".4"/>` +
    bubbles
}

function coral(x: number, color: string, s = 1) {
  return `<g transform="translate(${x} ${seabedY + 4}) scale(${s})">` +
    `<path d="M0 0 C-2 -20 -14 -26 -16 -44 M0 -14 C6 -28 16 -30 18 -50 M-8 -30 C-18 -36 -24 -34 -28 -40 M10 -32 C2 -44 6 -54 4 -62" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>` +
    `</g>`
}

function kelp(x: number, h: number, sway: number) {
  let d = `M${x} ${seabedY + 4}`
  for (let y = seabedY; y > seabedY - h; y -= 30) d += ` q${sway} -15 0 -30`
  return `<path d="${d}" fill="none" stroke="#5f8a4f" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="#7fa565" stroke-width="2" stroke-linecap="round" opacity=".7"/>`
}

/** Sea turtle; also used for the turtle spirit animal. */
export function turtleBody() {
  const plates = 'M-14 -28 l8 -6 l8 6 l-8 6 Z M4 -28 l8 -6 l8 6 l-8 6 Z M-6 -18 l8 -6 l8 6 l-8 6 Z'
  return `<path d="M-34 -14 C-46 -8 -50 0 -42 2 C-36 0 -30 -6 -26 -10 Z M18 -10 C30 -4 34 6 26 6 C20 4 14 -2 12 -6 Z" fill="#7fa565" ${line}/>` +
    `<path d="M30 -24 C40 -30 52 -24 50 -16 C46 -10 36 -12 30 -16 Z" fill="#7fa565" ${line}/>` +
    eye(44, -21) + `<path d="M46 -16 q2 2 4 0" fill="none" ${thin}/>` +
    `<path d="M-34 -14 C-32 -44 28 -44 32 -14 Z" fill="#8a6a3c" ${line}/>` +
    `<path d="${plates}" fill="#b08a4c" ${thin}/>` +
    `<path d="M-36 -14 H34" ${line}/>`
}

/** Baby whale; also used for the whale spirit animal. */
export function whaleBody() {
  return `<path d="M-60 -34 C-70 -46 -80 -46 -84 -40 C-78 -36 -72 -32 -66 -30 C-72 -26 -80 -20 -78 -14 C-72 -14 -64 -22 -58 -28 Z" fill="#5a7fa8" ${line}/>` +
    `<path d="M-60 -30 C-50 -60 30 -66 50 -36 C58 -24 50 -6 30 -4 L-30 -6 C-50 -8 -60 -18 -60 -30 Z" fill="#5a7fa8" ${line}/>` +
    `<path d="M-30 -6 C-10 -2 20 -2 34 -6 C40 -10 44 -16 46 -20 C30 -16 -10 -14 -30 -6 Z" fill="#d6e2ea" ${thin}/>` +
    `<path d="M-14 -8 v-6 M-2 -7 v-7 M10 -7 v-7 M22 -8 v-6" ${thin} opacity=".5"/>` +
    eye(30, -30, 2.6) + smile(38, -20, 8) +
    `<path d="M0 -14 C4 -4 14 0 18 -2 C14 -8 8 -12 0 -14 Z" fill="#4a6c92" ${thin}/>` +
    `<path d="M8 -58 C4 -70 -2 -74 -8 -72 M8 -58 C10 -70 18 -74 22 -70" fill="none" stroke="${parchment}" stroke-width="2.5" stroke-linecap="round"/>`
}

export const sea: ThemeArt = {
  sky: { day: '#dfeaea', dusk: '#f0cfa2', night: '#3a5280' },
  ground: { day: '#e0cf9c', dusk: '#d8c08c', night: '#a89b7a' },
  enclosed: ['reef', 'kelp', 'shipwreck'],
  // On the shore, sea creatures float in the shallows just past the waterline.
  standY: (backdrop) => (backdrop === 'shore' ? 244 : 232),

  backdrop(id, ctx) {
    switch (id) {
      case 'reef':
        return underwater(ctx,
          coral(50, '#e08a7a') + coral(110, '#e8b25a', 0.8) + coral(300, '#c96f8f', 1.1) + coral(360, '#e08a7a', 0.7) +
          `<path d="M170 ${seabedY + 2} C172 ${seabedY - 24} 230 ${seabedY - 24} 232 ${seabedY + 2} Z" fill="#d79b6b" ${line}/>` +
          `<path d="M182 ${seabedY - 4} q8 -10 16 0 q8 -10 16 0" fill="none" ${thin} opacity=".6"/>`)
      case 'kelp':
        return underwater(ctx,
          kelp(30, 230, 12) + kelp(70, 180, -10) + kelp(120, 250, 10) + kelp(290, 220, -12) + kelp(340, 260, 10) + kelp(380, 170, -8))
      case 'shipwreck':
        return underwater(ctx,
          `<g transform="rotate(-8 260 ${seabedY})">` +
          `<path d="M170 ${seabedY - 4} L190 ${seabedY - 60} H340 L360 ${seabedY - 8} Z" fill="#7a5532" ${line}/>` +
          `<path d="M186 ${seabedY - 42} H344 M180 ${seabedY - 24} H352" stroke="#5a3e24" stroke-width="2"/>` +
          `<circle cx="220" cy="${seabedY - 34}" r="7" fill="#35556f" ${line}/><circle cx="260" cy="${seabedY - 34}" r="7" fill="#35556f" ${line}/><circle cx="300" cy="${seabedY - 34}" r="7" fill="#35556f" ${line}/>` +
          `<path d="M262 ${seabedY - 60} V${seabedY - 170} M262 ${seabedY - 150} L230 ${seabedY - 120}" stroke="#5a3e24" stroke-width="5" stroke-linecap="round"/>` +
          `<path d="M266 ${seabedY - 160} C300 ${seabedY - 150} 300 ${seabedY - 110} 270 ${seabedY - 96}" fill="none" stroke="${parchment}" stroke-width="2" opacity=".7"/>` +
          `</g>` + kelp(60, 160, 10) + coral(380, '#e08a7a', 0.7))
      case 'shore': {
        const waves = [214, 232, 250].map((y) => {
          let d = `M0 ${y}`
          for (let x = 0; x < 400; x += 40) d += ` q10 -5 20 0 q10 5 20 0`
          return `<path d="${d}" fill="none" stroke="${parchment}" stroke-width="1.5" opacity=".7"/>`
        }).join('')
        return `<rect x="0" y="200" width="400" height="100" fill="#5c86ad"/><path d="M0 200 H400" ${line}/>` + waves +
          `<path d="M0 252 Q100 236 200 254 T400 250 V300 H0 Z" fill="#e0cf9c" ${line}/>` +
          `<path d="M30 252 C34 236 60 234 66 250 Z M340 250 C346 232 376 234 380 250 Z" fill="#9a8f80" ${line}/>`
      }
      default:
        return underwater(ctx, '')
    }
  },

  character(id, ctx) {
    switch (id) {
      case 'turtle':
        return turtleBody()
      case 'whale':
        return whaleBody()
      case 'octopus': {
        const arms = [-26, -15, -4, 7, 18, 28].map((x, i) =>
          `<path d="M${x} -26 C${x - 4} -12 ${x + 8} -8 ${x + (i % 2 ? 8 : -8)} 0 C${x + (i % 2 ? 12 : -12)} 2 ${x + (i % 2 ? 14 : -14)} -4 ${x + (i % 2 ? 12 : -12)} -6" fill="none" stroke="#b56c8e" stroke-width="7" stroke-linecap="round"/>`,
        ).join('')
        return arms +
          `<path d="M-30 -26 C-34 -70 34 -70 30 -26 Z" fill="#b56c8e" ${line}/>` +
          `<circle cx="-12" cy="-40" r="5" fill="${parchment}" ${thin}/><circle cx="10" cy="-40" r="5" fill="${parchment}" ${thin}/>` +
          eye(-11, -39, 2.4) + eye(11, -39, 2.4) + smile(0, -32, 10) +
          `<circle cx="-18" cy="-54" r="2.5" fill="#d79bb5"/><circle cx="16" cy="-58" r="2" fill="#d79bb5"/>` +
          `<path d="M-16 -66 Q0 -76 16 -66" fill="none" stroke="${ctx.accent}" stroke-width="3"/>`
      }
      case 'seahorse':
        return `<path d="M4 -20 C18 -18 20 -2 10 2 C2 4 -2 -4 4 -8" fill="none" stroke="#e0a54a" stroke-width="7" stroke-linecap="round"/>` +
          `<path d="M-6 -24 C-14 -40 -10 -60 4 -66 C16 -70 20 -60 14 -52 C22 -52 34 -50 34 -46 C26 -44 16 -44 12 -42 C16 -32 14 -22 4 -18 C-2 -16 -4 -20 -6 -24 Z" fill="#e0a54a" ${line}/>` +
          `<path d="M-8 -40 C-16 -40 -20 -34 -16 -28 C-12 -30 -8 -34 -8 -40 Z" fill="${ctx.accent}" ${thin}/>` +
          `<path d="M4 -66 l-2 -8 l6 4 l2 -7 l4 7" fill="none" ${thin}/>` +
          eye(10, -56) + `<path d="M-4 -46 h6 M-6 -36 h6 M-2 -28 h6" ${thin} opacity=".5"/>`
      default:
        return ''
    }
  },

  prop(id) {
    switch (id) {
      case 'shell':
        return `<path d="M0 0 L-20 -6 C-22 -30 22 -30 20 -6 Z" fill="#f0c4b4" ${line}/>` +
          `<path d="M0 0 L-12 -24 M0 0 L-4 -27 M0 0 L4 -27 M0 0 L12 -24" ${thin}/>` +
          `<path d="M-6 0 H6 L4 4 H-4 Z" fill="#e2a898" ${thin}/>`
      case 'chest':
        return `<rect x="-24" y="-24" width="48" height="24" fill="#8a5a33" ${line}/>` +
          `<path d="M-24 -24 C-24 -42 24 -42 24 -24 Z" fill="#9c6a3c" ${line}/>` +
          `<path d="M-24 -24 H24 M-12 -38 V0 M12 -38 V0" stroke="${gold}" stroke-width="3"/>` +
          `<rect x="-4" y="-28" width="8" height="9" fill="${gold}" ${thin}/>` +
          `<circle cx="-30" cy="-6" r="4" fill="${gold}" ${thin}/><circle cx="30" cy="-4" r="3.5" fill="${parchment}" ${thin}/>`
      case 'starfish': {
        const points = Array.from({ length: 10 }, (_, i) => {
          const r = i % 2 === 0 ? 16 : 6.5
          const a = (i * Math.PI) / 5 - Math.PI / 2
          return `${(Math.cos(a) * r).toFixed(1)},${(-14 + Math.sin(a) * r).toFixed(1)}`
        }).join(' ')
        return `<polygon points="${points}" fill="#e88a4a" ${line}/>` +
          `<circle cy="-14" r="1.5" fill="${ink}" opacity=".4"/><circle cx="-5" cy="-18" r="1.2" fill="${ink}" opacity=".3"/>`
      }
      default:
        return ''
    }
  },
}
