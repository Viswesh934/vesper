import { eye, groundY, hills, ink, line, parchment, pine, thin, type Ctx, type ThemeArt } from '../common.ts'
import { foxBody } from './kingdom.ts'

const ground = { day: '#f2f5f8', dusk: '#ece0d6', night: '#bac6d6' }
const snowLine = `stroke="#7d8ca0" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`

/** Northern lights over every snowy scene at night. */
function aurora(ctx: Ctx) {
  if (ctx.time !== 'night') return ''
  return `<path d="M-10 120 C60 60 120 110 200 70 C270 36 330 80 410 40" fill="none" stroke="#8fe0b0" stroke-width="22" opacity=".28" stroke-linecap="round"/>` +
    `<path d="M-10 96 C70 50 140 90 210 56 C280 24 340 60 410 26" fill="none" stroke="#c49be0" stroke-width="12" opacity=".22" stroke-linecap="round"/>`
}

/** Bear walking on all fours; brown for the bear spirit animal. */
export function bearBody(fur: string) {
  return `<path d="M-36 -4 V-18 M-20 -2 V-16 M16 -2 V-16 M30 -4 V-18" stroke="${fur}" stroke-width="11" stroke-linecap="round"/>` +
    `<path d="M-36 -4 V-18 M-20 -2 V-16 M16 -2 V-16 M30 -4 V-18" fill="none" ${thin} opacity=".35"/>` +
    `<path d="M-44 -24 C-46 -46 -20 -54 4 -52 C26 -50 38 -42 40 -28 C42 -14 26 -10 0 -12 C-26 -12 -42 -12 -44 -24 Z" fill="${fur}" ${line}/>` +
    `<path d="M30 -40 C38 -54 58 -54 64 -40 C66 -32 58 -26 48 -26 C38 -26 30 -30 30 -40 Z" fill="${fur}" ${line}/>` +
    `<circle cx="38" cy="-50" r="5" fill="${fur}" ${line}/>` +
    `<circle cx="65" cy="-38" r="3" fill="${ink}"/>` + eye(52, -42, 2) +
    `<path d="M56 -32 q4 2 7 0" fill="none" ${thin}/>`
}

export const snow: ThemeArt = {
  sky: { day: '#e3ebf0', dusk: '#eed0b4', night: '#2f4870' },
  ground,

  backdrop(id, ctx) {
    const g = ground[ctx.time]
    switch (id) {
      case 'icefield':
        return aurora(ctx) +
          `<path d="M-10 ${groundY - 10} L70 120 L130 ${groundY - 20} L210 100 L300 ${groundY - 16} L360 130 L420 ${groundY - 10} Z" fill="#c9d6e4" ${snowLine}/>` +
          `<path d="M54 140 L70 120 L86 140 L76 136 L70 144 L62 136 Z M194 120 L210 100 L226 120 L216 116 L210 124 L202 116 Z" fill="#ffffff" ${snowLine}/>` +
          hills(ctx, groundY, g, snowLine) +
          `<path d="M250 ${groundY + 30} L280 ${groundY + 20} L330 ${groundY + 24} L320 ${groundY + 40} L262 ${groundY + 42} Z" fill="#bfe0ee" ${snowLine}/>`
      case 'igloo': {
        const rows = [-14, -30, -46].map((dy) => `M${150 - (dy === -46 ? -18 : dy === -30 ? -6 : 0)} ${groundY + 6 + dy} H${250 + (dy === -46 ? -18 : dy === -30 ? -6 : 0)}`).join(' ')
        const glow = ctx.time === 'night' ? '#f3d27a' : '#5b6c82'
        return aurora(ctx) + hills(ctx, groundY - 14, '#dfe7ef', snowLine) +
          `<path d="M140 ${groundY + 6} C140 ${groundY - 80} 260 ${groundY - 80} 260 ${groundY + 6} Z" fill="#f7fafc" ${snowLine}/>` +
          `<path d="${rows}" fill="none" stroke="#9aaabf" stroke-width="1.5"/>` +
          `<path d="M170 ${groundY - 14} v-14 M200 ${groundY - 30} v-14 M230 ${groundY - 14} v-14 M186 ${groundY + 2} v-14 M216 ${groundY + 2} v-14" stroke="#9aaabf" stroke-width="1.5"/>` +
          `<path d="M232 ${groundY + 6} C232 ${groundY - 26} 284 ${groundY - 26} 284 ${groundY + 6} Z" fill="#f7fafc" ${snowLine}/>` +
          `<path d="M246 ${groundY + 6} C246 ${groundY - 12} 270 ${groundY - 12} 270 ${groundY + 6} Z" fill="${glow}"/>` +
          hills(ctx, groundY + 6, g, snowLine)
      }
      case 'snowwood': {
        const trees = [30, 90, 310, 370, 250]
          .map((x, i) => pine(x, groundY - 4 + (i % 2) * 6, 0.9 + ctx.rand() * 0.4, '#4a6b5a', true))
          .join('')
        const flakes = Array.from({ length: 14 }, () =>
          `<circle cx="${(ctx.rand() * 400).toFixed(1)}" cy="${(ctx.rand() * 200).toFixed(1)}" r="${(1.5 + ctx.rand() * 2).toFixed(1)}" fill="#ffffff" opacity=".9"/>`,
        ).join('')
        return aurora(ctx) + hills(ctx, groundY - 14, '#dfe7ef', snowLine) + trees + hills(ctx, groundY + 6, g, snowLine) + flakes
      }
      default:
        return hills(ctx, groundY, g, snowLine)
    }
  },

  character(id, ctx) {
    const a = ctx.accent
    switch (id) {
      case 'polar-bear':
        return bearBody('#f4f1ea') + `<path d="M24 -36 Q30 -28 24 -20" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`
      case 'penguin':
        return `<path d="M-10 0 h-8 M10 0 h8" stroke="#e0a54a" stroke-width="4" stroke-linecap="round"/>` +
          `<path d="M-18 -4 C-26 -30 -16 -62 0 -62 C16 -62 26 -30 18 -4 Z" fill="#33404f" ${line}/>` +
          `<path d="M-11 -6 C-16 -26 -10 -48 0 -48 C10 -48 16 -26 11 -6 Z" fill="#f4f1ea"/>` +
          `<path d="M-18 -36 C-26 -28 -28 -18 -24 -14 M18 -36 C26 -28 28 -18 24 -14" fill="none" stroke="#33404f" stroke-width="6" stroke-linecap="round"/>` +
          `<circle cx="-5" cy="-50" r="2.6" fill="${parchment}"/><circle cx="5" cy="-50" r="2.6" fill="${parchment}"/>` +
          eye(-5, -50, 1.6) + eye(5, -50, 1.6) +
          `<path d="M-4 -45 L0 -40 L4 -45 Z" fill="#e0a54a" ${thin}/>` +
          `<path d="M-14 -38 Q0 -32 14 -38" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`
      case 'snow-fox':
        return foxBody('#f4f1ea', '#cfd8e2')
      case 'seal':
        return `<path d="M-40 -4 C-52 -10 -56 -2 -50 2 C-46 2 -42 0 -38 -2 Z" fill="#8f9bab" ${line}/>` +
          `<path d="M-40 -2 C-40 -20 -10 -28 14 -26 C30 -24 34 -10 28 0 Z" fill="#a4afbd" ${line}/>` +
          `<circle cx="26" cy="-30" r="14" fill="#a4afbd" ${line}/>` +
          eye(22, -34, 2.2) + eye(32, -34, 2.2) + `<ellipse cx="30" cy="-26" rx="3" ry="2" fill="${ink}"/>` +
          `<path d="M24 -26 h-10 M24 -24 h-9 M36 -26 h8 M36 -24 h7" ${thin} opacity=".6"/>` +
          `<path d="M2 -8 C6 0 14 2 16 0" fill="none" ${line}/>`
      default:
        return ''
    }
  },

  prop(id, ctx) {
    switch (id) {
      case 'sled':
        return `<path d="M-30 0 H26 C34 0 36 -8 30 -10" fill="none" stroke="#7a5532" stroke-width="3" stroke-linecap="round"/>` +
          `<path d="M-22 0 V-8 M14 0 V-8" stroke="#7a5532" stroke-width="3"/>` +
          `<rect x="-28" y="-16" width="50" height="8" rx="2" fill="#c2493a" ${line}/>` +
          `<path d="M-18 -16 V-8 M-6 -16 V-8 M6 -16 V-8" stroke="#8f2f24" stroke-width="1.5"/>`
      case 'snowman':
        return `<circle cy="-16" r="17" fill="#fbfdff" ${snowLine}/><circle cy="-44" r="12" fill="#fbfdff" ${snowLine}/>` +
          eye(-4, -47, 1.6) + eye(4, -47, 1.6) + `<path d="M0 -43 L9 -41 L0 -40 Z" fill="#e88a4a"/>` +
          `<path d="M-12 -34 Q0 -28 12 -34" fill="none" stroke="${ctx.accent}" stroke-width="4" stroke-linecap="round"/>` +
          `<circle cy="-22" r="1.8" fill="${ink}"/><circle cy="-12" r="1.8" fill="${ink}"/>` +
          `<path d="M-10 -54 H10 V-58 H6 V-68 H-6 V-58 H-10 Z" fill="#33404f" ${thin}/>` +
          `<path d="M-16 -26 L-30 -36 M16 -26 L30 -34" stroke="#7a5532" stroke-width="2.5" stroke-linecap="round"/>`
      case 'fish':
        return `<path d="M-14 -8 C-6 -18 10 -18 16 -8 C10 2 -6 2 -14 -8 Z" fill="#8fb3c8" ${line}/>` +
          `<path d="M-14 -8 L-24 -16 L-24 0 Z" fill="#8fb3c8" ${line}/>` + eye(8, -10, 1.6) +
          `<path d="M-2 -14 q4 6 0 12" fill="none" ${thin} opacity=".5"/>`
      default:
        return ''
    }
  },
}
