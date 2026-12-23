import assert from 'node:assert/strict'
import test from 'node:test'
import {
  encodeFramePacket,
  frameProtocol,
  parseClientCommand,
  parseFramePacket,
  parseServerMessage,
} from '../shared/protocol.ts'

test('frame packet round-trips its dimensions and JPEG bytes', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
  const packet = encodeFramePacket(640, 480, jpeg)
  const parsed = parseFramePacket(packet)

  assert.equal(parsed?.width, 640)
  assert.equal(parsed?.height, 480)
  assert.deepEqual(parsed?.jpeg, jpeg)
})

test('frame packet rejects invalid headers, dimensions, and payload lengths', () => {
  const jpeg = new Uint8Array([1])
  const packet = encodeFramePacket(640, 480, jpeg)
  const invalidMagic = packet.slice()
  new DataView(invalidMagic.buffer).setUint32(0, 0)

  assert.equal(parseFramePacket(invalidMagic), null)
  assert.equal(parseFramePacket(encodeFramePacket(800, 480, jpeg)), null)
  assert.equal(parseFramePacket(new Uint8Array(frameProtocol.headerBytes)), null)
})

test('start commands need explicit sharing consent and ignore extra fields', () => {
  assert.deepEqual(
    parseClientCommand({ type: 'start', shareVitals: false, atmosphere: 'reverie' }),
    { type: 'start', mode: 'book', shareVitals: false, seen: [] },
  )
  assert.deepEqual(
    parseClientCommand({ type: 'start', shareVitals: true, seen: ['b-1a2b', 'BAD!', 'b-1a2b', 7] }),
    { type: 'start', mode: 'book', shareVitals: true, seen: ['b-1a2b'] },
  )
  assert.equal(parseClientCommand({ type: 'start', shareVitals: true, seen: 'b-1' }), null)
  assert.equal(parseClientCommand({ type: 'start', mode: 'breathe', shareVitals: true }).mode, 'breathe')
  assert.equal(parseClientCommand({ type: 'start', mode: 'dance', shareVitals: true }), null)
  assert.equal(parseClientCommand({ type: 'start' }), null)
  assert.equal(parseClientCommand({ type: 'start', shareVitals: 'yes' }), null)
})

test('server messages reject malformed vitals', () => {
  assert.equal(
    parseServerMessage({ type: 'metrics', vitals: { pulseBpm: Number.NaN } }),
    null,
  )
  assert.deepEqual(
    parseServerMessage({
      type: 'metrics',
      vitals: { pulseBpm: 72, breathingRatePerMin: 14 },
    }),
    {
      type: 'metrics',
      vitals: { pulseBpm: 72, breathingRatePerMin: 14 },
    },
  )
})
