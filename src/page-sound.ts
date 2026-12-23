/*
 * A soft page turn, synthesised with Web Audio (no audio files).
 *
 * Real paper sounds warm and airy rather than sharp, so this uses smooth
 * "brown" noise kept below ~2 kHz: a slow swell of air as the page lifts and
 * sweeps over, a faint paper texture on top, and a muffled pat as it lands.
 * Each turn varies slightly so repeated turns don't sound mechanical.
 */

let context: AudioContext | null = null
let brown: AudioBuffer | null = null

function audio() {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  context ??= new AudioContext()
  if (!brown) {
    const length = Math.floor(context.sampleRate * 1.2)
    brown = context.createBuffer(1, length, context.sampleRate)
    const data = brown.getChannelData(0)
    // Brown noise: a gentle random walk, much softer than white noise.
    let last = 0
    for (let i = 0; i < length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
      data[i] = last * 3.5
    }
  }
  return { ctx: context, buffer: brown }
}

type Layer = {
  start: number
  duration: number
  /** Low-pass cutoff at the start, the middle and the end of the sound. */
  cutoff: [number, number, number]
  peak: number
  /** Fraction of the duration spent swelling in (the rest fades out). */
  rise: number
}

function layer(ctx: AudioContext, buffer: AudioBuffer, { start, duration, cutoff, peak, rise }: Layer) {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = 0.85 + Math.random() * 0.2

  const lowCut = ctx.createBiquadFilter()
  lowCut.type = 'highpass'
  lowCut.frequency.value = 120

  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.Q.value = 0.5
  tone.frequency.setValueAtTime(cutoff[0], start)
  tone.frequency.linearRampToValueAtTime(cutoff[1], start + duration * 0.45)
  tone.frequency.linearRampToValueAtTime(cutoff[2], start + duration)

  // A smooth swell and fade: no sharp edges.
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(peak, start + duration * rise)
  gain.gain.setTargetAtTime(0, start + duration * rise, duration * (1 - rise) / 3)

  source.connect(lowCut).connect(tone).connect(gain).connect(ctx.destination)
  source.start(start, Math.random() * 0.4, duration + 0.3)
}

/**
 * A soft, magical chime for the finale: a rising pentatonic arpeggio of
 * bell-like tones (a sine with a quiet octave above), each ringing out.
 */
export function playFinaleChime() {
  const sound = audio()
  if (!sound) return
  const { ctx } = sound
  if (ctx.state === 'suspended') void ctx.resume()
  const notes = [523.25, 659.25, 783.99, 880, 1046.5, 1318.5, 1568, 2093]
  const now = ctx.currentTime + 0.25
  notes.forEach((frequency, i) => {
    const start = now + i * 0.11
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.045, start + 0.015)
    gain.gain.setTargetAtTime(0, start + 0.02, 0.45)
    gain.connect(ctx.destination)
    for (const [ratio, level] of [[1, 1], [2, 0.25]] as const) {
      const tone = ctx.createOscillator()
      tone.type = 'sine'
      tone.frequency.value = frequency * ratio
      const partial = ctx.createGain()
      partial.gain.value = level
      tone.connect(partial).connect(gain)
      tone.start(start)
      tone.stop(start + 2.4)
    }
  })
}

let white: AudioBuffer | null = null

/**
 * The swarm leaving the book: a soft rush of many wings (noise pulsed at
 * wing-beat speed, several flocks at different rates drifting left and
 * right) and a sprinkling of little bird chirps.
 */
export function playFlutter() {
  const sound = audio()
  if (!sound) return
  const { ctx } = sound
  if (ctx.state === 'suspended') void ctx.resume()
  if (!white) {
    white = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 5), ctx.sampleRate)
    const data = white.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }

  const start = ctx.currentTime + 0.3
  const length = 4.2
  // Wings: each flock is noise whose loudness is pulsed by a wing-beat LFO.
  for (const [beat, centre, pan] of [[14, 1300, -0.6], [18, 1700, 0.5], [23, 2200, 0], [11, 1000, 0.3]] as const) {
    const source = ctx.createBufferSource()
    source.buffer = white
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = centre
    band.Q.value = 0.9

    const wings = ctx.createGain()
    wings.gain.value = 0.5
    const lfo = ctx.createOscillator()
    lfo.frequency.value = beat
    const depth = ctx.createGain()
    depth.gain.value = 0.5
    lfo.connect(depth).connect(wings.gain)

    const swell = ctx.createGain()
    swell.gain.setValueAtTime(0, start)
    swell.gain.linearRampToValueAtTime(0.05, start + 0.9)
    swell.gain.setValueAtTime(0.05, start + length - 1.6)
    swell.gain.linearRampToValueAtTime(0, start + length)

    const panner = ctx.createStereoPanner()
    panner.pan.setValueAtTime(pan, start)
    panner.pan.linearRampToValueAtTime(-pan * 0.8, start + length)

    source.connect(band).connect(wings).connect(swell).connect(panner).connect(ctx.destination)
    source.start(start, Math.random(), length + 0.2)
    lfo.start(start)
    lfo.stop(start + length + 0.2)
  }

  // Birds: short rising chirps in twos and threes, scattered through the flight.
  for (let i = 0; i < 9; i++) {
    const at = start + 0.6 + Math.random() * 3
    const base = 2400 + Math.random() * 1400
    const notes = 2 + Math.floor(Math.random() * 2)
    for (let n = 0; n < notes; n++) {
      const t = at + n * 0.09
      const tone = ctx.createOscillator()
      tone.type = 'sine'
      tone.frequency.setValueAtTime(base, t)
      tone.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.06)
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.025, t + 0.01)
      gain.gain.setTargetAtTime(0, t + 0.03, 0.02)
      const panner = ctx.createStereoPanner()
      panner.pan.value = Math.random() * 1.6 - 0.8
      tone.connect(gain).connect(panner).connect(ctx.destination)
      tone.start(t)
      tone.stop(t + 0.15)
    }
  }
}

export function playPageTurn() {
  const sound = audio()
  if (!sound) return
  const { ctx, buffer } = sound
  if (ctx.state === 'suspended') void ctx.resume()
  const now = ctx.currentTime + 0.01
  const lift = 0.55 + Math.random() * 0.1

  // The page lifts and sweeps over: a soft rush of air.
  layer(ctx, buffer, { start: now, duration: lift, cutoff: [700, 1900, 900], peak: 0.16, rise: 0.55 })
  // A faint whisper of paper texture riding on top.
  layer(ctx, buffer, { start: now + 0.08, duration: lift * 0.7, cutoff: [2200, 2600, 1800], peak: 0.035, rise: 0.4 })
  // It settles: a muffled pat as it lies flat.
  layer(ctx, buffer, { start: now + lift - 0.06, duration: 0.18, cutoff: [420, 300, 200], peak: 0.12, rise: 0.25 })
}
