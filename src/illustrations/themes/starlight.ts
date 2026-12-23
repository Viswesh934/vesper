import { eye, gold, groundY, hills, line, parchment, smile, thin, type ThemeArt } from '../common.ts'

const ground = { day: '#d3cfdc', dusk: '#c2b8cb', night: '#a3a6bd' }

function craters(seed: () => number) {
  return Array.from({ length: 7 }, () => {
    const x = 20 + seed() * 360
    const y = groundY + 18 + seed() * 50
    const rx = 8 + seed() * 16
    return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${(rx * 0.35).toFixed(1)}" fill="#9a9cb4" ${thin}/>`
  }).join('')
}

export const starlight: ThemeArt = {
  sky: { day: '#5b68a6', dusk: '#6c5a8e', night: '#27305a' },
  ground,
  starry: true,
  standY: (backdrop) => (backdrop === 'space' ? 214 : groundY + 6),
  propAt: (id) => (id === 'comet' ? [90, 96] : null),

  backdrop(id, ctx) {
    const g = ground[ctx.time]
    switch (id) {
      case 'moon':
        return `<circle cx="70" cy="70" r="26" fill="#7fb0d8" ${line}/>` +
          `<path d="M54 60 C62 54 70 62 66 70 C60 76 52 72 54 60 Z M76 76 C84 70 92 78 86 86 C80 90 74 84 76 76 Z" fill="#8fbf7a" ${thin}/>` +
          hills(ctx, groundY - 6, '#b8b6cb') + hills(ctx, groundY + 8, g) + craters(ctx.rand)
      case 'planet':
        return `<g transform="rotate(-14 300 90)">` +
          `<ellipse cx="300" cy="90" rx="78" ry="16" fill="none" stroke="${gold}" stroke-width="7" opacity=".85"/>` +
          `<circle cx="300" cy="90" r="46" fill="#d98a6b" ${line}/>` +
          `<path d="M258 76 Q300 66 342 76 M256 98 Q300 108 344 98" fill="none" stroke="#b5664a" stroke-width="5" opacity=".7"/>` +
          `<path d="M222 92 A78 16 0 0 0 378 92" fill="none" stroke="${gold}" stroke-width="7"/>` +
          `</g>` +
          hills(ctx, groundY - 2, '#a99bbd') + hills(ctx, groundY + 10, '#9b8cb2') +
          `<path d="M60 ${groundY + 20} l10 -22 l10 22 Z M320 ${groundY + 26} l8 -16 l8 16 Z" fill="#8b7aa6" ${thin}/>`
      case 'space':
        return `<circle cx="70" cy="200" r="20" fill="#8fbf7a" ${line}/><path d="M56 194 q14 -8 28 0" fill="none" ${thin} opacity=".6"/>` +
          `<circle cx="330" cy="70" r="14" fill="#e0a54a" ${line}/>` +
          `<path d="M120 ${214} C130 ${200} 270 ${200} 280 ${214} C270 ${232} 130 ${232} 120 ${214} Z" fill="#9a9cb4" ${line}/>` +
          `<ellipse cx="180" cy="216" rx="10" ry="3" fill="#7f8199"/><ellipse cx="238" cy="220" rx="8" ry="2.5" fill="#7f8199"/>`
      default:
        return hills(ctx, groundY, g)
    }
  },

  character(id, ctx) {
    const a = ctx.accent
    switch (id) {
      case 'astronaut':
        return `<rect x="-22" y="-48" width="10" height="26" rx="3" fill="#c9ccd4" ${line}/>` +
          `<path d="M-8 0 V-16 M8 0 V-16" stroke="#e8eaef" stroke-width="9" stroke-linecap="round"/><path d="M-8 0 V-16 M8 0 V-16" fill="none" ${thin}/>` +
          `<path d="M-16 -14 C-18 -36 -14 -48 0 -48 C14 -48 18 -36 16 -14 Z" fill="#e8eaef" ${line}/>` +
          `<rect x="-8" y="-38" width="16" height="10" rx="2" fill="${a}" ${thin}/>` +
          `<circle cy="-62" r="17" fill="#e8eaef" ${line}/>` +
          `<path d="M-11 -66 C-11 -76 11 -76 11 -66 C11 -56 -11 -56 -11 -66 Z" fill="#3b4a78" ${thin}/>` +
          `<path d="M-6 -70 q3 -3 7 -2" fill="none" stroke="#ffffff" stroke-width="2" opacity=".7"/>` +
          `<path d="M-16 -40 L-26 -24 M16 -40 L26 -28" stroke="#e8eaef" stroke-width="7" stroke-linecap="round"/>`
      case 'robot':
        return `<path d="M-8 0 V-12 M8 0 V-12" stroke="#8a8f99" stroke-width="5" stroke-linecap="round"/>` +
          `<rect x="-18" y="-44" width="36" height="32" rx="5" fill="#b7bec8" ${line}/>` +
          `<rect x="-10" y="-36" width="20" height="12" rx="2" fill="${a}" ${thin}/>` +
          `<circle cx="-4" cy="-30" r="2" fill="${parchment}"/><circle cx="4" cy="-30" r="2" fill="${gold}"/>` +
          `<path d="M-18 -36 L-28 -24 M18 -36 L28 -24" stroke="#8a8f99" stroke-width="4" stroke-linecap="round"/>` +
          `<rect x="-14" y="-70" width="28" height="24" rx="8" fill="#b7bec8" ${line}/>` +
          `<circle cx="-6" cy="-58" r="4" fill="#f3d27a" ${thin}/><circle cx="6" cy="-58" r="4" fill="#f3d27a" ${thin}/>` +
          `<path d="M0 -70 V-80" ${line}/><circle cy="-82" r="3.5" fill="#d9603b" ${thin}/>`
      case 'moon-cat':
        return `<path d="M16 -6 C34 -8 36 -30 26 -34" fill="none" stroke="#c7c2cf" stroke-width="5" stroke-linecap="round"/>` +
          `<path d="M-14 0 C-18 -20 -10 -32 0 -32 C10 -32 18 -20 14 0 Z" fill="#c7c2cf" ${line}/>` +
          `<circle cy="-42" r="13" fill="#c7c2cf" ${line}/>` +
          `<path d="M-11 -50 L-12 -62 L-3 -54 M11 -50 L12 -62 L3 -54" fill="#c7c2cf" ${line}/>` +
          eye(-4, -44) + eye(4, -44) + `<path d="M-1 -39 h2" ${thin}/>` +
          `<path d="M-6 -39 h-8 M6 -39 h8" ${thin} opacity=".6"/>` +
          `<path d="M-8 -26 Q0 -22 8 -26" fill="none" stroke="${a}" stroke-width="3"/><circle cy="-22" r="2.5" fill="${gold}"/>` +
          `<circle cy="-44" r="21" fill="#ffffff" opacity=".12" stroke="#ffffff" stroke-width="1.5" stroke-opacity=".6"/>`
      case 'alien':
        return `<path d="M-10 0 V-10 M10 0 V-10" stroke="#7cb36a" stroke-width="5" stroke-linecap="round"/>` +
          `<ellipse cy="-28" rx="22" ry="22" fill="#8cc47a" ${line}/>` +
          `<path d="M-8 -48 L-14 -64 M8 -48 L14 -64" ${line}/><circle cx="-14" cy="-66" r="4" fill="${gold}" ${thin}/><circle cx="14" cy="-66" r="4" fill="${gold}" ${thin}/>` +
          `<ellipse cx="-8" cy="-32" rx="5" ry="6" fill="${parchment}" ${thin}/><ellipse cx="8" cy="-32" rx="5" ry="6" fill="${parchment}" ${thin}/>` +
          eye(-8, -31, 2.6) + eye(8, -31, 2.6) + smile(0, -20, 10) +
          `<path d="M-22 -24 L-30 -16 M22 -24 L30 -16" stroke="#7cb36a" stroke-width="4" stroke-linecap="round"/>`
      default:
        return ''
    }
  },

  prop(id, ctx) {
    switch (id) {
      case 'rocket':
        return `<path d="M-16 -10 L-26 4 L-12 0 Z M16 -10 L26 4 L12 0 Z" fill="${ctx.accent}" ${line}/>` +
          `<path d="M-14 0 C-18 -40 -8 -70 0 -82 C8 -70 18 -40 14 0 Z" fill="#eceff3" ${line}/>` +
          `<circle cy="-46" r="7" fill="#7fb0d8" ${line}/>` +
          `<path d="M0 -82 C-6 -74 -9 -66 -10 -62 H10 C9 -66 6 -74 0 -82 Z" fill="#d9603b" ${thin}/>` +
          `<path d="M-8 0 L0 16 L8 0 Z" fill="#f3b04a" opacity=".9"/>`
      case 'telescope':
        return `<path d="M-14 0 L0 -26 L14 0 M0 -26 V0" fill="none" stroke="#6b4a2b" stroke-width="3" stroke-linecap="round"/>` +
          `<g transform="translate(0 -30) rotate(-28)"><rect x="-26" y="-7" width="46" height="14" rx="3" fill="${gold}" ${line}/>` +
          `<rect x="20" y="-9" width="8" height="18" rx="2" fill="#8a6a3c" ${line}/></g>`
      case 'comet':
        return `<path d="M-90 30 C-50 20 -20 6 0 0 C-24 14 -54 30 -84 40 Z" fill="#f3d27a" opacity=".55"/>` +
          `<circle r="10" fill="#f6e3a8" ${line}/>`
      default:
        return ''
    }
  },
}

