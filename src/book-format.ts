import { moods, type Book } from '../shared/protocol.ts'
import { composeScene } from './illustrations/scene.ts'

export function splitDropCap(text: string) {
  const match = /^(["“'‘]?)(\p{L})/u.exec(text)
  if (!match) return { cap: '', rest: text }
  return { cap: match[1]! + match[2]!, rest: text.slice(match[0].length) }
}

export function subtitle(book: Book) {
  const mood = moods.find((m) => m.id === book.mood)?.name.toLowerCase() ?? ''
  return `A tale for a ${mood} heart`
}

function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** One SVG string per page, deterministic for a given book. */
export function illustrate(book: Book) {
  const base = hash(book.title)
  return book.pages.map((page, index) =>
    composeScene(page.scene, { mood: book.mood, tempo: book.tempo, seed: base + index }),
  )
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** A self-contained HTML book. Opens offline; prints cleanly to PDF. */
export function buildBookHtml(book: Book) {
  const svgs = illustrate(book)
  const pages = book.pages
    .map((page, index) => {
      const { cap, rest } = splitDropCap(page.text)
      return `<section class="sheet"><div class="art">${svgs[index]}</div>` +
        `<div class="words"><p><span class="cap">${escapeHtml(cap)}</span>${escapeHtml(rest)}</p></div></section>`
    })
    .join('')

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(book.title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&family=UnifrakturMaguntia&display=swap">
<style>
@page { size: A4 landscape; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; background: linear-gradient(180deg, #f5f2eb, #e3ece5); color: #3d3226;
  font-family: 'IM Fell English', 'Palatino Linotype', Georgia, serif }
.sheet { display: grid; grid-template-columns: 1.1fr 1fr; gap: 48px; align-items: center;
  width: min(100% - 32px, 1100px); margin: 32px auto; padding: 36px 48px;
  border-radius: 20px; background: #fbf7ee; box-shadow: 0 10px 40px rgb(51 65 58 / 10%) }
.art svg { display: block; width: 100%; height: auto; border-radius: 12px }
.words p { margin: 0; font-size: clamp(21px, 2.4vw, 28px); line-height: 1.65 }
.cap { float: left; margin: 0.06em 0.1em 0 0; color: #a2483a;
  font-family: 'UnifrakturMaguntia', serif; font-size: 2.6em; line-height: 0.9 }
.cover { display: block; padding: 80px 32px; text-align: center }
.cover h1 { margin: 0 0 12px; font-family: 'UnifrakturMaguntia', serif; font-weight: 400;
  font-size: clamp(36px, 6vw, 64px); line-height: 1.15 }
.cover p { margin: 0; color: #7a6a58; font-size: 20px; font-style: italic }
@media (max-width: 700px) { .sheet { grid-template-columns: 1fr; gap: 20px; padding: 18px 20px 28px; margin: 16px auto } }
@media print { body { background: none } .sheet { width: 297mm; height: 210mm; margin: 0; border-radius: 0; box-shadow: none; break-after: page } .cover { display: flex; flex-direction: column; justify-content: center } }
</style></head><body>
<section class="sheet cover"><h1>${escapeHtml(book.title)}</h1><p>${escapeHtml(subtitle(book))}</p></section>
${pages}
<section class="sheet cover"><h1>The End</h1><p>Sweet dreams.</p></section>
</body></html>`
}

/** Uses the phone's share sheet when it can take files, else a plain download. */
export async function downloadBook(book: Book) {
  const slug = book.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vesper-book'
  const file = new File([buildBookHtml(book)], `${slug}.html`, { type: 'text/html' })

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
