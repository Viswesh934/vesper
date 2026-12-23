import type { MoodId, Scene, Tempo, ThemeId } from '../../shared/protocol.ts'
import type { SpiritId } from '../../shared/spirit.ts'
import {
  at,
  bigStar,
  gold,
  groundY,
  line,
  moon,
  seeded,
  smallStar,
  sun,
  type Ctx,
  type ThemeArt,
} from './common.ts'
import { kingdom, owlBody, foxBody } from './themes/kingdom.ts'
import { sea, turtleBody, whaleBody } from './themes/sea.ts'
import { snow, bearBody } from './themes/snow.ts'
import { starlight } from './themes/starlight.ts'
import { rabbitBody, woodland } from './themes/woodland.ts'

/*
 * Builds a storybook illustration from scene tags. Each theme supplies its
 * own parts (common.ts ThemeArt); this file layers sky, backdrop, light,
 * props and characters in the same order for every world.
 */

const art: Record<ThemeId, ThemeArt> = { kingdom, woodland, sea, starlight, snow }

const moodAccent: Record<MoodId, string> = {
  merry: gold,
  sleepy: '#2d4f8e',
  brave: '#b5382b',
  curious: '#4e7d5b',
}

export type SceneStyle = { mood: MoodId; tempo: Tempo; seed: number }

export function composeScene(theme: ThemeId, scene: Scene, style: SceneStyle): string {
  const kit = art[theme]
  const ctx: Ctx = {
    accent: moodAccent[style.mood],
    time: scene.time,
    tempo: style.tempo,
    rand: seeded(style.seed),
  }
  const enclosed = kit.enclosed?.includes(scene.backdrop) ?? false
  const skyFill = kit.sky[scene.time]
  const parts: string[] = [`<rect width="400" height="300" fill="${skyFill}"/>`]

  if (!enclosed) {
    // Sky details sit behind the scenery.
    parts.push(drawSky(kit, scene, ctx, skyFill))
  }
  parts.push(kit.backdrop(scene.backdrop, ctx))
  if (scene.time === 'night') parts.push('<rect width="400" height="300" fill="#141d38" opacity=".22"/>')
  if (scene.time === 'dusk') parts.push('<rect width="400" height="300" fill="#b5602b" opacity=".07"/>')
  if (!enclosed && scene.props.includes('star')) parts.push(bigStar(78, 58))

  const standY = kit.standY?.(scene.backdrop) ?? groundY + 4
  const groundProps = scene.props.filter((p) => p !== 'moon' && p !== 'star')
  const propSlots = [52, 345, 100]
  groundProps.forEach((prop, index) => {
    const [x, y] = kit.propAt?.(prop, scene.backdrop) ?? [propSlots[index] ?? 60, standY + 2]
    parts.push(at(x, y, kit.prop(prop, ctx, scene.backdrop)))
  })

  const charSlots = scene.characters.length === 1 ? [205] : [150, 268]
  scene.characters.forEach((character, index) => {
    parts.push(at(charSlots[index]!, standY, kit.character(character, ctx)))
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" role="img">${parts.join('')}</svg>`
}

function drawSky(kit: ThemeArt, scene: Scene, ctx: Ctx, skyFill: string) {
  const out: string[] = []
  const night = scene.time === 'night'
  if (night || kit.starry) {
    const count = kit.starry ? 16 : 9
    for (let i = 0; i < count; i++) {
      out.push(smallStar(20 + ctx.rand() * 360, 16 + ctx.rand() * (kit.starry ? 170 : 70), 1.6 + ctx.rand() * 2.4))
    }
  }
  if (kit.starry) return out.join('')
  if (scene.props.includes('moon') || night) {
    out.push(moon(322, 62, skyFill))
  } else if (scene.time === 'day') {
    out.push(sun(322, 62))
  } else {
    out.push(`<path d="M278 ${groundY - 18} a44 44 0 0 1 88 0 Z" fill="${gold}" opacity=".85"/>`)
  }
  if (ctx.tempo === 'lively' && !night) {
    for (let i = 0; i < 3; i++) {
      const x = 120 + ctx.rand() * 150
      const y = 40 + ctx.rand() * 50
      out.push(`<path d="M${(x - 7).toFixed(1)} ${y.toFixed(1)} q3.5 -5 7 0 q3.5 -5 7 0" fill="none" ${line}/>`)
    }
  }
  return out.join('')
}

const portraitCtx: Ctx = { accent: gold, time: 'day', tempo: 'calm', rand: seeded(1) }

/** [drawing, scale, x, y]: placed so each animal sits centred in the medallion. */
const portraits: Record<SpiritId, () => [string, number, number, number]> = {
  turtle: () => [turtleBody(), 1.55, 102, 128],
  seahorse: () => [sea.character('seahorse', portraitCtx), 2, 92, 160],
  owl: () => [owlBody(), 2.6, 100, 150],
  hedgehog: () => [woodland.character('hedgehog', portraitCtx), 2.1, 88, 140],
  bear: () => [bearBody('#8a5f3c'), 1.3, 86, 140],
  penguin: () => [snow.character('penguin', portraitCtx), 1.9, 100, 158],
  octopus: () => [sea.character('octopus', portraitCtx), 1.45, 100, 140],
  whale: () => [whaleBody(), 1.05, 108, 136],
  hare: () => [rabbitBody('#c9b49a', '#c8962e'), 1.7, 100, 160],
  fox: () => [foxBody('#c8692c', '#f3e6c4'), 1.9, 104, 138],
  dragon: () => [kingdom.character('dragon', { ...portraitCtx, accent: '#b5382b' }), 1.12, 116, 146],
  'moon-cat': () => [starlight.character('moon-cat', portraitCtx), 2, 100, 156],
}

/** A round portrait for the spirit-animal page. */
export function spiritPortrait(spirit: SpiritId): string {
  const [body, scale, dx, dy] = portraits[spirit]()
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img">` +
    `<circle cx="100" cy="100" r="94" fill="#e9dfc4" stroke="${gold}" stroke-width="3"/>` +
    `<circle cx="100" cy="100" r="86" fill="none" stroke="${gold}" stroke-width="1" opacity=".6"/>` +
    `<path d="M24 150 Q100 132 176 150 L170 164 Q100 184 30 164 Z" fill="#cdd3b0" opacity=".9"/>` +
    at(dx, dy, body, scale) +
    `</svg>`
}
