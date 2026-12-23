/*
 * A soft paper page-turn, synthesised with Web Audio (no audio files):
 * a swish of band-passed noise that sweeps up as the page lifts, then a
 * short, low "flap" as it settles. Slightly varied each time so repeated
 * turns don't sound mechanical.
 */

let context: AudioContext | null = null
let noise: AudioBuffer | null = null

function audio() {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  context ??= new AudioContext()
  if (!noise) {
    const length = Math.floor(context.sampleRate * 0.9)
    noise = context.createBuffer(1, length, context.sampleRate)
    const data = noise.getChannelData(0)
    // Pink-ish noise: paper sounds softer than pure white noise.
    let last = 0
    for (let i = 0; i < length; i++) {
      last = 0.97 * last + 0.03 * (Math.random() * 2 - 1)
      data[i] = last * 6 + (Math.random() * 2 - 1) * 0.25
    }
  }
  return { ctx: context, buffer: noise }
}

function burst(
  ctx: AudioContext,
  buffer: AudioBuffer,
  start: number,
  duration: number,
  from: number,
  to: number,
  peak: number,
) {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = 0.9 + Math.random() * 0.2
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 0.9
  filter.frequency.setValueAtTime(from, start)
  filter.frequency.exponentialRampToValueAtTime(to, start + duration)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + duration * 0.35)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start(start, Math.random() * 0.3, duration)
}

export function playPageTurn() {
  const sound = audio()
  if (!sound) return
  const { ctx, buffer } = sound
  if (ctx.state === 'suspended') void ctx.resume()
  const now = ctx.currentTime + 0.01
  // The page lifts: a rising swish.
  burst(ctx, buffer, now, 0.42, 700 + Math.random() * 200, 3200 + Math.random() * 600, 0.32)
  // It lands: a short, lower flap.
  burst(ctx, buffer, now + 0.36, 0.16, 1400, 500, 0.22)
}
