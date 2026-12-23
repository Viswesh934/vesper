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
