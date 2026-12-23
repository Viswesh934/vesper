import OpenAI from 'openai'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  atmospheres,
  backdrops,
  bookLimits,
  characters,
  parseBook,
  props,
  timesOfDay,
  type AtmosphereId,
  type Book,
  type MoodId,
  type Tempo,
  type Vitals,
} from '../shared/protocol.ts'
import { templateBook } from './book-templates.ts'

/*
 * Token-saving book pipeline:
 * 1. Vitals are reduced to a coarse tempo bucket locally.
 * 2. Books are cached per (atmosphere, mood, tempo). Once a key has
 *    `maxVariants` books, requests are served from the cache at no cost.
 * 3. One structured-output call writes a whole book. Illustrations are scene
 *    tags drawn by the client, so no tokens are spent on SVG.
 * 4. A daily token budget caps spend; past it, or without a key, cached or
 *    handwritten template books are used.
 */

const maxVariants = 3
const maxOutputTokens = 900
const estimatedTokensPerBook = 1_300
const dailyTokenBudget = positiveInt(process.env.BOOK_DAILY_TOKEN_BUDGET, 60_000)
const cachePath = fileURLToPath(new URL('./.data/books.json', import.meta.url))

type CachedBook = Omit<Book, 'atmosphere' | 'mood' | 'tempo'>
type CacheFile = Record<string, CachedBook[]>
export type BookSource = 'cache' | 'openai' | 'template'

let cache: CacheFile | null = null
let cacheWrite: Promise<void> = Promise.resolve()
let openAiClient: OpenAI | null = null
const usage = { day: '', tokens: 0 }

export type BookRequest = {
  atmosphere: AtmosphereId
  mood: MoodId
  tempo: Tempo
  title?: string
}

export async function createBook(request: BookRequest): Promise<{ book: Book; source: BookSource }> {
  const key = `${request.atmosphere}:${request.mood}:${request.tempo}`
  const variants = (await loadCache())[key] ?? []

  let story: CachedBook | null = null
  let source: BookSource = 'cache'
  if (variants.length < maxVariants && canSpend()) {
    try {
      story = await generateStory(request)
      source = 'openai'
      await saveVariant(key, story)
    } catch (error) {
      console.error('[book] Generation failed, falling back:', errorMessage(error))
    }
  }
  if (!story && variants.length > 0) {
    story = variants[Math.floor(Math.random() * variants.length)]!
    source = 'cache'
  }
  if (!story) {
    story = templateBook(request.atmosphere, request.mood, request.tempo)
    source = 'template'
  }

  const book = parseBook({
    ...story,
    title: request.title ?? story.title,
    atmosphere: request.atmosphere,
    mood: request.mood,
    tempo: request.tempo,
  })
  if (!book) {
    throw new Error('The book could not be assembled.')
  }
  return { book, source }
}

const moodForTempo: Record<Tempo, MoodId[]> = {
  calm: ['sleepy'],
  steady: ['curious', 'merry'],
  lively: ['brave', 'merry'],
}

/**
 * The app chooses the setting itself so the user only has to press Begin.
 * Mood follows the tempo; the atmosphere varies for freshness. The key space
 * stays small (3 atmospheres x 5 tempo/mood pairs), which keeps the cache hot.
 */
export function chooseStyle(tempo: Tempo): { atmosphere: AtmosphereId; mood: MoodId } {
  const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!
  return { atmosphere: pick(atmospheres).id, mood: pick(moodForTempo[tempo]) }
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

async function generateStory(request: BookRequest): Promise<CachedBook> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set.')
  openAiClient ??= new OpenAI({ apiKey, timeout: 45_000, maxRetries: 1 })

  const atmosphere = atmospheres.find((a) => a.id === request.atmosphere)!
  const response = await openAiClient.responses.create({
    model: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
    instructions:
      `Write a children's picture book (ages 4-7) set in a gentle medieval fairy-tale world. ` +
      `Exactly ${bookLimits.pages} pages, each 1-3 simple sentences, under 45 words. ` +
      'Warm tone, mild peril at most, happy ending, consistent named hero. ' +
      'For each page choose scene tags that match its text. ' +
      'Tempo sets pacing: calm = slow and soothing, steady = even, lively = brisk adventure. ' +
      'Never mention health, heartbeats, breathing or measurements.',
    input: JSON.stringify({
      atmosphere: `${atmosphere.name}: ${atmosphere.description}`,
      mood: request.mood,
      tempo: request.tempo,
    }),
    max_output_tokens: maxOutputTokens,
    store: false,
    text: { format: { type: 'json_schema', name: 'book', strict: true, schema: bookSchema } },
  })
  recordUsage(response.usage?.total_tokens ?? estimatedTokensPerBook)

  const parsed: unknown = JSON.parse(response.output_text)
  const book = parseBook({ ...(parsed as object), atmosphere: request.atmosphere, mood: request.mood, tempo: request.tempo })
  if (!book || book.pages.length < bookLimits.pages - 2) {
    throw new Error('The model returned an invalid book.')
  }
  return { title: book.title, pages: book.pages }
}

const bookSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'pages'],
  properties: {
    title: { type: 'string' },
    pages: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'scene'],
        properties: {
          text: { type: 'string' },
          scene: {
            type: 'object',
            additionalProperties: false,
            required: ['backdrop', 'time', 'characters', 'props'],
            properties: {
              backdrop: { type: 'string', enum: [...backdrops] },
              time: { type: 'string', enum: [...timesOfDay] },
              characters: { type: 'array', items: { type: 'string', enum: [...characters] } },
              props: { type: 'array', items: { type: 'string', enum: [...props] } },
            },
          },
        },
      },
    },
  },
} as const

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
  try {
    const raw: unknown = JSON.parse(await readFile(cachePath, 'utf8'))
    cache = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as CacheFile) : {}
  } catch {
    cache = {}
  }
  return cache
}

function saveVariant(key: string, story: CachedBook) {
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
