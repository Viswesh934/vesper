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

export type Vitals = {
  pulseBpm?: number
  breathingRatePerMin?: number
}

export type ClientCommand =
  | { type: 'start'; atmosphere: AtmosphereId; shareVitals: boolean }
  | { type: 'story.generate' }
  | { type: 'stop' }

export type ServerMessage =
  | { type: 'session.started' }
  | { type: 'session.stopped' }
  | { type: 'metrics'; vitals: Vitals }
  | { type: 'validation'; hint: string }
  | { type: 'story.generating' }
  | { type: 'story.segment'; text: string }
  | { type: 'error'; code: string; message: string }

export const frameProtocol = {
  magic: 0x56535031,
  headerBytes: 8,
  maxBytes: 512 * 1024,
  maxWidth: 640,
  maxHeight: 480,
  minWidth: 160,
  minHeight: 120,
} as const

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isAtmosphereId(value: unknown): value is AtmosphereId {
  return atmospheres.some((option) => option.id === value)
}

export function parseClientCommand(value: unknown): ClientCommand | null {
  if (!isRecord(value) || typeof value.type !== 'string') {
    return null
  }

  if (value.type === 'start') {
    if (
      !isAtmosphereId(value.atmosphere) ||
      typeof value.shareVitals !== 'boolean'
    ) {
      return null
    }
    return {
      type: 'start',
      atmosphere: value.atmosphere,
      shareVitals: value.shareVitals,
    }
  }

  if (value.type === 'story.generate' || value.type === 'stop') {
    return { type: value.type }
  }

  return null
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

  if (value.type === 'session.started' || value.type === 'session.stopped') {
    return { type: value.type }
  }

  if (
    value.type === 'validation' &&
    typeof value.hint === 'string'
  ) {
    return { type: 'validation', hint: value.hint }
  }

  if (
    value.type === 'story.generating'
  ) {
    return { type: 'story.generating' }
  }

  if (
    value.type === 'story.segment' &&
    typeof value.text === 'string'
  ) {
    return { type: 'story.segment', text: value.text }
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
