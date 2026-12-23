import { isThemeId, themes, type ThemeId } from './themes.ts'

export { themeIds, themes, type ThemeId } from './themes.ts'

export const moods = [
  { id: 'merry', name: 'Merry' },
  { id: 'sleepy', name: 'Sleepy' },
  { id: 'brave', name: 'Brave' },
  { id: 'curious', name: 'Curious' },
] as const

export type MoodId = (typeof moods)[number]['id']

/** Coarse pace derived from vitals. Never sent as raw numbers. */
export const tempos = ['calm', 'steady', 'lively'] as const
export type Tempo = (typeof tempos)[number]

export const timesOfDay = ['day', 'dusk', 'night'] as const
export type TimeOfDay = (typeof timesOfDay)[number]

/** Tags come from the book's theme vocabulary (see themes.ts). */
export type Scene = {
  backdrop: string
  time: TimeOfDay
  characters: string[]
  props: string[]
}

/** One picture plus a few short paragraphs; laid out across two book pages. */
export type StoryScene = { scene: Scene; paragraphs: string[] }

export type Story = { title: string; scenes: StoryScene[] }

export type Book = Story & {
  id: string
  theme: ThemeId
  mood: MoodId
  tempo: Tempo
}

export type Range = { avg: number; min: number; max: number }

/** Gentle labels for the reader's overall expression; nothing negative is shown. */
export const looks = ['smiling', 'wondering', 'peaceful'] as const
export type Look = (typeof looks)[number]

/** What the camera read during the session, shown on the book's last spread. */
export type Reading = {
  seconds: number
  pulse: Range | null
  breathing: Range | null
  /** Pulse over time, downsampled to at most `maxTrace` points. */
  pulseTrace: number[]
  /** Tempo from the real readings, even when they did not shape the story. */
  tempo: Tempo
  /** Heart-rate variability (RMSSD, milliseconds). */
  hrv: Range | null
  blinks: number | null
  look: Look | null
}

export const bookLimits = {
  // 5 scenes x 2 pages = a 10-page story. Accept a little slack from the model.
  targetScenes: 5,
  minScenes: 4,
  maxScenes: 6,
  minParagraphs: 1,
  maxParagraphs: 4,
  maxParagraphLength: 320,
  maxTitleLength: 60,
  maxCharacters: 2,
  maxProps: 3,
  maxSeen: 50,
  maxTrace: 40,
  // A full minute gives HRV and breathing time to settle.
  listenSeconds: 60,
} as const

export function isBookId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9-]{1,40}$/.test(value)
}

export type Vitals = {
  pulseBpm?: number
  breathingRatePerMin?: number
}

// The server picks the theme and mood; the user only consents and begins.
/** `book` makes a storybook; `breathe` is a guided minute with a before/after result. */
export const sessionModes = ['book', 'breathe'] as const
export type SessionMode = (typeof sessionModes)[number]

export type ClientCommand =
  | { type: 'start'; mode: SessionMode; shareVitals: boolean; seen: string[] }
  | { type: 'stop' }

export type VitalsSnapshot = { pulse: number | null; breathing: number | null }

/** Averages from the first and last part of a breathing session. */
export type BreatheResult = { seconds: number; before: VitalsSnapshot; after: VitalsSnapshot }

export type ServerMessage =
  | { type: 'session.started'; listenSeconds: number }
  | { type: 'session.stopped' }
  | { type: 'metrics'; vitals: Vitals }
  | { type: 'validation'; hint: string }
  | { type: 'book.writing' }
  | { type: 'book.ready'; book: Book; reading: Reading | null }
  | { type: 'breathe.result'; result: BreatheResult }
  | { type: 'error'; code: string; message: string }

export const frameProtocol = {
  magic: 0x56535031,
  headerBytes: 8,
  maxBytes: 512 * 1024,
  // Phones send portrait frames, so either side may be the long one.
  maxWidth: 640,
  maxHeight: 640,
  minWidth: 160,
  minHeight: 120,
} as const

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
}

export function isMoodId(value: unknown): value is MoodId {
  return moods.some((option) => option.id === value)
}

/** Collapses whitespace, strips control characters, and trims to `maxLength`. */
export function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const text = value
    // oxlint-disable-next-line no-control-regex -- stripping control chars is the point
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim()
  return text || null
}

export function parseClientCommand(value: unknown): ClientCommand | null {
  if (!isRecord(value) || typeof value.type !== 'string') {
    return null
  }

  if (value.type === 'start') {
    if (typeof value.shareVitals !== 'boolean') return null
    if (value.seen !== undefined && !Array.isArray(value.seen)) return null
    // Book IDs this device has already read, so the server can avoid repeats.
    const seen = Array.isArray(value.seen)
      ? [...new Set(value.seen.filter(isBookId))].slice(-bookLimits.maxSeen)
      : []
    if (value.mode !== undefined && !isOneOf(sessionModes, value.mode)) return null
    const mode = isOneOf(sessionModes, value.mode) ? value.mode : 'book'
    return { type: 'start', mode, shareVitals: value.shareVitals, seen }
  }

  if (value.type === 'stop') {
    return { type: 'stop' }
  }

  return null
}

/**
 * Validates a scene against its theme. Unknown or duplicate tags are dropped
 * rather than rejected so a slightly-off model answer still renders.
 */
export function parseScene(value: unknown, theme: ThemeId): Scene | null {
  if (!isRecord(value)) return null
  const vocab = themes[theme]
  if (!isOneOf(vocab.backdrops, value.backdrop) || !isOneOf(timesOfDay, value.time)) {
    return null
  }
  const pick = (list: readonly string[], raw: unknown, max: number) =>
    Array.isArray(raw)
      ? [...new Set(raw.filter((item): item is string => isOneOf(list, item)))].slice(0, max)
      : []
  return {
    backdrop: value.backdrop,
    time: value.time,
    characters: pick(vocab.characters, value.characters, bookLimits.maxCharacters),
    props: pick(vocab.props, value.props, bookLimits.maxProps),
  }
}

/** Validates a title and its scenes. Over-long paragraphs reject the story
 * rather than being cut mid-sentence. */
export function parseStory(value: unknown, theme: ThemeId): Story | null {
  if (!isRecord(value) || !Array.isArray(value.scenes)) return null
  const title = cleanText(value.title, bookLimits.maxTitleLength)
  if (
    !title ||
    value.scenes.length < bookLimits.minScenes ||
    value.scenes.length > bookLimits.maxScenes
  ) {
    return null
  }
  const scenes: StoryScene[] = []
  for (const raw of value.scenes) {
    if (!isRecord(raw) || !Array.isArray(raw.paragraphs)) return null
    const scene = parseScene(raw.scene, theme)
    if (
      !scene ||
      raw.paragraphs.length < bookLimits.minParagraphs ||
      raw.paragraphs.length > bookLimits.maxParagraphs
    ) {
      return null
    }
    const paragraphs: string[] = []
    for (const item of raw.paragraphs) {
      const text = cleanText(item, Number.MAX_SAFE_INTEGER)
      if (!text || text.length > bookLimits.maxParagraphLength) return null
      paragraphs.push(text)
    }
    scenes.push({ scene, paragraphs })
  }
  return { title, scenes }
}

export function parseBook(value: unknown): Book | null {
  if (
    !isRecord(value) ||
    !isBookId(value.id) ||
    !isThemeId(value.theme) ||
    !isMoodId(value.mood) ||
    !isOneOf(tempos, value.tempo)
  ) {
    return null
  }
  const story = parseStory(value, value.theme)
  if (!story) return null
  return {
    id: value.id,
    theme: value.theme,
    mood: value.mood,
    tempo: value.tempo,
    ...story,
  }
}

function parseRange(value: unknown, min: number, max: number): Range | null {
  if (!isRecord(value)) return null
  const inRange = (n: unknown): n is number =>
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max
  return inRange(value.avg) && inRange(value.min) && inRange(value.max)
    ? { avg: value.avg, min: value.min, max: value.max }
    : null
}

export function parseReading(value: unknown): Reading | null {
  if (
    !isRecord(value) ||
    typeof value.seconds !== 'number' ||
    !Number.isFinite(value.seconds) ||
    value.seconds < 0 ||
    value.seconds > 3600 ||
    !isOneOf(tempos, value.tempo) ||
    !Array.isArray(value.pulseTrace)
  ) {
    return null
  }
  const pulseTrace = value.pulseTrace
    .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 35 && n <= 220)
    .slice(0, bookLimits.maxTrace)
  const blinks =
    typeof value.blinks === 'number' && Number.isInteger(value.blinks) && value.blinks >= 0 && value.blinks <= 2000
      ? value.blinks
      : null
  return {
    seconds: value.seconds,
    pulse: value.pulse === null ? null : parseRange(value.pulse, 35, 220),
    breathing: value.breathing === null ? null : parseRange(value.breathing, 4, 60),
    pulseTrace,
    tempo: value.tempo,
    hrv: value.hrv == null ? null : parseRange(value.hrv, 5, 300),
    blinks,
    look: isOneOf(looks, value.look) ? value.look : null,
  }
}

function parseSnapshot(value: unknown): VitalsSnapshot | null {
  if (!isRecord(value)) return null
  const num = (n: unknown, min: number, max: number) =>
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max ? n : null
  return { pulse: num(value.pulse, 35, 220), breathing: num(value.breathing, 4, 60) }
}

export function parseBreatheResult(value: unknown): BreatheResult | null {
  if (!isRecord(value) || typeof value.seconds !== 'number' || !Number.isFinite(value.seconds)) return null
  const before = parseSnapshot(value.before)
  const after = parseSnapshot(value.after)
  return before && after ? { seconds: value.seconds, before, after } : null
}

export function parseFramePacket(
  packet: Uint8Array,
): { width: number; height: number; jpeg: Uint8Array } | null {
  if (
    packet.byteLength <= frameProtocol.headerBytes ||
    packet.byteLength > frameProtocol.maxBytes
  ) {
    return null
  }

  const header = new DataView(
    packet.buffer,
    packet.byteOffset,
    frameProtocol.headerBytes,
  )
  const width = header.getUint16(4)
  const height = header.getUint16(6)

  if (
    header.getUint32(0) !== frameProtocol.magic ||
    width < frameProtocol.minWidth ||
    height < frameProtocol.minHeight ||
    width > frameProtocol.maxWidth ||
    height > frameProtocol.maxHeight
  ) {
    return null
  }

  return {
    width,
    height,
    jpeg: packet.subarray(frameProtocol.headerBytes),
  }
}

export function encodeFramePacket(
  width: number,
  height: number,
  jpeg: Uint8Array,
): Uint8Array {
  const packet = new Uint8Array(frameProtocol.headerBytes + jpeg.byteLength)
  const header = new DataView(packet.buffer)
  header.setUint32(0, frameProtocol.magic)
  header.setUint16(4, width)
  header.setUint16(6, height)
  packet.set(jpeg, frameProtocol.headerBytes)
  return packet
}

export function parseServerMessage(value: unknown): ServerMessage | null {
  if (!isRecord(value) || typeof value.type !== 'string') {
    return null
  }

  if (value.type === 'session.started') {
    return typeof value.listenSeconds === 'number' &&
      Number.isFinite(value.listenSeconds) &&
      value.listenSeconds > 0
      ? { type: 'session.started', listenSeconds: value.listenSeconds }
      : null
  }

  if (value.type === 'session.stopped' || value.type === 'book.writing') {
    return { type: value.type }
  }

  if (value.type === 'validation' && typeof value.hint === 'string') {
    return { type: 'validation', hint: value.hint }
  }

  if (value.type === 'book.ready') {
    const book = parseBook(value.book)
    if (!book) return null
    const reading = value.reading === null ? null : parseReading(value.reading)
    return { type: 'book.ready', book, reading }
  }

  if (value.type === 'breathe.result') {
    const result = parseBreatheResult(value.result)
    return result ? { type: 'breathe.result', result } : null
  }

  if (
    value.type === 'error' &&
    typeof value.code === 'string' &&
    typeof value.message === 'string'
  ) {
    return { type: 'error', code: value.code, message: value.message }
  }

  if (value.type === 'metrics' && isRecord(value.vitals)) {
    const vitals: Vitals = {}
    if ('pulseBpm' in value.vitals) {
      const pulseBpm = value.vitals.pulseBpm
      if (
        typeof pulseBpm !== 'number' ||
        !Number.isFinite(pulseBpm) ||
        pulseBpm < 35 ||
        pulseBpm > 220
      ) {
        return null
      }
      vitals.pulseBpm = pulseBpm
    }
    if ('breathingRatePerMin' in value.vitals) {
      const breathingRatePerMin = value.vitals.breathingRatePerMin
      if (
        typeof breathingRatePerMin !== 'number' ||
        !Number.isFinite(breathingRatePerMin) ||
        breathingRatePerMin < 4 ||
        breathingRatePerMin > 60
      ) {
        return null
      }
      vitals.breathingRatePerMin = breathingRatePerMin
    }
    return { type: 'metrics', vitals }
  }

  return null
}
