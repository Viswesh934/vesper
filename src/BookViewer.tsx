import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react'
import type { Book } from '../shared/protocol.ts'
import { downloadBook, illustrate, splitDropCap, subtitle } from './book-format'
import './BookViewer.css'

type Props = { book: Book; onClose: () => void }

export function BookViewer({ book, onClose }: Props) {
  // 0 = title page, 1..n = story pages, n + 1 = closing page.
  const [index, setIndex] = useState(0)
  const svgs = useMemo(() => illustrate(book), [book])
  const pageCount = book.pages.length
  const last = pageCount + 1

  const go = useCallback(
    (delta: number) => setIndex((current) => Math.min(last, Math.max(0, current + delta))),
    [last],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(1)
      else if (event.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const touchStartX = useRef<number | null>(null)
  const onTouchStart = (event: TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null
  }
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStartX.current
    const end = event.changedTouches[0]?.clientX
    touchStartX.current = null
    if (start === null || end === undefined || Math.abs(end - start) < 50) return
    go(end < start ? 1 : -1)
  }

  // Title page shows the first picture, the closing page the last one.
  const artIndex = Math.min(Math.max(index - 1, 0), pageCount - 1)
  const page = index >= 1 && index <= pageCount ? book.pages[index - 1] : null

  return (
    <div className="book-stage" role="dialog" aria-label={book.title}>
      <article className="book" key={index} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {/* Safe: the SVG is built only from fixed parts selected by enum tags. */}
        <div className="book-art" dangerouslySetInnerHTML={{ __html: svgs[artIndex]! }} />

        <div className="book-words">
          {index === 0 && (
            <div className="title-page">
              <h1>{book.title}</h1>
              <p>{subtitle(book)}</p>
            </div>
          )}
          {page && <PageText text={page.text} />}
          {index === last && (
            <div className="title-page">
              <h1>The End</h1>
              <p>Sweet dreams.</p>
            </div>
          )}
        </div>
      </article>

      <nav className="book-nav" aria-label="Pages">
        <button type="button" className="page-button" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous page">
          ‹
        </button>
        <div className="page-dots" aria-hidden="true">
          {Array.from({ length: last + 1 }, (_, dot) => (
            <span key={dot} className={dot === index ? 'is-current' : ''} />
          ))}
        </div>
        <button type="button" className="page-button" onClick={() => go(1)} disabled={index === last} aria-label="Next page">
          ›
        </button>
      </nav>

      <div className="book-actions">
        <button type="button" className="save-button" onClick={() => void downloadBook(book)}>
          Save book
        </button>
        <button type="button" className="again-button" onClick={onClose}>
          New book
        </button>
      </div>
    </div>
  )
}

function PageText({ text }: { text: string }) {
  const { cap, rest } = splitDropCap(text)
  return (
    <p className="story-text">
      {cap && <span className="drop-cap">{cap}</span>}
      {rest}
    </p>
  )
}
