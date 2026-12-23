import { isRecord, type Look, type Vitals } from '../shared/protocol.ts'

/*
 * Reads decoded SmartSpectra Metrics packets. Packets repeat recent history,
 * so every stream is de-duplicated by timestamp. Readings the SDK marks as
 * unstable or low-confidence are ignored.
 */

/** Minimum SDK confidence (0-100) for a pulse, HRV or expression reading. */
const minConfidence = 50

// presage.smartspectra.ExpressionType
const happy = 5
const neutral = 6
const surprise = 8

type Entry = Record<string, unknown>

function micros(value: unknown): number {
  if (typeof value === 'number') return value
  if (isRecord(value) && typeof value.toNumber === 'function') {
    return (value.toNumber as () => number)()
  }
  return Number.NaN
}

function trusted(entry: Entry) {
  if (entry.stable === false) return false
  return typeof entry.confidence !== 'number' || entry.confidence >= minConfidence
}

/** Accumulates one session's readings. */
export class MetricsReader {
  private readonly last = new Map<string, number>()
  private wasBlinking = false
  readonly hrv: number[] = []
  blinks = 0
  private sawFace = false
  private readonly looks = { happy: 0, neutral: 0, surprise: 0, frames: 0 }

  /** Returns the newest trusted pulse/breathing for the live display. */
  read(value: unknown): Vitals {
    if (!isRecord(value)) return {}
    const cardio = isRecord(value.cardio) ? value.cardio : {}
    const breathing = isRecord(value.breathing) ? value.breathing : {}
    const face = isRecord(value.face) ? value.face : {}

    const vitals: Vitals = {}
    const pulse = this.fresh('pulse', cardio.pulseRate).filter(trusted).at(-1)
    if (typeof pulse?.value === 'number' && pulse.value >= 35 && pulse.value <= 220) {
      vitals.pulseBpm = Math.round(pulse.value)
    }
    const rate = this.fresh('breathing', breathing.rate).filter(trusted).at(-1)
    if (typeof rate?.value === 'number' && rate.value >= 4 && rate.value <= 60) {
      vitals.breathingRatePerMin = Math.round(rate.value * 10) / 10
    }

    for (const entry of this.fresh('hrv', cardio.hrv).filter(trusted)) {
      // RMSSD in milliseconds; keep only plausible values.
      if (typeof entry.rmssd === 'number' && entry.rmssd >= 5 && entry.rmssd <= 300) {
        this.hrv.push(entry.rmssd)
      }
    }

    for (const entry of this.fresh('blink', face.blinking)) {
      if (entry.stable === false) continue
      this.sawFace = true
      const blinking = entry.detected === true
      if (blinking && !this.wasBlinking) this.blinks += 1
      this.wasBlinking = blinking
    }

    for (const entry of this.fresh('expression', face.expression)) {
      if (entry.stable === false || !Array.isArray(entry.scores)) continue
      const top = entry.scores
        .filter((score): score is Entry => isRecord(score) && typeof score.confidence === 'number')
        .sort((a, b) => (b.confidence as number) - (a.confidence as number))[0]
      if (!top || (top.confidence as number) < minConfidence) continue
      this.looks.frames += 1
      if (top.type === happy) this.looks.happy += 1
      else if (top.type === neutral) this.looks.neutral += 1
      else if (top.type === surprise) this.looks.surprise += 1
    }
    return vitals
  }

  /** Blink count, or null if the face was never tracked. */
  blinkCount(): number | null {
    return this.sawFace ? this.blinks : null
  }

  /**
   * The reader's overall look. Only gentle, positive labels are ever shown;
   * other expressions simply count toward "peaceful".
   */
  look(): Look | null {
    const { happy: smiles, surprise: wonder, frames } = this.looks
    if (frames < 5) return null
    if (smiles / frames >= 0.25) return 'smiling'
    if (wonder / frames >= 0.25) return 'wondering'
    return 'peaceful'
  }

  /** Entries newer than the last packet for this stream, oldest first. */
  private fresh(stream: string, list: unknown): Entry[] {
    if (!Array.isArray(list)) return []
    const since = this.last.get(stream) ?? Number.NEGATIVE_INFINITY
    const entries = list
      .filter(isRecord)
      .map((entry) => ({ entry, ts: micros(entry.timestamp) }))
      .filter(({ ts }) => !Number.isFinite(ts) || ts > since)
      .sort((a, b) => a.ts - b.ts)
    const newest = entries.reduce((max, { ts }) => (Number.isFinite(ts) ? Math.max(max, ts) : max), since)
    this.last.set(stream, newest)
    return entries.map(({ entry }) => entry)
  }
}
