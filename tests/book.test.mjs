import assert from 'node:assert/strict'
import test from 'node:test'
import { bookLimits, parseBook, parseReading, parseServerMessage, parseStory } from '../shared/protocol.ts'
import { themeIds, themes } from '../shared/themes.ts'
import { spiritFor, spirits } from '../shared/spirit.ts'
import { templateBook, templateCount } from '../backend/book-templates.ts'
import { breatheResult, chooseStyle, storyKinds, summarizeReading, tempoFromVitals } from '../backend/book.ts'
import {
  bookFaces,
  colourIn,
  describeFaces,
  farewellLines,
  farewellQuoteFor,
  farewellQuotes,
  lineArt,
  faceForSpreadAt,
  readingRows,
  sparklinePoints,
  spreadAtForFace,
  spreadLeaves,
  singleLeaves,
} from '../src/book-layout.ts'
import { composeScene, spiritPortrait } from '../src/illustrations/scene.ts'
import { showcaseBooks } from '../src/showcase-books.ts'

const svgPattern = /^<svg [^>]+>.*<\/svg>$/s

function sampleBook(theme = 'woodland', tempo = 'steady', pick = 0) {
  return parseBook({ ...templateBook(theme, 'curious', tempo, pick), theme, mood: 'curious', tempo })
}

test('tempo buckets come from median vitals', () => {
  assert.equal(tempoFromVitals([]), 'steady')
  assert.equal(tempoFromVitals([{ pulseBpm: 62, breathingRatePerMin: 11 }]), 'calm')
  assert.equal(tempoFromVitals([{ pulseBpm: 70 }, { pulseBpm: 101 }, { pulseBpm: 104 }]), 'lively')
  assert.equal(tempoFromVitals([{ pulseBpm: 80, breathingRatePerMin: 15 }]), 'steady')
})

test('chooseStyle picks a valid theme, mood, plot and hero', () => {
  const seenThemes = new Set()
  for (let i = 0; i < 200; i++) {
    const style = chooseStyle('calm')
    assert.equal(style.mood, 'sleepy')
    assert.ok(themeIds.includes(style.theme))
    assert.ok(style.kind in storyKinds)
    seenThemes.add(style.theme)
  }
  assert.equal(seenThemes.size, themeIds.length, 'every theme should come up')
})

test('scene tags are checked against the book theme', () => {
  const scenes = Array.from({ length: 5 }, () => ({
    paragraphs: ['Once upon a time.', 'The end.'],
    scene: { backdrop: 'reef', time: 'day', characters: ['turtle', 'knight', 'turtle'], props: ['shell', '<x>'] },
  }))
  const story = parseStory({ title: 'A Tale', scenes }, 'sea')
  assert.deepEqual(story?.scenes[0]?.scene, { backdrop: 'reef', time: 'day', characters: ['turtle'], props: ['shell'] })
  // A sea backdrop is not valid in the kingdom.
  assert.equal(parseStory({ title: 'A Tale', scenes }, 'kingdom'), null)
  assert.equal(parseStory({ title: 'Short', scenes: scenes.slice(0, 2) }, 'sea'), null)
  assert.equal(parseServerMessage({ type: 'book.ready', book: { title: 'x', scenes: 'nope' } }), null)
})

test('every template in every theme is valid, 10 pages long and fully drawable', () => {
  for (const theme of themeIds) {
    for (let n = 0; n < templateCount(theme); n++) {
      for (const tempo of ['calm', 'steady', 'lively']) {
        const book = sampleBook(theme, tempo, n / templateCount(theme))
        assert.ok(book, `${theme}#${n}/${tempo} should parse`)
        assert.equal(book.scenes.length, bookLimits.targetScenes)
        book.scenes.forEach((s, index) => {
          assert.deepEqual(parseStory(book, theme)?.scenes[index]?.scene, s.scene, 'no tags dropped')
          for (const time of ['day', 'dusk', 'night']) {
            const svg = composeScene(theme, { ...s.scene, time }, { mood: 'curious', tempo, seed: index })
            assert.match(svg, svgPattern)
            assert.doesNotMatch(svg, /undefined|NaN/)
          }
        })
      }
    }
  }
})

test('every tag in every theme has a drawing', () => {
  for (const theme of themeIds) {
    const vocab = themes[theme]
    for (const backdrop of vocab.backdrops) {
      const svg = composeScene(theme, { backdrop, time: 'night', characters: [...vocab.characters].slice(0, 2), props: [] }, { mood: 'merry', tempo: 'lively', seed: 1 })
      assert.doesNotMatch(svg, /undefined|NaN/, `${theme}/${backdrop}`)
    }
    for (const character of vocab.characters) {
      const svg = composeScene(theme, { backdrop: vocab.backdrops[0], time: 'day', characters: [character], props: [] }, { mood: 'merry', tempo: 'calm', seed: 1 })
      assert.ok(svg.length > 900, `${theme}/${character} should draw something`)
    }
    for (const prop of vocab.props) {
      const svg = composeScene(theme, { backdrop: vocab.backdrops[0], time: 'day', characters: [], props: [prop] }, { mood: 'merry', tempo: 'calm', seed: 1 })
      assert.doesNotMatch(svg, /undefined|NaN/, `${theme}/${prop}`)
    }
  }
})

test('faces bind into spreads: pictures face their text, stats face the spirit animal, farewell faces keepsake', () => {
  const book = sampleBook()
  const faces = bookFaces(book)
  assert.equal(faces.length, 2 + 10 + 2 + 2 + 1)
  assert.equal(faces[11].kind, 'text')
  assert.equal(faces[11].last, true)
  assert.equal(faces.at(-1).kind, 'farewell')

  const leaves = spreadLeaves(faces)
  assert.equal(leaves[1].back.kind, 'picture')
  assert.equal(leaves[2].front.kind, 'text')
  assert.equal(describeFaces([leaves[1].back, leaves[2].front], 10), 'Pages 1–2 of 10')
  const closing = spreadAtForFace(faces.findIndex((f) => f.kind === 'spirit'))
  assert.equal(leaves[closing - 1].back.kind, 'stats')
  assert.equal(leaves[closing].front.kind, 'spirit')
  const colouring = spreadAtForFace(faces.findIndex((f) => f.kind === 'crayons'))
  assert.equal(leaves[colouring - 1].back.kind, 'colour')
  assert.equal(leaves[colouring].front.kind, 'crayons')
  const finale = leaves.length - 1
  assert.equal(leaves[finale - 1].back.kind, 'farewell')
  assert.equal(leaves[finale].front.kind, 'keepsake')
  assert.equal(describeFaces([leaves[finale - 1].back, leaves[finale].front], 10), 'The end')
  assert.equal(leaves.at(-1).back.kind, 'back-cover')
  assert.equal(singleLeaves(faces).length, faces.length)
  assert.equal(singleLeaves(faces).at(-1).front.kind, 'farewell')

  const lines = farewellLines(book, null)
  assert.ok(lines.length >= 3)
  for (const theme of themeIds) {
    assert.ok(farewellQuotes[theme].length >= 2)
    for (const q of farewellQuotes[theme]) {
      assert.ok(q.text.length > 0 && q.author.length > 0)
    }
  }
  const quote = farewellQuoteFor(book)
  assert.ok(quote.text.length > 0 && quote.author.length > 0)

  for (let face = 0; face < faces.length; face++) {
    const at = spreadAtForFace(face)
    assert.ok(leaves[at - 1]?.back === faces[face] || leaves[at]?.front === faces[face] || face === 0, `face ${face}`)
    assert.ok(Math.abs(faceForSpreadAt(at, faces.length - 1) - face) <= 1)
  }
})

test('readings summarise, validate and pick a spirit animal', () => {
  const samples = Array.from({ length: 90 }, (_, i) => ({ pulseBpm: 60 + (i % 6), breathingRatePerMin: 10.5 }))
  const reading = summarizeReading(samples, 60, { hrv: [40, 50, 60], blinks: 12, look: 'smiling' })
  assert.equal(reading.hrv.avg, 50)
  assert.equal(reading.look, 'smiling')
  assert.equal(reading.tempo, 'calm')
  assert.equal(reading.pulse.min, 60)
  assert.equal(reading.pulse.max, 65)
  assert.equal(reading.pulseTrace.length, bookLimits.maxTrace)
  assert.deepEqual(parseReading(JSON.parse(JSON.stringify(reading))), reading)
  assert.equal(parseReading({ ...reading, seconds: -1 }), null)

  assert.equal(spiritFor(reading, 'brave'), 'turtle')
  assert.equal(spiritFor(null, 'brave'), 'dragon')
  assert.equal(spiritFor({ ...reading, tempo: 'steady', hrv: null, look: 'smiling' }, 'merry'), 'penguin')
  assert.equal(spiritFor({ ...reading, tempo: 'lively', look: null, pulse: { avg: 104, min: 98, max: 110 } }, 'merry'), 'dragon')
  assert.equal(Object.keys(spirits).length, 12)
  for (const id of Object.keys(spirits)) {
    assert.match(spiritPortrait(id), svgPattern)
    assert.doesNotMatch(spiritPortrait(id), /undefined|NaN/)
  }

  assert.equal(readingRows(reading)[0].value, '63')
  assert.equal(readingRows(null)[0].value, '—')
  assert.ok(sparklinePoints(reading))
  assert.equal(sparklinePoints(null), null)
})

test('breathing minutes compare the first and last 20 seconds', () => {
  const samples = Array.from({ length: 60 }, (_, i) => ({ at: i * 1000, pulseBpm: 80 - i / 4, breathingRatePerMin: 16 - i / 8 }))
  const result = breatheResult(samples, 60)
  assert.ok(result.before.pulse > result.after.pulse)
  assert.ok(result.before.breathing > result.after.breathing)
  assert.deepEqual(breatheResult([], 60).before, { pulse: null, breathing: null })
})

test('colouring pages number every filled shape and only accept hex colours', () => {
  const book = sampleBook('sea')
  const blank = colourIn(lineArt(book), {})
  assert.match(blank, /data-c="0" fill="#ffffff"/)
  assert.doesNotMatch(blank, /fill="#(?!ffffff)[0-9a-f]{6}"/i)
  const painted = colourIn(lineArt(book), { 0: '#e2574c', 1: 'red;stroke:url(x)' })
  assert.match(painted, /data-c="0" fill="#e2574c"/)
  assert.match(painted, /data-c="1" fill="#ffffff"/)
})

test('every showcase book is valid, covers all five worlds, and has distinct spirit animals', () => {
  assert.equal(showcaseBooks.length, themeIds.length)
  assert.deepEqual(new Set(showcaseBooks.map((e) => e.book.theme)), new Set(themeIds))
  assert.equal(new Set(showcaseBooks.map((e) => e.spiritName)).size, showcaseBooks.length)
  for (const entry of showcaseBooks) {
    assert.ok(parseBook(entry.book), `${entry.book.id} should parse`)
    assert.ok(parseReading(entry.reading), `${entry.book.id} reading should parse`)
    assert.ok(entry.book.scenes.length === bookLimits.targetScenes)
  }
})