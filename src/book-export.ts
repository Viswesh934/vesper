import type { Book, Reading } from '../shared/protocol.ts'
import pageCss from './book-pages.css?raw'
import {
  bookFaces,
  colourIn,
  coverMotifs,
  farewellLines,
  farewellQuoteFor,
  illustrate,
  lineArt,
  readingRows,
  sparklineCaption,
  sparklinePoints,
  spiritOf,
  spreadLeaves,
  splitDropCap,
  subtitle,
  type Face,
} from './book-layout'

type Extras = {
  rows: ReturnType<typeof readingRows>
  caption: string
  spark: string | null
  spirit: ReturnType<typeof spiritOf>
  farewell: string[]
  quote: ReturnType<typeof farewellQuoteFor>
  made: string
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function paragraphsHtml(list: string[], dropCap: boolean) {
  return list
    .map((text, index) => {
      if (index === 0 && dropCap) {
        const { cap, rest } = splitDropCap(text)
        return `<p><span class="drop-cap">${escapeHtml(cap)}</span>${escapeHtml(rest)}</p>`
      }
      return `<p>${escapeHtml(text)}</p>`
    })
    .join('')
}

/** Mirrors FaceView in BookViewer.tsx. SVGs come from fixed parts only. */
function faceHtml(face: Face, side: 'is-left' | 'is-right', book: Book, svgs: string[], extras: Extras) {
  const title = escapeHtml(book.title)
  switch (face.kind) {
    case 'cover':
      return `<div class="page cover ${side}"><div class="cover-label"><figure class="cover-vignette">${svgs[0] ?? ''}</figure>` +
        `<span class="cover-title">${title}</span>` +
        `<span class="cover-rule"></span><span class="cover-sub">${escapeHtml(subtitle(book))}</span></div>` +
        `<span class="cover-mark"><span class="cover-motif">${coverMotifs[book.theme]}</span>Vesper</span></div>`
    case 'back-cover':
      return `<div class="page back-cover ${side}"><span class="cover-mark">${coverMotifs[book.theme]}</span></div>`
    case 'endpaper':
      return `<div class="page endpaper ${side}"></div>`
    case 'paper':
      return `<div class="page paper ${side}"></div>`
    case 'title':
      return `<div class="page paper title-page ${side}"><span class="ornament">❦</span><h1>${title}</h1>` +
        `<span class="title-rule"></span><p>${escapeHtml(subtitle(book))}</p></div>`
    case 'stats': {
      const rows = extras.rows
        .map((row) =>
          `<div><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}` +
          `${row.unit ? `<small> ${escapeHtml(row.unit)}</small>` : ''}</dd></div>`,
        )
        .join('')
      const spark = extras.spark
        ? `<figure class="sparkline"><svg viewBox="0 0 200 48" preserveAspectRatio="none"><polyline points="${extras.spark}"/></svg>` +
          `<figcaption>${escapeHtml(extras.caption)}</figcaption></figure>`
        : ''
      return `<div class="page paper stats-page ${side}"><span class="page-kicker">Your reading</span>` +
        `<h2>How you listened</h2><span class="title-rule"></span><dl class="stat-list">${rows}</dl>${spark}` +
        `<p class="stats-note">Wellness estimates from the camera, not medical readings.</p></div>`
    }
    case 'spirit':
      return `<div class="page paper spirit-page ${side}"><span class="page-kicker">Your spirit animal</span>` +
        `<figure class="spirit-portrait">${extras.spirit.portrait}</figure>` +
        `<h2>The ${escapeHtml(extras.spirit.name)}</h2><p class="spirit-trait">${escapeHtml(extras.spirit.trait)}</p>` +
        `<p class="spirit-line">${escapeHtml(extras.spirit.line)}</p></div>`
    case 'farewell': {
      const [lead, spiritLine, closing] = extras.farewell
      return `<div class="page paper farewell-page ${side}"><span class="page-kicker farewell-line">The End</span>` +
        `${lead ? `<p class="farewell-line is-lead">${escapeHtml(lead)}</p>` : ''}` +
        `${spiritLine ? `<p class="farewell-line">${escapeHtml(spiritLine)}</p>` : ''}` +
        `<blockquote class="farewell-line farewell-quote">“${escapeHtml(extras.quote.text)}”` +
        `<cite class="farewell-author">— ${escapeHtml(extras.quote.author)}</cite></blockquote>` +
        `${closing ? `<p class="farewell-line farewell-closing">${escapeHtml(closing)}</p>` : ''}` +
        `<span class="farewell-line farewell-sign">— Vesper ❦</span></div>`
    }
    case 'keepsake':
      return `<div class="page paper keepsake-page ${side}"><div class="bookplate">` +
        `<span class="page-kicker">Ex libris</span>` +
        `<span class="title-rule"></span>` +
        `<p class="keepsake-title">${title}</p>` +
        `<p class="keepsake-made">Made just for you on ${escapeHtml(extras.made)}</p></div></div>`
    case 'colour':
      return `<div class="page paper colour-page ${side}"><span class="page-kicker">Colour me in</span>` +
        `<figure class="colour-plate">${colourIn(lineArt(book), {})}</figure></div>`
    case 'crayons':
      return `<div class="page paper crayons-page ${side}"><span class="ornament">✎</span><h2>A page to colour</h2>` +
        `<span class="title-rule"></span><p>Print this page and colour it in with your own crayons.</p></div>`
    case 'picture':
      return `<div class="page paper story-page ${side}"><figure class="plate">${svgs[face.art] ?? ''}</figure>` +
        `<div class="story-text">${paragraphsHtml(face.paragraphs, face.first)}</div>` +
        `<span class="folio">${face.folio}</span></div>`
    case 'text':
      return `<div class="page paper story-page text-page ${side}"><div class="story-text">` +
        `${paragraphsHtml(face.paragraphs, false)}</div>` +
        `${face.last ? '<p class="the-end">The End <span class="ornament">❦</span></p>' : ''}` +
        `<span class="folio">${face.folio}</span></div>`
  }
}

/** A self-contained HTML book: open spreads on a wooden table. Prints one spread per sheet. */
export function buildBookHtml(book: Book, reading: Reading | null) {
  const svgs = illustrate(book)
  const made = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  const extras: Extras = {
    rows: readingRows(reading),
    spark: sparklinePoints(reading),
    caption: sparklineCaption(reading),
    spirit: spiritOf(book, reading),
    farewell: farewellLines(book, reading),
    quote: farewellQuoteFor(book),
    made,
  }
  const leaves = spreadLeaves(bookFaces(book))
  const spreads: string[] = []
  for (let at = 1; at < leaves.length; at++) {
    const left = leaves[at - 1]!.back
    const right = leaves[at]!.front
    spreads.push(
      `<section class="spread"><div class="half">${faceHtml(left, 'is-left', book, svgs, extras)}</div>` +
        `<div class="half">${faceHtml(right, 'is-right', book, svgs, extras)}</div></section>`,
    )
  }
  const cover = `<section class="cover-sheet"><div class="half">${faceHtml(leaves[0]!.front, 'is-right', book, svgs, extras)}</div></section>`

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(book.title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Crimson+Pro:ital@0;1&family=IM+Fell+English&display=swap">
<style>
* { box-sizing: border-box }
body { margin: 0; padding: 24px 0; background-color: #3a2415;
  background-image: repeating-linear-gradient(90deg, transparent 0 238px, rgb(0 0 0 / 28%) 238px 240px),
    linear-gradient(90deg, #3b2415, #4a2d1a 22%, #3a2314 47%, #472b19 71%, #3a2415) }
.spread, .cover-sheet { display: flex; margin: 28px auto; padding: 10px; border-radius: 6px;
  background: var(--board); box-shadow: 0 18px 40px rgb(0 0 0 / 55%) }
.spread { width: min(100% - 32px, 1100px); aspect-ratio: 1.48 }
.cover-sheet { width: min(100% - 32px, 520px); aspect-ratio: 0.74; padding: 0 }
.half { position: relative; flex: 1; container-type: inline-size }
${pageCss}
@media (max-width: 760px) {
  .spread { flex-direction: column; gap: 10px; width: min(100% - 24px, 480px); aspect-ratio: auto; padding: 0; background: none; box-shadow: none }
  .spread .half { flex: none; aspect-ratio: 0.74 }
  .spread .half:has(.endpaper) { display: none }
}
@media print {
  @page { size: A4 landscape; margin: 0 }
  body { padding: 0; background: none }
  .spread, .cover-sheet { margin: 10mm auto; box-shadow: none; break-after: page }
  .spread { width: 277mm; height: 187mm; aspect-ratio: auto }
  .cover-sheet { width: 138mm; height: 187mm; aspect-ratio: auto }
}
</style></head><body data-theme="${book.theme}">
${cover}
${spreads.join('\n')}
</body></html>`
}

/** Uses the phone's share sheet when it can take files, else a plain download. */
export async function downloadBook(book: Book, reading: Reading | null) {
  const slug = book.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vesper-book'
  const file = new File([buildBookHtml(book, reading)], `${slug}.html`, { type: 'text/html' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: book.title })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      // Fall through to a normal download if sharing fails.
    }
  }

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}
