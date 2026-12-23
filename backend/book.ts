import OpenAI from 'openai'
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  bookLimits,
  isBookId,
  isRecord,
  parseBook,
  parseStory,
  themeIds,
  themes,
  timesOfDay,
  type Book,
  type BreatheResult,
  type Look,
  type VitalsSnapshot,
  type MoodId,
  type Range,
  type Reading,
  type Story,
  type Tempo,
  type ThemeId,
  type Vitals,
} from '../shared/protocol.ts'
import { isThemeId } from '../shared/themes.ts'
import { templateBook } from './book-templates.ts'

/*
 * Token-saving book pipeline:
 * 1. Vitals are reduced to a coarse tempo bucket locally.
 * 2. Books are cached per (theme, mood, tempo, story kind). A device is
 *    served a cached book it has not read yet before anything new is paid for.
 * 3. One structured-output call writes a whole book. Illustrations are scene
 *    tags drawn by the client, so no tokens are spent on SVG.
 * 4. A daily token budget caps spend; past it, or without a key, cached or
 *    handwritten template books are used.
 */

const maxVariants = 5
const maxOutputTokens = 1_600
const estimatedTokensPerBook = 2_200
const dailyTokenBudget = positiveInt(process.env.BOOK_DAILY_TOKEN_BUDGET, 60_000)
const cachePath = fileURLToPath(new URL('./.data/books-v3.json', import.meta.url))

type CachedStory = Story & { id: string }
type CacheFile = Record<string, CachedStory[]>
export type BookSource = 'cache' | 'openai' | 'template'

// Plot seeds give variety inside one theme without growing the prompt.
export const storyKinds = {
  'lost-and-found': 'something precious is lost and then found again',
  'journey-home': 'finding the way home after wandering too far',
  'helping-a-friend': 'helping a new friend with a small problem',
  'small-fear': 'facing a small fear and finding it was not so scary',
  'a-surprise': 'secretly planning a happy surprise for someone',
  'the-wish': 'a wish that comes true in an unexpected way',
  'a-gift': 'making a gift by hand for someone they love',
  'the-storm': 'sheltering together through a storm until it passes',
} as const
export type StoryKind = keyof typeof storyKinds
const kindIds = Object.keys(storyKinds) as StoryKind[]

const heroNames = [
  'Elin', 'Bram', 'Pip', 'Wren', 'Tomas', 'Ada', 'Finn', 'Mira',
  'Odo', 'Lark', 'Rowan', 'Juno', 'Hugo', 'Nell', 'Tilly', 'Mabel',
] as const

const moodForTempo: Record<Tempo, MoodId[]> = {
  calm: ['sleepy'],
  steady: ['curious', 'merry'],
  lively: ['brave', 'merry'],
}

// Calm readings lean to quiet worlds, lively ones to adventurous worlds.
const themeWeights: Record<Tempo, Record<ThemeId, number>> = {
  calm: { kingdom: 1, woodland: 3, sea: 3, starlight: 2, snow: 3 },
  steady: { kingdom: 2, woodland: 2, sea: 2, starlight: 2, snow: 2 },
  lively: { kingdom: 3, woodland: 2, sea: 1, starlight: 3, snow: 2 },
}

let cache: CacheFile | null = null
let cacheWrite: Promise<void> = Promise.resolve()
let openAiClient: OpenAI | null = null
const usage = { day: '', tokens: 0 }

export type BookRequest = {
  theme: ThemeId
  mood: MoodId
  tempo: Tempo
  kind: StoryKind
  hero: string
  seen: string[]
}

// A clear smile or look of wonder overrides the tempo's mood.
const moodForLook: Partial<Record<Look, MoodId>> = { smiling: 'merry', wondering: 'curious' }

/** The app picks everything itself so the user only has to press Begin. */
export function chooseStyle(tempo: Tempo, look: Look | null = null) {
  return {
    theme: weighted(themeWeights[tempo]),
    mood: (look && moodForLook[look]) || pick(moodForTempo[tempo]),
    kind: pick(kindIds),
    hero: pick(heroNames),
  }
}

export async function createBook(request: BookRequest): Promise<{ book: Book; source: BookSource }> {
  const key = `${request.theme}:${request.mood}:${request.tempo}:${request.kind}`
  const variants = (await loadCache())[key] ?? []
  const seen = new Set(request.seen)
  const unseen = variants.filter((variant) => !seen.has(variant.id))

  let story: CachedStory | null = null
  let source: BookSource = 'cache'
  if (unseen.length > 0) {
    story = pick(unseen)
  } else if (canSpend()) {
    try {
      story = await generateStory(request)
      source = 'openai'
      await saveVariant(key, story)
    } catch (error) {
      console.error('[book] Generation failed, falling back:', errorMessage(error))
    }
  }
  if (!story && variants.length > 0) {
    story = pick(variants)
    source = 'cache'
  }
  if (!story) {
    story = templateBook(request.theme, request.mood, request.tempo)
    source = 'template'
  }

  const book = parseBook({ ...story, theme: request.theme, mood: request.mood, tempo: request.tempo })
  if (!book) {
    throw new Error('The book could not be assembled.')
  }
  return { book, source }
}

/** Median-based bucket; robust to the noisy first seconds of a reading. */
export function tempoFromVitals(samples: Vitals[]): Tempo {
  const pulse = median(samples.map((s) => s.pulseBpm))
  const breathing = median(samples.map((s) => s.breathingRatePerMin))
  if (pulse === undefined && breathing === undefined) return 'steady'
  if ((pulse ?? 0) >= 95 || (breathing ?? 0) >= 20) return 'lively'
  if ((pulse ?? 75) < 68 && (breathing ?? 14) < 14) return 'calm'
  return 'steady'
}

/** Summary for the book's closing "Your reading" page. Stays between server and reader. */
export function summarizeReading(
  samples: Vitals[],
  seconds: number,
  extras: { hrv: number[]; blinks: number | null; look: Look | null } = { hrv: [], blinks: null, look: null },
): Reading {
  const pulses = samples.flatMap((s) => (typeof s.pulseBpm === 'number' ? [s.pulseBpm] : []))
  const breaths = samples.flatMap((s) =>
    typeof s.breathingRatePerMin === 'number' ? [s.breathingRatePerMin] : [],
  )
  return {
    seconds: Math.round(seconds),
    pulse: range(pulses, 0),
    breathing: range(breaths, 1),
    pulseTrace: downsample(pulses, bookLimits.maxTrace),
    tempo: tempoFromVitals(samples),
    hrv: range(extras.hrv, 0),
    blinks: extras.blinks,
    look: extras.look,
  }
}

/**
 * Before/after for a breathing minute: the first 20 s of readings (from the
 * first one received) against the last 20 s.
 */
export function breatheResult(samples: (Vitals & { at: number })[], seconds: number): BreatheResult {
  const windowMs = 20_000
  const first = samples[0]?.at ?? 0
  const last = samples.at(-1)?.at ?? 0
  const snapshot = (list: Vitals[]): VitalsSnapshot => {
    const pulse = range(list.flatMap((s) => (typeof s.pulseBpm === 'number' ? [s.pulseBpm] : [])), 0)
    const breathing = range(
      list.flatMap((s) => (typeof s.breathingRatePerMin === 'number' ? [s.breathingRatePerMin] : [])),
      1,
    )
    return { pulse: pulse?.avg ?? null, breathing: breathing?.avg ?? null }
  }
  return {
    seconds,
    before: snapshot(samples.filter((s) => s.at <= first + windowMs)),
    after: snapshot(samples.filter((s) => s.at >= last - windowMs)),
  }
}

async function generateStory(request: BookRequest): Promise<CachedStory> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set.')
  openAiClient ??= new OpenAI({ apiKey, timeout: 60_000, maxRetries: 1 })

  const theme = themes[request.theme]
  const response = await openAiClient.responses.create({
    model: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
    instructions:
      `Write a gentle children's picture book (ages 4-7) set in ${theme.setting}, ` +
      `told in exactly ${bookLimits.targetScenes} scenes. Each scene has 3 short paragraphs, each under 30 words. ` +
      'Write like a classic easy-reader: plain words, short sentences, and simple dialogue between the characters. ' +
      'The first paragraph of each scene is printed under its picture, so it should describe what the picture shows. ' +
      'Warm tone, mild peril at most, a comforting happy ending. Keep the hero and friends consistent. ' +
      'Only use characters that exist in the scene tag list, and pick tags that match each scene. ' +
      'Tempo sets pacing: calm = slow and soothing, steady = even, lively = brisk adventure. ' +
      'Never mention health, heartbeats, breathing or measurements.',
    input: JSON.stringify({
      mood: request.mood,
      tempo: request.tempo,
      plot: storyKinds[request.kind],
      hero: request.hero,
    }),
    max_output_tokens: maxOutputTokens,
    store: false,
    text: {
      format: { type: 'json_schema', name: 'book', strict: true, schema: bookSchema(request.theme) },
    },
  })
  recordUsage(response.usage?.total_tokens ?? estimatedTokensPerBook)

  const story = parseStory(JSON.parse(response.output_text), request.theme)
  if (!story) {
    throw new Error('The model returned an invalid book.')
  }
  return { id: `b-${randomBytes(6).toString('hex')}`, ...story }
}

/** The schema only offers the current theme's tags, which keeps it small. */
function bookSchema(themeId: ThemeId) {
  const theme = themes[themeId]
  return {
    type: 'object',
    additionalProperties: false,
    required: ['title', 'scenes'],
    properties: {
      title: { type: 'string' },
      scenes: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['paragraphs', 'scene'],
          properties: {
            paragraphs: { type: 'array', items: { type: 'string' } },
            scene: {
              type: 'object',
              additionalProperties: false,
              required: ['backdrop', 'time', 'characters', 'props'],
              properties: {
                backdrop: { type: 'string', enum: [...theme.backdrops] },
                time: { type: 'string', enum: [...timesOfDay] },
                characters: { type: 'array', items: { type: 'string', enum: [...theme.characters] } },
                props: { type: 'array', items: { type: 'string', enum: [...theme.props] } },
              },
            },
          },
        },
      },
    },
  }
}

function canSpend() {
  if (!process.env.OPENAI_API_KEY) return false
  rollDay()
  return usage.tokens + estimatedTokensPerBook <= dailyTokenBudget
}

function recordUsage(tokens: number) {
  rollDay()
  usage.tokens += tokens
  console.info(`[book] Used ${tokens} tokens (${usage.tokens}/${dailyTokenBudget} today).`)
}

function rollDay() {
  const today = new Date().toISOString().slice(0, 10)
  if (usage.day !== today) {
    usage.day = today
    usage.tokens = 0
  }
}

async function loadCache(): Promise<CacheFile> {
  if (cache) return cache
  const loaded: CacheFile = {}
  try {
    const raw: unknown = JSON.parse(await readFile(cachePath, 'utf8'))
    if (isRecord(raw)) {
      // Drop anything that no longer matches the current book format.
      for (const [key, list] of Object.entries(raw)) {
        const theme = key.split(':')[0]
        if (!Array.isArray(list) || !isThemeId(theme)) continue
        const valid = list.flatMap((item: unknown) => {
          const story = parseStory(item, theme)
          const id = isRecord(item) ? item.id : undefined
          return story && isBookId(id) ? [{ id, ...story }] : []
        })
        if (valid.length > 0) loaded[key] = valid
      }
    }
  } catch {
    // Missing or unreadable cache: start empty.
  }
  cache = loaded
  return cache
}

function saveVariant(key: string, story: CachedStory) {
  cacheWrite = cacheWrite
    .then(async () => {
      const data = await loadCache()
      data[key] = [...(data[key] ?? []), story].slice(-maxVariants)
      await mkdir(dirname(cachePath), { recursive: true })
      const temp = `${cachePath}.tmp`
      await writeFile(temp, JSON.stringify(data, null, 2))
      await rename(temp, cachePath)
    })
    .catch((error: unknown) => {
      console.error('[book] Cache write failed:', errorMessage(error))
    })
  return cacheWrite
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!
}

function weighted(weights: Record<ThemeId, number>): ThemeId {
  const total = themeIds.reduce((sum, id) => sum + weights[id], 0)
  let roll = Math.random() * total
  for (const id of themeIds) {
    roll -= weights[id]
    if (roll < 0) return id
  }
  return themeIds[0]!
}

function range(values: number[], digits: number): Range | null {
  if (values.length === 0) return null
  const round = (n: number) => Number(n.toFixed(digits))
  const avg = values.reduce((sum, n) => sum + n, 0) / values.length
  return { avg: round(avg), min: round(Math.min(...values)), max: round(Math.max(...values)) }
}

function downsample(values: number[], points: number) {
  if (values.length <= points) return values.map(Math.round)
  const size = values.length / points
  return Array.from({ length: points }, (_, i) => {
    const bucket = values.slice(Math.floor(i * size), Math.floor((i + 1) * size))
    return Math.round(bucket.reduce((sum, n) => sum + n, 0) / bucket.length)
  })
}

function median(values: (number | undefined)[]) {
  const sorted = values
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .sort((a, b) => a - b)
  if (sorted.length === 0) return undefined
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1]! + sorted[mid]!) / 2
}

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unknown error'
}
