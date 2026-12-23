/*
 * Breathing chants, synthesised live with Web Audio (no recordings).
 * Every chant follows the pacer's 10 s cycle: 4 s breathing in (quiet),
 * 6 s breathing out (the chant). These are gentle imitations made for
 * relaxing, not recordings of the traditions that inspired them.
 */

export const chantKinds = [
  {
    id: 'om',
    name: 'Om',
    note: 'A sacred syllable in Hindu, Buddhist and Jain traditions, hummed softly on each out-breath.',
  },
  {
    id: 'throat',
    name: 'Throat song',
    note: 'A low drone with whistled overtones, inspired by Mongolian khöömii.',
  },
  {
    id: 'bowl',
    name: 'Singing bowl',
    note: 'A bowl rings as each out-breath begins and fades as you let go.',
  },
  { id: 'silence', name: 'Silence', note: 'Just you and your breath.' },
] as const

export type ChantKind = (typeof chantKinds)[number]['id']

/** The chant after `kind`, wrapping round; the sound pill cycles with this. */
export function nextChant(kind: ChantKind): ChantKind {
  const index = chantKinds.findIndex((option) => option.id === kind)
  return chantKinds[(index + 1) % chantKinds.length]!.id
}

export function isChantKind(value: unknown): value is ChantKind {
  return chantKinds.some((kind) => kind.id === value)
}

const cycleSec = 10
const inhaleSec = 4
const exhaleSec = 6

type Run = { bus: GainNode; sources: AudioScheduledSourceNode[] }

export class ChantPlayer {
  private ctx: AudioContext | null = null
  private wet: ConvolverNode | null = null
  private run: Run | null = null

  /** Create/resume audio. Call from a click or tap so browsers allow sound. */
  unlock() {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return null
    this.ctx ??= new AudioContext()
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  /**
   * Play `kind` for the rest of a session. `elapsedSec` is how far into the
   * session we are, so the chant lines up with the pacer's breath cycle.
   */
  start(kind: ChantKind, elapsedSec: number, totalSec: number) {
    this.stop(0.4)
    if (kind === 'silence') return
    const ctx = this.unlock()
    if (!ctx) return

    const now = ctx.currentTime
    const bus = ctx.createGain()
    bus.gain.setValueAtTime(0.0001, now)
    bus.gain.exponentialRampToValueAtTime(0.85, now + 1.2)
    bus.connect(ctx.destination)
    bus.connect(this.reverb(ctx))
    const run: Run = { bus, sources: [] }
    this.run = run

    const end = now + Math.max(0, totalSec - elapsedSec)
    const cycleStart = now - (elapsedSec % cycleSec)
    if (kind === 'throat') droneFor(ctx, run, now, end)
    for (let t = cycleStart; t < end; t += cycleSec) {
      const outStart = t + inhaleSec
      // Skip an out-breath that is already mostly over.
      if (outStart + exhaleSec - 1 < now) continue
      const start = Math.max(outStart, now)
      const duration = outStart + exhaleSec - start
      if (kind === 'om') om(ctx, run, start, duration)
      else if (kind === 'throat') overtones(ctx, run, start, duration)
      else bowl(ctx, run, start)
    }
  }

  /** Fade out whatever is playing. */
  stop(fadeSec = 1.5) {
    const run = this.run
    const ctx = this.ctx
    this.run = null
    if (!run || !ctx) return
    const now = ctx.currentTime
    run.bus.gain.cancelScheduledValues(now)
    run.bus.gain.setTargetAtTime(0.0001, now, fadeSec / 4)
    for (const source of run.sources) {
      try {
        source.stop(now + fadeSec)
      } catch {
        // Already stopped.
      }
    }
    window.setTimeout(() => run.bus.disconnect(), fadeSec * 1000 + 300)
  }

  /** A soft room: 2.8 s of decaying noise as an impulse response. */
  private reverb(ctx: AudioContext) {
    if (this.wet) return this.wet
    const seconds = 2.8
    const length = Math.floor(ctx.sampleRate * seconds)
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel)
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3)
      }
    }
    const convolver = ctx.createConvolver()
    convolver.buffer = impulse
    const level = ctx.createGain()
    level.gain.value = 0.35
    convolver.connect(level).connect(ctx.destination)
    this.wet = convolver
    return convolver
  }
}

function osc(ctx: AudioContext, run: Run, type: OscillatorType, frequency: number, start: number, stop: number) {
  const node = ctx.createOscillator()
  node.type = type
  node.frequency.value = frequency
  node.start(start)
  node.stop(stop)
  run.sources.push(node)
  return node
}

/**
 * "Aaa-ooo-mmm": a buzzy voice through three vowel formants that close from
 * an open A, through O and U, into a hummed M.
 */
function om(ctx: AudioContext, run: Run, start: number, duration: number) {
  const f0 = 136.1
  const stop = start + duration + 0.2
  const voice = osc(ctx, run, 'sawtooth', f0, start, stop)
  const sub = osc(ctx, run, 'sine', f0 / 2, start, stop)
  const vibrato = osc(ctx, run, 'sine', 4.6, start, stop)
  const depth = ctx.createGain()
  depth.gain.value = 0.9
  vibrato.connect(depth).connect(voice.frequency)

  const envelope = ctx.createGain()
  envelope.gain.setValueAtTime(0.0001, start)
  envelope.gain.exponentialRampToValueAtTime(0.16, start + 0.5)
  envelope.gain.setValueAtTime(0.16, start + duration - 0.9)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  envelope.connect(run.bus)

  const vowels = { a: [730, 1090, 2440], o: [500, 850, 2600], u: [325, 700, 2530] }
  const levels = [1, 0.5, 0.18]
  const open = Math.min(1.3, duration * 0.25)
  const close = Math.min(duration * 0.6, duration - 1.2)
  vowels.a.forEach((freq, i) => {
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 6
    band.frequency.setValueAtTime(freq, start)
    band.frequency.linearRampToValueAtTime(vowels.o[i]!, start + open + 0.8)
    band.frequency.linearRampToValueAtTime(vowels.u[i]!, start + close)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(levels[i]!, start)
    gain.gain.setValueAtTime(levels[i]!, start + close)
    gain.gain.linearRampToValueAtTime(0.03, start + close + 0.6)
    voice.connect(band).connect(gain).connect(envelope)
  })

  // The closing hum: a darker, muffled voice that takes over at "M".
  const hum = ctx.createBiquadFilter()
  hum.type = 'lowpass'
  hum.frequency.value = 340
  const humGain = ctx.createGain()
  humGain.gain.setValueAtTime(0.15, start)
  humGain.gain.setValueAtTime(0.15, start + close)
  humGain.gain.linearRampToValueAtTime(1.1, start + close + 0.6)
  voice.connect(hum).connect(humGain).connect(envelope)

  const subGain = ctx.createGain()
  subGain.gain.value = 0.45
  sub.connect(subGain).connect(envelope)
}

/** The throat-song drone: two slightly detuned low voices, louder on each out-breath. */
function droneFor(ctx: AudioContext, run: Run, start: number, end: number) {
  const f0 = 110
  const body = ctx.createBiquadFilter()
  body.type = 'lowpass'
  body.frequency.value = 900
  const gain = ctx.createGain()
  gain.gain.value = 0.07
  body.connect(gain).connect(run.bus)
  for (const detune of [-4, 4]) {
    const voice = osc(ctx, run, 'sawtooth', f0, start, end + 0.5)
    voice.detune.value = detune
    voice.connect(body)
  }
}

/** A whistled melody picked out of the drone's harmonics, one phrase per out-breath. */
function overtones(ctx: AudioContext, run: Run, start: number, duration: number) {
  const f0 = 110
  const stop = start + duration + 0.2
  const voice = osc(ctx, run, 'sawtooth', f0, start, stop)
  const whistle = ctx.createBiquadFilter()
  whistle.type = 'bandpass'
  whistle.Q.value = 32
  const melody = [8, 9, 10, 9, 8, 12, 10, 8]
  const step = duration / melody.length
  const glide = Math.min(0.18, step / 2)
  whistle.frequency.setValueAtTime(f0 * melody[0]!, start)
  melody.forEach((harmonic, i) => {
    if (i === 0) return
    // Hold the previous note, then glide to this one.
    const at = start + i * step
    whistle.frequency.setValueAtTime(f0 * melody[i - 1]!, at)
    whistle.frequency.exponentialRampToValueAtTime(f0 * harmonic, at + glide)
  })
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(2.2, start + 0.6)
  gain.gain.setValueAtTime(2.2, start + duration - 0.8)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  voice.connect(whistle).connect(gain).connect(run.bus)
}

/** One strike: inharmonic partials, each a slowly beating pair, ringing out. */
function bowl(ctx: AudioContext, run: Run, start: number) {
  const base = 196
  const partials: [number, number, number][] = [
    [1, 0.11, 7],
    [2.71, 0.05, 5],
    [5.15, 0.025, 3.5],
    [8.4, 0.012, 2.2],
  ]
  for (const [ratio, level, decay] of partials) {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(level, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay)
    gain.connect(run.bus)
    for (const beat of [-0.6, 0.6]) {
      osc(ctx, run, 'sine', base * ratio + beat, start, start + decay + 0.1).connect(gain)
    }
  }
}
