import { at, gold, groundY, hills, ink, line, parchment, pine, skin, steel, type Ctx, type ThemeArt } from '../common.ts'

export function foxBody(fur: string, tip: string) {
  return `<path d="M-18 -14 C-36 -20 -44 -34 -34 -40 C-30 -28 -22 -24 -14 -20" fill="${fur}" ${line}/>` +
    `<path d="M-36 -37 C-34 -41 -30 -42 -34 -40" stroke="${tip}" stroke-width="5" stroke-linecap="round"/>` +
    `<ellipse cx="0" cy="-16" rx="20" ry="10" fill="${fur}" ${line}/>` +
    `<path d="M-12 -8 V0 M12 -8 V0" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M14 -20 L32 -28 L18 -38 L14 -46 L10 -36 Z" fill="${fur}" ${line}/>` +
    `<path d="M24 -26 L32 -28 L26 -22 Z" fill="${tip}"/><circle cx="20" cy="-30" r="1.6" fill="${ink}"/>`
}

export function owlBody(feather = '#8a6a43') {
  return `<path d="M-14 -38 L-10 -46 L-4 -40 M14 -38 L10 -46 L4 -40" fill="${feather}" ${line}/>` +
    `<ellipse cy="-22" rx="15" ry="20" fill="${feather}" ${line}/>` +
    `<ellipse cy="-14" rx="9" ry="10" fill="#e2c98f"/>` +
    `<circle cx="-6" cy="-30" r="6" fill="${parchment}" ${line}/><circle cx="6" cy="-30" r="6" fill="${parchment}" ${line}/>` +
    `<circle cx="-6" cy="-30" r="2.4" fill="${ink}"/><circle cx="6" cy="-30" r="2.4" fill="${ink}"/>` +
    `<path d="M-2 -24 L0 -20 L2 -24 Z" fill="${gold}"/>` +
    `<path d="M-5 -2 v3 M5 -2 v3" ${line}/>`
}

export function lantern(ctx: Ctx) {
  const glow = ctx.time === 'day' ? '' : `<circle cx="0" cy="-36" r="22" fill="#f3d27a" opacity=".35"/>`
  return `${glow}<path d="M0 0 V-52 M0 -52 H-8" stroke="${ink}" stroke-width="2.5"/>` +
    `<path d="M-6 -28 H6 L8 -44 H-8 Z" fill="#f3d27a" ${line}/>` +
    `<path d="M-9 -44 H9 L0 -52 Z" fill="${ink}"/>`
}

function crenels(x: number, y: number, width: number) {
  let d = `M${x} ${y}`
  const step = width / 5
  for (let i = 0; i < 5; i++) {
    const sx = x + i * step
    d += i % 2 === 0 ? ` V${y - 8} H${sx + step} V${y}` : ` H${sx + step}`
  }
  return d
}

function castle(ctx: Ctx) {
  const stone = '#d8cbb0'
  return `<path d="${crenels(160, 120, 80)} V${groundY} H160 Z" fill="${stone}" ${line}/>` +
    `<rect x="126" y="96" width="34" height="${groundY - 96}" fill="${stone}" ${line}/>` +
    `<rect x="240" y="96" width="34" height="${groundY - 96}" fill="${stone}" ${line}/>` +
    `<path d="M122 96 L143 58 L164 96 Z M236 96 L257 58 L278 96 Z" fill="${ctx.accent}" ${line}/>` +
    `<path d="M186 ${groundY} V188 a14 14 0 0 1 28 0 V${groundY} Z" fill="${ink}"/>` +
    `<path d="M186 196 H214 M186 206 H214 M193 182 V${groundY} M200 180 V${groundY} M207 182 V${groundY}" stroke="${gold}" stroke-width="1.2"/>` +
    `<path d="M137 120 v12 a6 6 0 0 0 12 0 v-12 Z M251 120 v12 a6 6 0 0 0 12 0 v-12 Z M194 140 v12 a6 6 0 0 0 12 0 v-12 Z" fill="${ctx.time === 'night' ? '#f3d27a' : ink}"/>` +
    `<path d="M160 160 H240 M126 170 H160 M240 170 H274" stroke="${ink}" stroke-width="1" opacity=".35"/>`
}

function house(x: number, y: number, s: number, ctx: Ctx) {
  const windowFill = ctx.time === 'night' ? '#f3d27a' : ink
  return at(x, y,
    `<rect x="-22" y="-34" width="44" height="34" fill="#e2c98f" ${line}/>` +
    `<path d="M-22 -34 L-22 0 M-8 -34 V0 M8 -34 V0" stroke="#6b4a2b" stroke-width="1.5"/>` +
    `<path d="M-28 -32 L0 -58 L28 -32 Z" fill="#b5382b" ${line}/>` +
    `<rect x="-5" y="-16" width="10" height="16" fill="#6b4a2b" ${line}/>` +
    `<rect x="11" y="-26" width="8" height="8" fill="${windowFill}"/>`, s)
}

const ground = { day: '#9fb27a', dusk: '#a39058', night: '#3d5048' }

export const kingdom: ThemeArt = {
  sky: { day: '#e4ece8', dusk: '#f0cfa2', night: '#3a5280' },
  ground,
  standY: (backdrop) => (backdrop === 'sea' ? 284 : groundY + 4),
  propAt: (id, backdrop) =>
    id === 'flag' && backdrop === 'castle' ? [200, 112] : id === 'boat' && backdrop === 'sea' ? [300, 214] : null,

  backdrop(id, ctx) {
    const g = ground[ctx.time]
    switch (id) {
      case 'meadow': {
        const flowers = Array.from({ length: 16 }, () => {
          const x = 15 + ctx.rand() * 370
          const y = groundY + 12 + ctx.rand() * 55
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${ctx.accent}"/>`
        }).join('')
        return hills(ctx, groundY - 25, '#b6c48d') + hills(ctx, groundY, g) + flowers
      }
      case 'forest': {
        const trees = [30, 90, 300, 365, 245]
          .map((x, i) => pine(x, groundY - 6 + (i % 2) * 6, 0.9 + ctx.rand() * 0.4))
          .join('')
        return hills(ctx, groundY - 15, '#7f9a66') + trees + hills(ctx, groundY + 4, g)
      }
      case 'castle':
        return hills(ctx, groundY - 8, '#b6c48d') + castle(ctx) + hills(ctx, groundY + 6, g)
      case 'village':
        return hills(ctx, groundY - 20, '#b6c48d') +
          house(40, groundY, 1, ctx) + house(285, groundY - 4, 0.9, ctx) + house(340, groundY + 2, 1.1, ctx) +
          hills(ctx, groundY + 6, g)
      case 'mountain':
        return `<path d="M-10 ${groundY} L90 70 L170 ${groundY} Z" fill="#7d8aa0" ${line}/>` +
          `<path d="M66 105 L90 70 L114 105 L102 98 L90 108 L78 98 Z" fill="${parchment}" ${line}/>` +
          `<path d="M120 ${groundY} L250 45 L380 ${groundY} Z" fill="#8f9bb0" ${line}/>` +
          `<path d="M218 87 L250 45 L282 87 L266 80 L250 92 L234 80 Z" fill="${parchment}" ${line}/>` +
          hills(ctx, groundY, g)
      case 'sea': {
        const waves = [210, 232, 254, 276].map((y) => {
          let d = `M0 ${y}`
          for (let x = 0; x < 400; x += 40) d += ` q10 -6 20 0 q10 6 20 0`
          return `<path d="${d}" fill="none" stroke="${parchment}" stroke-width="1.5" opacity=".7"/>`
        }).join('')
        return `<rect x="0" y="196" width="400" height="104" fill="#4f74a8"/><path d="M0 196 H400" ${line}/>` + waves +
          `<path d="M0 262 Q90 240 190 270 T400 268 V300 H0 Z" fill="#e2c98f" ${line}/>`
      }
      default:
        return hills(ctx, groundY, g)
    }
  },

  character(id, ctx) {
    const a = ctx.accent
    switch (id) {
      case 'knight':
        return `<path d="M-8 0 V-18 M8 0 V-18" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>` +
          `<path d="M-16 -16 L-13 -48 H13 L16 -16 Z" fill="${a}" ${line}/>` +
          `<path d="M0 -44 V-22 M-7 -36 H7" stroke="${parchment}" stroke-width="3"/>` +
          `<rect x="-11" y="-71" width="22" height="24" rx="9" fill="${steel}" ${line}/>` +
          `<path d="M-7 -61 H7" ${line}/>` +
          `<path d="M0 -71 C6 -86 18 -84 17 -74" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/>` +
          `<path d="M20 -22 L30 -74" stroke="${steel}" stroke-width="3.5" stroke-linecap="round"/><path d="M14 -31 L26 -27" ${line}/>` +
          `<path d="M-28 -46 H-12 V-32 C-12 -23 -20 -18 -20 -18 C-20 -18 -28 -23 -28 -32 Z" fill="${gold}" ${line}/>`
      case 'princess':
        return `<path d="M-21 0 L-8 -42 H8 L21 0 Z" fill="${a}" ${line}/>` +
          `<path d="M-14 -18 H14" stroke="${gold}" stroke-width="2"/>` +
          `<path d="M-7 -38 L-16 -22 M7 -38 L16 -22" ${line}/>` +
          `<path d="M-11 -50 C-12 -36 -14 -30 -13 -26 M11 -50 C12 -36 14 -30 13 -26" stroke="#c48a3a" stroke-width="5" stroke-linecap="round"/>` +
          `<circle cy="-51" r="10" fill="${skin}" ${line}/>` +
          `<path d="M-4 -52 h1 M3 -52 h1 M-3 -47 q3 2 6 0" fill="none" ${line}/>` +
          `<path d="M-8 -60 L-8 -68 L-4 -63 L0 -70 L4 -63 L8 -68 L8 -60 Z" fill="${gold}" ${line}/>`
      case 'dragon':
        return `<path d="M-30 -24 C-50 -20 -62 -6 -78 -14 L-70 -18 L-74 -24" fill="none" stroke="#5e8f5a" stroke-width="7" stroke-linecap="round"/>` +
          `<path d="M-10 -40 L-30 -84 L-2 -62 L6 -80 L14 -46 Z" fill="${a}" ${line}/>` +
          `<ellipse cx="-4" cy="-26" rx="34" ry="19" fill="#5e8f5a" ${line}/>` +
          `<ellipse cx="0" cy="-20" rx="20" ry="9" fill="#e2c98f"/>` +
          `<path d="M-20 -10 V0 M14 -10 V0" stroke="#5e8f5a" stroke-width="7" stroke-linecap="round"/>` +
          `<path d="M22 -34 C30 -46 32 -54 38 -60" fill="none" stroke="#5e8f5a" stroke-width="12" stroke-linecap="round"/>` +
          `<ellipse cx="44" cy="-62" rx="14" ry="10" fill="#5e8f5a" ${line}/>` +
          `<circle cx="47" cy="-65" r="2.5" fill="${ink}"/><path d="M52 -58 q4 1 6 -1" fill="none" ${line}/>` +
          `<path d="M36 -70 L33 -78 L40 -72 Z" fill="${gold}" ${line}/>`
      case 'fox':
        return foxBody('#c8692c', parchment)
      case 'owl':
        return owlBody()
      case 'wizard':
        return `<path d="M-20 0 L-9 -46 H9 L20 0 Z" fill="#3e4f8a" ${line}/>` +
          `<path d="M-12 -12 l3 -3 l3 3 M6 -26 l3 -3 l3 3" fill="none" stroke="${gold}" stroke-width="1.5"/>` +
          `<circle cy="-52" r="9" fill="${skin}" ${line}/>` +
          `<path d="M-8 -50 L0 -26 L8 -50 Z" fill="#f2efe6" ${line}/>` +
          `<path d="M-16 -58 H16 L4 -92 Z" fill="#3e4f8a" ${line}/>` +
          `<path d="M3 -72 l2 4 l4 1 l-3 3 l1 4 l-4 -2 l-4 2 l1 -4 l-3 -3 l4 -1 Z" fill="${gold}"/>` +
          `<path d="M24 0 V-68" stroke="#6b4a2b" stroke-width="3.5" stroke-linecap="round"/>` +
          `<circle cx="24" cy="-72" r="6" fill="${a}" ${line}/>`
      case 'child':
        return `<path d="M-6 0 V-14 M6 0 V-14" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>` +
          `<path d="M-13 -12 L-9 -36 H9 L13 -12 Z" fill="${a}" ${line}/>` +
          `<path d="M-9 -34 L-16 -20 M9 -34 L16 -20" ${line}/>` +
          `<circle cy="-44" r="9" fill="${skin}" ${line}/>` +
          `<path d="M-9 -46 C-9 -56 9 -56 9 -46 C4 -50 -4 -50 -9 -46 Z" fill="#6b4a2b" ${line}/>` +
          `<path d="M-3 -44 h1 M3 -44 h1 M-3 -40 q3 2 6 0" fill="none" ${line}/>`
      default:
        return ''
    }
  },

  prop(id, ctx, backdrop) {
    switch (id) {
      case 'lantern':
        return lantern(ctx)
      case 'crown':
        return `<ellipse cy="-6" rx="18" ry="7" fill="#b5382b" ${line}/>` +
          `<path d="M-12 -10 L-12 -26 L-6 -18 L0 -30 L6 -18 L12 -26 L12 -10 Z" fill="${gold}" ${line}/>` +
          `<circle cy="-15" r="2.5" fill="#2d4f8e"/>`
      case 'book':
        return `<path d="M-4 0 L0 -14 L4 0" fill="none" stroke="#6b4a2b" stroke-width="3"/>` +
          `<path d="M0 -14 L-22 -18 L-22 -36 L0 -32 Z M0 -14 L22 -18 L22 -36 L0 -32 Z" fill="${parchment}" ${line}/>` +
          `<path d="M-18 -28 L-4 -26 M-18 -23 L-4 -21 M4 -26 L18 -28 M4 -21 L18 -23" stroke="${ink}" stroke-width="1"/>` +
          `<path d="M2 -32 V-12" stroke="#b5382b" stroke-width="2"/>`
      case 'tree':
        return `<path d="M-6 0 L-4 -40 H4 L6 0 Z" fill="#6b4a2b" ${line}/>` +
          `<path d="M-30 -48 C-38 -70 -18 -90 0 -82 C18 -92 40 -72 30 -50 C36 -34 -36 -32 -30 -48 Z" fill="#4e7d5b" ${line}/>` +
          `<circle cx="-12" cy="-58" r="3" fill="#b5382b"/><circle cx="10" cy="-66" r="3" fill="#b5382b"/><circle cx="16" cy="-48" r="3" fill="#b5382b"/>`
      case 'flag': {
        const h = backdrop === 'castle' ? 34 : 64
        return `<path d="M0 0 V-${h}" stroke="${ink}" stroke-width="2.5"/>` +
          `<path d="M0 -${h} C10 -${h + 4} 20 -${h - 4} 30 -${h - 2} L22 -${h - 9} L30 -${h - 16} C20 -${h - 14} 10 -${h - 20} 0 -${h - 16} Z" fill="${ctx.accent}" ${line}/>`
      }
      case 'boat':
        return `<path d="M-30 -12 H30 L20 2 H-20 Z" fill="#6b4a2b" ${line}/>` +
          `<path d="M0 -12 V-60" stroke="${ink}" stroke-width="2.5"/>` +
          `<path d="M2 -58 C20 -48 22 -26 2 -16 Z" fill="${parchment}" ${line}/>` +
          `<path d="M0 -60 L12 -56 L0 -52" fill="${ctx.accent}"/>`
      default:
        return ''
    }
  },
}
