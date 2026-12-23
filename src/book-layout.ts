import { moods, themes, type Book, type Reading } from '../shared/protocol.ts'
import { spiritFor, spirits } from '../shared/spirit.ts'
import { composeScene, spiritPortrait } from './illustrations/scene.ts'

/*
 * A book is a list of faces (single pages) in reading order. Faces are then
 * bound into leaves: a leaf is one sheet of paper with a front (a right-hand
 * page) and a back (the left-hand page you see after turning it).
 */

export type Face =
  | { kind: 'cover' }
  | { kind: 'back-cover' }
  | { kind: 'endpaper' }
  | { kind: 'paper' }
  | { kind: 'title' }
  | { kind: 'picture'; art: number; paragraphs: string[]; folio: number; first: boolean }
  | { kind: 'text'; paragraphs: string[]; folio: number; last: boolean }
  | { kind: 'stats' }
  | { kind: 'spirit' }
  | { kind: 'colour' }
  | { kind: 'crayons' }
  | { kind: 'farewell' }
  | { kind: 'keepsake' }

export type Leaf = { front: Face; back: Face }

/**
 * Cover, title page, two pages per scene (picture, then text, with "The End"
 * under the last one), then a closing spread: the reader's stats on the left
 * facing their spirit animal on the right.
 */
export function bookFaces(book: Book): Face[] {
  const faces: Face[] = [{ kind: 'cover' }, { kind: 'title' }]
  let folio = 1
  book.scenes.forEach((scene, index) => {
    const split = scene.paragraphs.length > 1
    faces.push({
      kind: 'picture',
      art: index,
      paragraphs: split ? scene.paragraphs.slice(0, 1) : [],
      folio: folio++,
      first: index === 0,
    })
    faces.push({
      kind: 'text',
      paragraphs: split ? scene.paragraphs.slice(1) : scene.paragraphs,
      folio: folio++,
      last: index === book.scenes.length - 1,
    })
  })
  // Stats face the spirit animal; then a colouring page faces its crayon notes.
  // A farewell closes the book, so it never ends on a blank page.
  faces.push({ kind: 'stats' }, { kind: 'spirit' }, { kind: 'colour' }, { kind: 'crayons' }, { kind: 'farewell' })
  return faces
}

/** A full crayon box: two rows of nine, dark to light across the rainbow plus skin, browns, greys, black and white. */
export const crayons = [
  { colour: '#8c2f39', name: 'Berry red' },
  { colour: '#e2574c', name: 'Red' },
  { colour: '#f2a541', name: 'Orange' },
  { colour: '#f6d55c', name: 'Yellow' },
  { colour: '#8cc47a', name: 'Leaf green' },
  { colour: '#3f8f6b', name: 'Forest green' },
  { colour: '#2a9d8f', name: 'Teal' },
  { colour: '#5aa9d6', name: 'Blue' },
  { colour: '#3b5b9a', name: 'Navy' },
  { colour: '#9b6fc0', name: 'Purple' },
  { colour: '#e78fb3', name: 'Pink' },
  { colour: '#f2c9a5', name: 'Peach' },
  { colour: '#d9b77e', name: 'Sand' },
  { colour: '#8a5a33', name: 'Brown' },
  { colour: '#a8d8f0', name: 'Sky' },
  { colour: '#c9c2b8', name: 'Grey' },
  { colour: '#2b2b2b', name: 'Black' },
  { colour: '#ffffff', name: 'White' },
] as const

/** The last scene as line art (daylight, every fill blank) for colouring. */
export function lineArt(book: Book) {
  const scene = book.scenes.at(-1)!.scene
  return composeScene(book.theme, { ...scene, time: 'day' }, { mood: book.mood, tempo: 'calm', seed: hash(book.id) })
}

/**
 * Numbers every filled shape (`data-c`) and paints it from `fills`, white
 * otherwise. Only `#hex` fills are touched; `fill="none"` stays outline.
 */
export function colourIn(svg: string, fills: Record<number, string>) {
  let index = 0
  return svg.replace(/fill="#[0-9a-fA-F]{3,6}"/g, () => {
    const i = index++
    const colour = fills[i]
    return `data-c="${i}" fill="${colour && /^#[0-9a-f]{6}$/i.test(colour) ? colour : '#ffffff'}"`
  })
}

export function storyPageCount(book: Book) {
  return book.scenes.length * 2
}

/**
 * Two-page spreads. The cover is a leaf (its back is the front endpaper);
 * after it, faces pair up as front/back of each sheet, so every picture page
 * lands on the left facing its text page, and the stats page faces the
 * spirit animal. A final leaf carries the rear endpaper and the back cover.
 */
export function spreadLeaves(faces: Face[]): Leaf[] {
  const leaves: Leaf[] = [{ front: faces[0]!, back: { kind: 'endpaper' } }]
  for (let i = 1; i < faces.length; i += 2) {
    leaves.push({ front: faces[i]!, back: faces[i + 1] ?? { kind: 'endpaper' } })
  }
  // Opposite the farewell: a keepsake bookplate instead of a blank endpaper.
  leaves.push({ front: { kind: 'keepsake' }, back: { kind: 'back-cover' } })
  return leaves
}

export type FarewellQuote = { text: string; author: string }

/** Timeless quotes for the farewell page, matched to each world. */
export const farewellQuotes: Record<Book['theme'], readonly FarewellQuote[]> = {
  woodland: [
    { text: 'The world is full of magic things, patiently waiting for our senses to grow sharper.', author: 'W.B. Yeats' },
    { text: 'How lucky I am to have something that makes saying goodbye so hard.', author: 'A.A. Milne' },
  ],
  kingdom: [
    { text: 'You are braver than you believe, stronger than you seem, and smarter than you think.', author: 'A.A. Milne' },
    { text: 'There are far, far better things ahead than any we leave behind.', author: 'C.S. Lewis' },
  ],
  sea: [
    { text: 'There is no frigate like a book to take us lands away.', author: 'Emily Dickinson' },
    { text: 'I am not afraid of storms, for I am learning how to sail my ship.', author: 'Louisa May Alcott' },
  ],
  starlight: [
    { text: 'Second star to the right and straight on ’til morning.', author: 'J.M. Barrie' },
    { text: 'Goodnight stars, goodnight air, goodnight noises everywhere.', author: 'Margaret Wise Brown' },
  ],
  snow: [
    { text: 'Even the darkest night will end and the sun will rise.', author: 'Victor Hugo' },
    { text: 'What we have once enjoyed we can never lose; all that we love deeply becomes a part of us.', author: 'Helen Keller' },
  ],
}

/** Picks a farewell quote deterministically for a book. */
export function farewellQuoteFor(book: Book): FarewellQuote {
  const pool = farewellQuotes[book.theme]
  return pool[hash(book.id) % pool.length]!
}

/** Lines that appear one by one on the farewell page. */
export function farewellLines(book: Book, reading: Reading | null) {
  const spirit = spiritOf(book, reading)
  return [
    'You finished your story.',
    `${spirit.trait}, just like the ${spirit.name}.`,
    'Come back tomorrow for a brand-new tale.',
  ]
}

/** One page at a time (phones): each face is its own sheet with a blank back. */
export function singleLeaves(faces: Face[]): Leaf[] {
  return faces.map((front) => ({ front, back: { kind: 'paper' } }))
}

/** Spread position (leaves turned) that shows a given face. */
export function spreadAtForFace(face: number) {
  if (face <= 0) return 0
  return face % 2 === 1 ? (face + 1) / 2 : face / 2 + 1
}

/** The face to show on a phone for a spread position (prefers the left page). */
export function faceForSpreadAt(at: number, lastFace: number) {
  if (at <= 1) return Math.max(at, 0)
  return Math.min(2 * at - 2, lastFace)
}

/** "Pages 3–4 of 10", "Title page", etc. for the faces currently showing. */
export function describeFaces(faces: Face[], pageCount: number) {
  const folios = faces.flatMap((face) =>
    face.kind === 'picture' || face.kind === 'text' ? [face.folio] : [],
  )
  if (folios.length === 2) return `Pages ${folios[0]}–${folios[1]} of ${pageCount}`
  if (folios.length === 1) return `Page ${folios[0]} of ${pageCount}`
  const kinds = faces.map((face) => face.kind)
  if (kinds.includes('title')) return 'Title page'
  if (kinds.includes('stats') || kinds.includes('spirit')) return 'Your reading'
  if (kinds.includes('colour') || kinds.includes('crayons')) return 'Colouring page'
  if (kinds.includes('farewell') || kinds.includes('keepsake')) return 'The end'
  if (kinds.includes('cover')) return 'Tap to open'
  return ''
}

/** A small foil emblem stamped on each world's cover. */
export const coverMotifs: Record<Book['theme'], string> = {
  kingdom: '♛',
  woodland: '❦',
  sea: '≋',
  starlight: '✦',
  snow: '❄\uFE0E',
}

export function subtitle(book: Book) {
  const mood = moods.find((m) => m.id === book.mood)?.name.toLowerCase() ?? ''
  return `${themes[book.theme].tale} for a ${mood} heart`
}

export function splitDropCap(text: string) {
  const match = /^(["“'‘]?)(\p{L})/u.exec(text)
  if (!match) return { cap: '', rest: text }
  return { cap: match[1]! + match[2]!, rest: text.slice(match[0].length) }
}

function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** One SVG string per scene, deterministic for a given book. */
export function illustrate(book: Book) {
  const base = hash(book.id)
  return book.scenes.map((scene, index) =>
    composeScene(book.theme, scene.scene, { mood: book.mood, tempo: book.tempo, seed: base + index }),
  )
}

const tempoNames = { calm: 'Calm', steady: 'Steady', lively: 'Lively' } as const

export type StatRow = { label: string; value: string; unit?: string }

/** Rows for the "Your reading" page. Missing readings show a dash. */
const lookNames = { smiling: 'Smiling', wondering: 'Wondering', peaceful: 'Peaceful' } as const

/** Rows for the "Your reading" page. Missing readings show a dash. */
export function readingRows(reading: Reading | null): StatRow[] {
  const pulse = reading?.pulse
  const breathing = reading?.breathing
  const hrv = reading?.hrv
  const blinks = reading?.blinks
  return [
    { label: 'Average pulse', value: pulse ? String(Math.round(pulse.avg)) : '—', unit: pulse ? 'bpm' : undefined },
    { label: 'Breathing', value: breathing ? breathing.avg.toFixed(1) : '—', unit: breathing ? 'per min' : undefined },
    { label: 'Heart rhythm (HRV)', value: hrv ? String(Math.round(hrv.avg)) : '—', unit: hrv ? 'ms' : undefined },
    { label: 'Blinks', value: blinks == null ? '—' : String(blinks) },
    { label: 'Your look', value: reading?.look ? lookNames[reading.look] : '—' },
    { label: 'Your pace', value: reading ? tempoNames[reading.tempo] : '—' },
  ]
}

export function sparklineCaption(reading: Reading | null) {
  return reading ? `Your pulse over ${reading.seconds} seconds of listening` : ''
}

/** Polyline points for the pulse sparkline (viewBox 0 0 200 48), or null. */
export function sparklinePoints(reading: Reading | null) {
  const trace = reading?.pulseTrace ?? []
  if (trace.length < 2) return null
  const min = Math.min(...trace) - 2
  const max = Math.max(...trace) + 2
  return trace
    .map((value, i) => {
      const x = (i / (trace.length - 1)) * 196 + 2
      const y = 44 - ((value - min) / (max - min)) * 40
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

export function spiritOf(book: Book, reading: Reading | null) {
  const id = spiritFor(reading, book.mood)
  return { id, ...spirits[id], portrait: spiritPortrait(id) }
}
