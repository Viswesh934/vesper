import { useMemo, useState } from 'react'
import { themes } from '../shared/themes.ts'
import { coverMotifs, illustrate, subtitle } from './book-layout'
import { BookViewer } from './BookViewer'
import { showcaseBooks, type ShowcaseEntry } from './showcase-books'
import './book-pages.css'
import './Showcase.css'

export function Showcase() {
  const [selected, setSelected] = useState<ShowcaseEntry | null>(null)
  const covers = useMemo(
    () => showcaseBooks.map((entry) => illustrate(entry.book)[0] ?? ''),
    [],
  )

  if (selected) {
    return (
      <BookViewer
        book={selected.book}
        reading={selected.reading}
        onClose={() => setSelected(null)}
        closeLabel="All books"
      />
    )
  }

  return (
    <main className="showcase">
      <header className="showcase-top">
        <span className="wordmark">Vesper</span>
        <span className="showcase-pill">Sample library</span>
      </header>

      <section className="showcase-hero">
        <h1>Stories shaped by a quiet minute</h1>
        <p>
          Generated storybooks from Vesper — turn the pages, colour the last scene,
          and reach the finale for a surprise. No camera required.
        </p>
      </section>

      <div className="showcase-shelf" role="list">
        {showcaseBooks.map((entry, index) => (
          <button
            key={entry.book.id}
            type="button"
            role="listitem"
            className="shelf-book"
            data-theme={entry.book.theme}
            onClick={() => setSelected(entry)}
          >
            <div className="shelf-cover">
              <div className="shelf-label">
                {/* Safe: SVG is built only from fixed drawing parts. */}
                <figure className="shelf-vignette" dangerouslySetInnerHTML={{ __html: covers[index] ?? '' }} />
                <span className="shelf-title">{entry.book.title}</span>
                <span className="shelf-rule" />
                <span className="shelf-sub">{subtitle(entry.book)}</span>
              </div>
              <span className="shelf-mark">
                <span aria-hidden="true">{coverMotifs[entry.book.theme]}</span> Vesper
              </span>
            </div>
            <div className="shelf-meta">
              <span className="shelf-world">{themes[entry.book.theme].name}</span>
              <span className="shelf-detail">
                {entry.spiritName} · {entry.source === 'generated' ? 'AI generated' : 'Sample tale'}
              </span>
            </div>
          </button>
        ))}
      </div>

      <footer className="showcase-foot">
        <p>
          In the full local app, Vesper listens to 60 seconds of camera-based pulse and breathing estimates via
          Presage SmartSpectra to craft a new book live.
        </p>
      </footer>
    </main>
  )
}
