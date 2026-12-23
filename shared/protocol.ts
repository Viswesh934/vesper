export const atmospheres = [
  {
    id: 'reverie',
    number: '01',
    name: 'Reverie',
    description: 'Soft edges, slow wonder, room to drift.',
    symbol: '◌',
  },
  {
    id: 'nocturne',
    number: '02',
    name: 'Nocturne',
    description: 'A little mystery after the day lets go.',
    symbol: '☾',
  },
  {
    id: 'wildwood',
    number: '03',
    name: 'Wildwood',
    description: 'Old paths, strange folklore, a hint of magic.',
    symbol: '✳',
  },
] as const

export type AtmosphereId = (typeof atmospheres)[number]['id']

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

// Scene vocabulary. The model only picks from these; the client draws them.
export const backdrops = ['castle', 'forest', 'village', 'mountain', 'sea', 'meadow'] as const
export const timesOfDay = ['day', 'dusk', 'night'] as const
export const characters = ['knight', 'princess', 'dragon', 'fox', 'owl', 'wizard', 'child'] as const
export const props = ['lantern', 'crown', 'book', 'tree', 'moon', 'star', 'flag', 'boat'] as const

export type Backdrop = (typeof backdrops)[number]
export type TimeOfDay = (typeof timesOfDay)[number]
export type Character = (typeof characters)[number]
export type Prop = (typeof props)[number]

export type Scene = {
  backdrop: Backdrop
  time: TimeOfDay
  characters: Character[]
  props: Prop[]
}

export type BookPage = { text: string; scene: Scene }

export type Book = {
  title: string
  atmosphere: AtmosphereId
  mood: MoodId
  tempo: Tempo
  pages: BookPage[]
}

export const bookLimits = {
  pages: 8,
  maxTitleLength: 60,
  maxPageTextLength: 320,
  maxCharacters: 2,
  maxProps: 3,
  listenSeconds: 45,
} as const

export type Vitals = {
  pulseBpm?: number
  breathingRatePerMin?: number
}

// The server picks the atmosphere and mood; the user only consents and begins.
export type ClientCommand =
  | { type: 'start'; shareVitals: boolean }
  | { type: 'stop' }

export type ServerMessage =
  | { type: 'session.started'; listenSeconds: number }
  | { type: 'session.stopped' }
  | { type: 'metrics'; vitals: Vitals }
  | { type: 'validation'; hint: string }
  | { type: 'book.writing' }
  | { type: 'book.ready'; book: Book }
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

export function isAtmosphereId(value: unknown): value is AtmosphereId {
  return atmospheres.some((option) => option.id === value)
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
    return typeof value.shareVitals === 'boolean'
      ? { type: 'start', shareVitals: value.shareVitals }
      : null
  }

  if (value.type === 'stop') {
    return { type: 'stop' }
  }

  return null
}

/**
 * Validates a scene. Unknown or duplicate tags are dropped rather than
 * rejected so a slightly-off model answer still renders.
 */
export function parseScene(value: unknown): Scene | null {
  if (!isRecord(value)) return null
  if (!isOneOf(backdrops, value.backdrop) || !isOneOf(timesOfDay, value.time)) {
    return null
  }
  const pick = <T extends string>(list: readonly T[], raw: unknown, max: number) =>
    Array.isArray(raw)
      ? [...new Set(raw.filter((item): item is T => isOneOf(list, item)))].slice(0, max)
      : []
  return {
    backdrop: value.backdrop,
    time: value.time,
    characters: pick(characters, value.characters, bookLimits.maxCharacters),
    props: pick(props, value.props, bookLimits.maxProps),
  }
}

export function parseBook(value: unknown): Book | null {
  if (!isRecord(value)) return null
  const title = cleanText(value.title, bookLimits.maxTitleLength)
  if (
    !title ||
    !isAtmosphereId(value.atmosphere) ||
    !isMoodId(value.mood) ||
    !isOneOf(tempos, value.tempo) ||
    !Array.isArray(value.pages) ||
    value.pages.length === 0 ||
    value.pages.length > bookLimits.pages
  ) {
    return null
  }
  const pages: BookPage[] = []
  for (const raw of value.pages) {
    if (!isRecord(raw)) return null
    const text = cleanText(raw.text, bookLimits.maxPageTextLength)
    const scene = parseScene(raw.scene)
    if (!text || !scene) return null
    pages.push({ text, scene })
  }
  return {
    title,
    atmosphere: value.atmosphere,
    mood: value.mood,
    tempo: value.tempo,
    pages,
  }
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
    return book ? { type: 'book.ready', book } : null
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
