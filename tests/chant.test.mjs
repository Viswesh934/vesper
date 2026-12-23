import assert from 'node:assert/strict'
import test from 'node:test'

/*
 * A strict fake of the Web Audio graph: it throws on the same mistakes real
 * browsers reject (negative times, exponential ramps to zero or below,
 * non-finite values) and records when sources start.
 */
class Param {
  constructor(value = 0) {
    this.value = value
  }
  check(value, time) {
    if (!Number.isFinite(value) || !Number.isFinite(time) || time < 0) {
      throw new RangeError(`bad automation ${value} at ${time}`)
    }
  }
  setValueAtTime(v, t) { this.check(v, t) }
  linearRampToValueAtTime(v, t) { this.check(v, t) }
  exponentialRampToValueAtTime(v, t) {
    this.check(v, t)
    if (v <= 0) throw new RangeError('exponential ramp to a non-positive value')
  }
  setTargetAtTime(v, t, c) { this.check(v, t); if (!(c > 0)) throw new RangeError('bad time constant') }
  cancelScheduledValues(t) { this.check(0, t) }
}

class Node {
  constructor(ctx) {
    this.ctx = ctx
  }
  connect(target) {
    return target
  }
  disconnect() {}
}

class FakeContext {
  constructor() {
    this.currentTime = 12.5
    this.sampleRate = 8000
    this.state = 'running'
    this.destination = new Node(this)
    this.starts = []
  }
  resume() { return Promise.resolve() }
  createGain() { const n = new Node(this); n.gain = new Param(1); return n }
  createBiquadFilter() { const n = new Node(this); n.frequency = new Param(350); n.Q = new Param(1); return n }
  createConvolver() { return new Node(this) }
  createStereoPanner() { const n = new Node(this); n.pan = new Param(0); return n }
  createBufferSource() {
    const n = new Node(this)
    n.playbackRate = new Param(1)
    n.start = (t, offset, duration) => {
      if (!(t >= 0) || !(offset >= 0) || !(duration > 0)) throw new RangeError('bad source start')
      this.starts.push(t)
    }
    return n
  }
  createBuffer(channels, length) {
    return { getChannelData: () => new Float32Array(length), numberOfChannels: channels }
  }
  createOscillator() {
    const n = new Node(this)
    n.frequency = new Param(440)
    n.detune = new Param(0)
    n.start = (t) => {
      if (!(t >= 0)) throw new RangeError('bad start')
      this.starts.push(t)
    }
    n.stop = (t) => {
      if (!(t >= 0)) throw new RangeError('bad stop')
    }
    return n
  }
}

globalThis.window = globalThis
globalThis.AudioContext = FakeContext
const { ChantPlayer, chantKinds, isChantKind } = await import('../src/chant.ts')
const { playFinaleChime, playFlutter, playPageTurn } = await import('../src/page-sound.ts')

test('every chant schedules cleanly from the start and from mid-session', () => {
  for (const { id } of chantKinds) {
    for (const elapsed of [0, 3.2, 27.9, 58]) {
      const player = new ChantPlayer()
      assert.doesNotThrow(() => player.start(id, elapsed, 60), `${id} at ${elapsed}s`)
      assert.doesNotThrow(() => player.stop(0.5))
    }
  }
})

test('chants sound on the out-breath: 4 s after each 10 s cycle begins', () => {
  const player = new ChantPlayer()
  player.start('bowl', 0, 60)
  const ctx = player.unlock()
  const strikes = [...new Set(ctx.starts.map((t) => Number((t - ctx.currentTime).toFixed(3))))]
  assert.deepEqual(strikes, [4, 14, 24, 34, 44, 54])
})

test('chant kinds are validated', () => {
  assert.equal(isChantKind('om'), true)
  assert.equal(isChantKind('loud'), false)
})

test('the page turn schedules three soft layers without invalid automation', () => {
  assert.doesNotThrow(() => playPageTurn())
  assert.doesNotThrow(() => playPageTurn())
  assert.doesNotThrow(() => playFinaleChime())
  assert.doesNotThrow(() => playFlutter())
})