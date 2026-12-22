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

test('client commands only accept known atmospheres and explicit sharing consent', () => {
  assert.deepEqual(
    parseClientCommand({
      type: 'start',
      atmosphere: 'reverie',
      shareVitals: false,
    }),
    {
      type: 'start',
      atmosphere: 'reverie',
      shareVitals: false,
    },
  )
  assert.equal(
    parseClientCommand({
      type: 'start',
      atmosphere: 'unknown',
      shareVitals: true,
    }),
    null,
  )
  assert.equal(
    parseClientCommand({ type: 'start', atmosphere: 'nocturne' }),
    null,
  )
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
