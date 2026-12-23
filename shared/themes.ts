/*
 * Story worlds. Each theme has its own small scene vocabulary; the model may
 * only pick tags from the current theme, and the client has a drawing for
 * every tag. `moon` and `star` are drawn in the sky rather than on the ground.
 */

type ThemeSpec = {
  name: string
  /** Subtitle opener: "<tale> for a sleepy heart". */
  tale: string
  /** Prompt description of the world. */
  setting: string
  backdrops: readonly string[]
  characters: readonly string[]
  props: readonly string[]
}

export const themes = {
  kingdom: {
    name: 'Kingdom',
    tale: 'A fairy tale',
    setting: 'a gentle medieval fairy-tale kingdom of castles, villages, kind knights and friendly dragons',
    backdrops: ['castle', 'forest', 'village', 'mountain', 'sea', 'meadow'],
    characters: ['knight', 'princess', 'dragon', 'fox', 'owl', 'wizard', 'child'],
    props: ['lantern', 'crown', 'book', 'tree', 'flag', 'boat', 'moon', 'star'],
  },
  woodland: {
    name: 'Woodland',
    tale: 'A woodland tale',
    setting: 'a cozy woodland where small animals live as neighbours in burrows, by ponds and in gardens',
    backdrops: ['woods', 'pond', 'burrow', 'garden'],
    characters: ['rabbit', 'hedgehog', 'badger', 'mouse'],
    props: ['mushroom', 'basket', 'flower', 'lantern', 'moon', 'star'],
  },
  sea: {
    name: 'Under the Sea',
    tale: 'A tale from under the sea',
    setting: 'a bright, calm ocean of coral reefs, swaying kelp, an old shipwreck and a sandy shore',
    backdrops: ['reef', 'kelp', 'shipwreck', 'shore'],
    characters: ['turtle', 'octopus', 'whale', 'seahorse'],
    props: ['shell', 'chest', 'starfish', 'moon', 'star'],
  },
  starlight: {
    name: 'Starlight',
    tale: 'A tale from the stars',
    setting: 'a friendly outer space of little rockets, round planets, comets and a quiet moon',
    backdrops: ['moon', 'planet', 'space'],
    characters: ['astronaut', 'robot', 'moon-cat', 'alien'],
    props: ['rocket', 'telescope', 'comet', 'star'],
  },
  snow: {
    name: 'Snowy North',
    tale: 'A tale from the snowy north',
    setting: 'the snowy far north of wide ice fields, igloos, snowy pines and northern lights',
    backdrops: ['icefield', 'igloo', 'snowwood'],
    characters: ['polar-bear', 'penguin', 'snow-fox', 'seal'],
    props: ['sled', 'snowman', 'fish', 'moon', 'star'],
  },
} as const satisfies Record<string, ThemeSpec>

export type ThemeId = keyof typeof themes
export const themeIds = Object.keys(themes) as ThemeId[]

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && Object.hasOwn(themes, value)
}
