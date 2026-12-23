import assert from 'node:assert/strict'
import test from 'node:test'
import { bookLimits, parseBook, parseServerMessage } from '../shared/protocol.ts'
import { templateBook } from '../backend/book-templates.ts'
import { tempoFromVitals } from '../backend/book.ts'
import { composeScene } from '../src/illustrations/scene.ts'

test('tempo buckets come from median vitals', () => {
  assert.equal(tempoFromVitals([]), 'steady')
  assert.equal(tempoFromVitals([{ pulseBpm: 62, breathingRatePerMin: 11 }]), 'calm')
  assert.equal(
    tempoFromVitals([{ pulseBpm: 70 }, { pulseBpm: 101 }, { pulseBpm: 104 }]),
    'lively',
  )
  assert.equal(tempoFromVitals([{ pulseBpm: 80, breathingRatePerMin: 15 }]), 'steady')
})

test('parseBook drops unknown scene tags and rejects bad books', () => {
  const book = parseBook({
    title: 'A Tale',
    atmosphere: 'wildwood',
    mood: 'curious',
    tempo: 'calm',
    pages: [
      {
        text: 'Once upon a time.',
        scene: { backdrop: 'forest', time: 'day', characters: ['fox', 'robot', 'fox'], props: ['<script>'] },
      },
    ],
  })
  assert.deepEqual(book?.pages[0]?.scene, {
    backdrop: 'forest',
    time: 'day',
    characters: ['fox'],
    props: [],
  })
  assert.equal(parseBook({ title: 'x', atmosphere: 'wildwood', mood: 'curious', tempo: 'calm', pages: [] }), null)
  assert.equal(
    parseServerMessage({ type: 'book.ready', book: { title: 'x', pages: 'nope' } }),
    null,
  )
})

test('every template book is valid and fully drawable', () => {
  for (const atmosphere of ['reverie', 'nocturne', 'wildwood']) {
    for (const tempo of ['calm', 'steady', 'lively']) {
      const story = templateBook(atmosphere, 'sleepy', tempo)
      const book = parseBook({ ...story, atmosphere, mood: 'sleepy', tempo })
      assert.ok(book, `${atmosphere}/${tempo} should parse`)
      assert.equal(book.pages.length, bookLimits.pages)
      book.pages.forEach((page, index) => {
        const svg = composeScene(page.scene, { mood: 'sleepy', tempo, seed: index })
        assert.match(svg, /^<svg [^>]+>.*<\/svg>$/s)
        assert.doesNotMatch(svg, /undefined|NaN/)
      })
    }
  }
})
