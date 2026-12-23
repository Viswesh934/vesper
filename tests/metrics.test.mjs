import assert from 'node:assert/strict'
import test from 'node:test'
import { MetricsReader } from '../backend/metrics.ts'

const m = (value, ts, extra = {}) => ({ value, timestamp: ts, stable: true, confidence: 90, ...extra })

test('live vitals skip unstable or low-confidence readings', () => {
  const reader = new MetricsReader()
  const vitals = reader.read({
    cardio: { pulseRate: [m(70, 1), m(140, 2, { stable: false }), m(150, 3, { confidence: 20 })] },
    breathing: { rate: [m(12.34, 1)] },
  })
  assert.deepEqual(vitals, { pulseBpm: 70, breathingRatePerMin: 12.3 })
})

test('repeated history in later packets is not counted twice', () => {
  const reader = new MetricsReader()
  const blink = (detected, ts) => ({ detected, stable: true, timestamp: ts })
  reader.read({ face: { blinking: [blink(false, 1), blink(true, 2), blink(false, 3)] }, cardio: { hrv: [{ rmssd: 40, confidence: 80, timestamp: 1 }] } })
  // Second packet repeats ts 2-3 and adds one new blink.
  reader.read({ face: { blinking: [blink(true, 2), blink(false, 3), blink(true, 4)] }, cardio: { hrv: [{ rmssd: 40, confidence: 80, timestamp: 1 }, { rmssd: 52, confidence: 80, timestamp: 2 }] } })
  assert.equal(reader.blinkCount(), 2)
  assert.deepEqual(reader.hrv, [40, 52])
})

test('expressions map to gentle looks and need enough frames', () => {
  const reader = new MetricsReader()
  assert.equal(reader.look(), null)
  assert.equal(reader.blinkCount(), null)
  const expression = (type, ts) => ({ stable: true, timestamp: ts, scores: [{ type, confidence: 80 }, { type: 6, confidence: 10 }] })
  // 3 happy (5) out of 8 frames; the rest neutral (6) or sad (7, never shown).
  const types = [5, 6, 5, 7, 6, 5, 6, 7]
  reader.read({ face: { expression: types.map((t, i) => expression(t, i + 1)) } })
  assert.equal(reader.look(), 'smiling')
})

test('protobuf Long timestamps are understood', () => {
  const reader = new MetricsReader()
  const long = (n) => ({ toNumber: () => n })
  reader.read({ cardio: { pulseRate: [m(66, long(5))] } })
  assert.deepEqual(reader.read({ cardio: { pulseRate: [m(66, long(5))] } }), {})
})
