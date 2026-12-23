import { at, eye, gold, groundY, hills, ink, line, oak, parchment, smile, thin, type ThemeArt } from '../common.ts'
import { lantern } from './kingdom.ts'

const ground = { day: '#a7b878', dusk: '#a8955c', night: '#405443' }

function reeds(x: number, y: number) {
  return at(x, y,
    `<path d="M0 0 Q-2 -24 -6 -40 M6 0 Q8 -22 12 -34 M-6 0 Q-10 -18 -16 -28" fill="none" stroke="#5e7d45" stroke-width="2.5" stroke-linecap="round"/>` +
    `<rect x="-9" y="-50" width="6" height="14" rx="3" fill="#7a5532"/><rect x="9" y="-42" width="6" height="12" rx="3" fill="#7a5532"/>`)
}

/** Rabbit body; also used for the hare spirit animal. */
export function rabbitBody(fur: string, coat: string) {
  return `<ellipse cx="-14" cy="-14" rx="6" ry="6" fill="${parchment}" ${line}/>` +
    `<ellipse cy="-18" rx="14" ry="18" fill="${fur}" ${line}/>` +
    `<path d="M-12 -24 Q0 -16 12 -24 L10 -8 Q0 -4 -10 -8 Z" fill="${coat}" ${thin}/>` +
    `<path d="M-6 -48 C-12 -66 -10 -78 -5 -78 C0 -78 0 -62 -1 -48 Z M4 -48 C4 -64 8 -76 13 -74 C17 -72 12 -58 8 -46 Z" fill="${fur}" ${line}/>` +
    `<path d="M-5 -52 C-8 -64 -7 -72 -5 -72 M8 -52 C9 -62 11 -68 12 -68" fill="none" stroke="#e7b9a6" stroke-width="2.5" stroke-linecap="round"/>` +
    `<circle cy="-42" r="12" fill="${fur}" ${line}/>` +
    eye(-4, -44) + eye(5, -44) + `<circle cx="0.5" cy="-39" r="1.6" fill="#d9877a"/>` + smile(0.5, -36, 5) +
    `<path d="M-6 -2 h-4 M6 -2 h4" ${line}/>`
}

export const woodland: ThemeArt = {
  sky: { day: '#e6ece0', dusk: '#efd3a8', night: '#3d5577' },
  ground,

  backdrop(id, ctx) {
    const g = ground[ctx.time]
    switch (id) {
      case 'woods':
        return hills(ctx, groundY - 18, '#93a86c') +
          oak(40, groundY - 4, 1.05) + oak(350, groundY - 2, 1.15) + oak(290, groundY - 14, 0.8, '#7d9a5e') +
          oak(105, groundY - 16, 0.75, '#7d9a5e') + hills(ctx, groundY + 4, g)
      case 'pond': {
        const water = ctx.time === 'night' ? '#4d6b84' : '#86a9b8'
        return hills(ctx, groundY - 14, '#b3c28a') + hills(ctx, groundY + 2, g) +
          `<ellipse cx="200" cy="262" rx="170" ry="28" fill="${water}" ${line}/>` +
          `<path d="M80 258 q20 -4 40 0 M240 270 q24 -4 48 0" fill="none" stroke="${parchment}" stroke-width="1.5" opacity=".7"/>` +
          `<path d="M120 266 a12 5 0 1 0 1 0 Z M290 256 a10 4 0 1 0 1 0 Z" fill="#6f9a55" ${thin}/>` +
          `<circle cx="296" cy="252" r="3" fill="#e7a0b6"/>` +
          reeds(40, 262) + reeds(368, 258)
      }
      case 'burrow': {
        const lit = ctx.time === 'night' ? '#f3d27a' : '#cfe0e6'
        return hills(ctx, groundY - 20, '#b3c28a') +
          `<path d="M60 ${groundY + 6} C70 120 330 120 340 ${groundY + 6} Z" fill="#9db06e" ${line}/>` +
          `<path d="M90 140 q10 -10 20 0 M270 138 q10 -10 20 0 M180 120 q10 -10 20 0" fill="none" ${thin} opacity=".5"/>` +
          `<circle cx="88" cy="204" r="24" fill="#8a5a33" ${line}/>` +
          `<path d="M88 181 V227 M66 200 H110" stroke="#6b4426" stroke-width="2"/>` +
          `<circle cx="99" cy="206" r="3" fill="${gold}"/>` +
          `<circle cx="322" cy="196" r="12" fill="${lit}" ${line}/><path d="M322 184 V208 M310 196 H334" stroke="${ink}" stroke-width="1.5"/>` +
          `<rect x="252" y="128" width="12" height="30" fill="#8f8a80" ${line}/>` +
          hills(ctx, groundY + 6, g)
      }
      case 'garden': {
        const pickets = Array.from({ length: 13 }, (_, i) => {
          const x = 8 + i * 31
          return `<path d="M${x} ${groundY - 6} V${groundY - 40} l7 -8 l7 8 V${groundY - 6} Z" fill="${parchment}" ${thin}/>`
        }).join('')
        const plants = Array.from({ length: 9 }, (_, i) => {
          const x = 30 + i * 42 + ctx.rand() * 8
          const y = groundY + 26 + (i % 2) * 18
          return `<path d="M${x} ${y} q-10 -14 -2 -20 q4 8 2 20 q6 -16 14 -14 q-4 10 -14 14" fill="#6f9a55" ${thin}/>` +
            `<circle cx="${x + 2}" cy="${y - 4}" r="5" fill="#e0a54a" ${thin}/>`
        }).join('')
        return hills(ctx, groundY - 24, '#b3c28a') + pickets +
          `<path d="M0 ${groundY - 30} H400" stroke="${ink}" stroke-width="2"/>` +
          hills(ctx, groundY + 2, g) + plants
      }
      default:
        return hills(ctx, groundY, g)
    }
  },

  character(id, ctx) {
    const a = ctx.accent
    switch (id) {
      case 'rabbit':
        return rabbitBody('#c9b49a', a)
      case 'hedgehog': {
        let spikes = 'M-24 -8'
        for (let i = 0; i <= 10; i++) {
          const t = Math.PI - (i / 10) * Math.PI
          const r = i % 2 === 0 ? 30 : 22
          spikes += ` L${(Math.cos(t) * r).toFixed(1)} ${(-8 - Math.sin(t) * r * 0.85).toFixed(1)}`
        }
        return `<path d="${spikes} Z" fill="#7a5c3e" ${line}/>` +
          `<path d="M14 -8 C18 -24 30 -24 36 -10 L42 -8 L36 -4 C30 0 18 0 14 -8 Z" fill="#e2c3a0" ${line}/>` +
          `<circle cx="42" cy="-8" r="2.4" fill="${ink}"/>` + eye(28, -14, 1.8) +
          `<path d="M-14 -2 v4 M8 -2 v4" ${line}/>` +
          `<path d="M-12 -20 l4 -2 M0 -26 l4 -2 M-4 -14 l4 -2" ${thin} opacity=".6"/>`
      }
      case 'badger':
        return `<ellipse cx="-6" cy="-20" rx="28" ry="16" fill="#8d8f92" ${line}/>` +
          `<path d="M-30 -8 V0 M-12 -6 V0 M4 -6 V0 M18 -8 V0" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>` +
          `<path d="M16 -30 C24 -44 46 -40 50 -22 C44 -16 24 -14 16 -30 Z" fill="${parchment}" ${line}/>` +
          `<path d="M24 -38 C32 -36 42 -30 48 -24 M22 -26 C30 -24 40 -22 48 -22" stroke="${ink}" stroke-width="4" stroke-linecap="round" fill="none"/>` +
          `<circle cx="50" cy="-22" r="2.6" fill="${ink}"/>` +
          `<path d="M-34 -22 l-8 -4" ${line}/>` +
          `<path d="M-20 -30 q12 -6 24 0" fill="none" stroke="${a}" stroke-width="3"/>`
      case 'mouse':
        return `<path d="M-14 -8 C-30 -6 -34 -20 -26 -26" fill="none" stroke="#d9a5a0" stroke-width="2.5" stroke-linecap="round"/>` +
          `<path d="M-14 0 C-18 -22 -6 -36 4 -34 C14 -32 18 -16 14 0 Z" fill="#a9a29a" ${line}/>` +
          `<path d="M-10 -14 Q2 -8 12 -14" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/>` +
          `<circle cx="-4" cy="-44" r="8" fill="#a9a29a" ${line}/><circle cx="12" cy="-44" r="8" fill="#a9a29a" ${line}/>` +
          `<circle cx="-4" cy="-44" r="4" fill="#e7b9a6"/><circle cx="12" cy="-44" r="4" fill="#e7b9a6"/>` +
          `<path d="M-4 -36 C-2 -44 14 -44 18 -32 L22 -30 L16 -26 C6 -24 -4 -28 -4 -36 Z" fill="#a9a29a" ${line}/>` +
          `<circle cx="22" cy="-30" r="1.8" fill="${ink}"/>` + eye(10, -33, 1.6)
      default:
        return ''
    }
  },

  prop(id, ctx) {
    switch (id) {
      case 'mushroom':
        return `<path d="M-6 0 C-5 -10 -5 -16 -4 -20 H4 C5 -16 5 -10 6 0 Z" fill="${parchment}" ${line}/>` +
          `<path d="M-22 -18 C-20 -40 20 -40 22 -18 Z" fill="#c2493a" ${line}/>` +
          `<circle cx="-8" cy="-28" r="3" fill="${parchment}"/><circle cx="6" cy="-32" r="2.5" fill="${parchment}"/><circle cx="12" cy="-22" r="2" fill="${parchment}"/>`
      case 'basket':
        return `<path d="M-18 -26 C-18 -48 18 -48 18 -26" fill="none" stroke="#8a5a33" stroke-width="3"/>` +
          `<path d="M-22 -26 H22 L16 0 H-16 Z" fill="#c8964f" ${line}/>` +
          `<path d="M-19 -18 H19 M-17 -9 H17 M-8 -26 L-6 0 M8 -26 L6 0" stroke="#8a5a33" stroke-width="1.5"/>` +
          `<circle cx="-8" cy="-30" r="5" fill="#c2493a" ${thin}/><circle cx="4" cy="-31" r="5" fill="#8a3a5a" ${thin}/>`
      case 'flower':
        return `<path d="M0 0 V-34" stroke="#5e7d45" stroke-width="2.5"/><path d="M0 -14 q10 -8 14 0 q-8 6 -14 0" fill="#6f9a55" ${thin}/>` +
          [0, 72, 144, 216, 288].map((deg) => {
            const r = (deg * Math.PI) / 180
            return `<circle cx="${(Math.cos(r) * 7).toFixed(1)}" cy="${(-40 + Math.sin(r) * 7).toFixed(1)}" r="6" fill="${ctx.accent}" ${thin}/>`
          }).join('') + `<circle cy="-40" r="4" fill="${gold}" ${thin}/>`
      case 'lantern':
        return lantern(ctx)
      default:
        return ''
    }
  },
}

