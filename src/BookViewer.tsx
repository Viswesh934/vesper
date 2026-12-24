import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type TouchEvent,
} from 'react'
import type { Book, Reading } from '../shared/protocol.ts'
import { downloadBook } from './book-export'
import {
  bookFaces,
  colourIn,
  coverMotifs,
  crayons,
  describeFaces,
  faceForSpreadAt,
  farewellLines,
  farewellQuoteFor,
  illustrate,
  lineArt,
  readingRows,
  sparklineCaption,
  singleLeaves,
  sparklinePoints,
  spiritOf,
  spreadAtForFace,
  spreadLeaves,
  splitDropCap,
  storyPageCount,
  subtitle,
  type Face,
} from './book-layout'
import { Flutter } from './Flutter'
import { playFinaleChime, playFlutter, playPageTurn } from './page-sound'
import './book-pages.css'
import './BookViewer.css'

/** Keep in sync with --turn-ms in BookViewer.css. */
const turnMs = 800

type Props = {
  book: Book
  reading: Reading | null
  onClose: () => void
  initialFace?: number
  closeLabel?: string
}

export function BookViewer({ book, reading, onClose, initialFace = 0, closeLabel = 'New book' }: Props) {
  const wide = useMediaQuery('(min-width: 860px) and (min-height: 520px)')
  const faces = useMemo(() => bookFaces(book), [book])
  const svgs = useMemo(() => illustrate(book), [book])
  // Colouring page: which crayon is in hand, and what each shape is filled with.
  const art = useMemo(() => lineArt(book), [book])
  const [fills, setFills] = useState<Record<number, string>>({})
  const [crayon, setCrayon] = useState<string>(crayons[1].colour)
  const colouring: Colouring = {
    svg: useMemo(() => colourIn(art, fills), [art, fills]),
    crayon,
    pick: setCrayon,
    paint: (index) => setFills((current) => ({ ...current, [index]: crayon })),
    reset: () => setFills({}),
  }

  const [madeOn] = useState(() => formatDate(new Date()))
  const extras = useMemo(
    () => ({
      rows: readingRows(reading),
      spark: sparklinePoints(reading),
      caption: sparklineCaption(reading),
      spirit: spiritOf(book, reading),
      farewell: farewellLines(book, reading),
      quote: farewellQuoteFor(book),
      made: madeOn,
    }),
    [book, reading, madeOn],
  )
  const leaves = useMemo(() => (wide ? spreadLeaves(faces) : singleLeaves(faces)), [wide, faces])
  const lastFace = faces.length - 1
  // Spreads can end on the back cover; single pages stop at The End.
  const maxAt = wide ? leaves.length : leaves.length - 1

  // `at` = how many leaves have been turned to the left.
  const [view, setView] = useState(() => ({
    wide,
    at: wide ? spreadAtForFace(initialFace) : initialFace,
  }))
  if (view.wide !== wide) {
    // Rotating a phone or resizing: stay on the same page.
    const face = view.wide ? faceForSpreadAt(view.at, lastFace) : view.at
    setView({ wide, at: wide ? spreadAtForFace(face) : face })
  }
  const at = Math.min(view.at, maxAt)

  const [turning, setTurning] = useState<number | null>(null)
  // Dev only: &demo-flutter releases the flock on load.
  const [flutters, setFlutters] = useState(() =>
    import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo-flutter') ? 1 : 0,
  )
  const turnTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(turnTimer.current), [])

  const go = useCallback(
    (delta: 1 | -1) => {
      if (turning !== null) return
      const next = at + delta
      if (next < 0 || next > maxAt) return
      setTurning(delta > 0 ? at : at - 1)
      setView({ wide, at: next })
      playPageTurn()
      // The empty last spread (or last page on phones) releases a flock.
      const finale = wide ? leaves.length - 1 : maxAt
      if (delta > 0 && next === finale) {
        setFlutters((n) => n + 1)
        playFinaleChime()
        playFlutter()
      }
      window.clearTimeout(turnTimer.current)
      turnTimer.current = window.setTimeout(() => setTurning(null), turnMs)
    },
    [at, leaves.length, maxAt, turning, wide],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(1)
      else if (event.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  // Swipe to turn; a swipe must not also count as a tap.
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0]
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null
  }
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current
    const touch = event.changedTouches[0]
    touchStart.current = null
    if (!start || !touch) return
    const dx = touch.clientX - start.x
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(touch.clientY - start.y)) {
      swiped.current = true
      go(dx < 0 ? 1 : -1)
    }
  }
  // Tap a page: right side turns forward, left side turns back.
  const onBookClick = (event: MouseEvent<HTMLDivElement>) => {
    if (swiped.current) {
      swiped.current = false
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    go(x < (wide ? 0.5 : 0.3) ? -1 : 1)
  }

  const visible: Face[] = wide
    ? [leaves[at - 1]?.back, leaves[at]?.front].filter((face): face is Face => Boolean(face))
    : [leaves[at]!.front]
  const label = describeFaces(visible, storyPageCount(book))
  // A closed book (front or back cover) is half a spread wide; keep it centred.
  const shift = wide && at === 0 ? '-25%' : wide && at === leaves.length ? '25%' : '0%'

  const prevButton = (
    <button type="button" className="turn-button" onClick={() => go(-1)} disabled={at === 0} aria-label="Previous page">
      <Chevron flip />
    </button>
  )
  const nextButton = (
    <button type="button" className="turn-button" onClick={() => go(1)} disabled={at === maxAt} aria-label="Next page">
      <Chevron />
    </button>
  )

  return (
    <div className="book-stage" role="dialog" aria-label={book.title} data-theme={book.theme}>
      <div className="book-toolbar">
        <button type="button" className="save-button" onClick={() => void downloadBook(book, reading)}>
          Save book
        </button>
        <button type="button" className="again-button" onClick={onClose}>
          {closeLabel}
        </button>
        <FullscreenButton />
      </div>

      <div className="book-area">
        {wide && prevButton}
        <div
          key={wide ? 'spread' : 'single'}
          className={`book ${wide ? 'is-wide' : 'is-single'}`}
          style={{ transform: `translateX(${shift})` }}
          onClick={onBookClick}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {wide && at >= 1 && <div className="board board-left" />}
          {(!wide || at < leaves.length) && <div className="board board-right" />}
          {wide && at > 1 && <div className="edges edges-left" />}
          {at < leaves.length - 1 && <div className="edges edges-right" />}

          {leaves.map((leaf, index) => {
            const flipped = index < at
            const shown = wide ? index === at - 1 || index === at : index === at
            return (
              <div
                key={index}
                className={`leaf${flipped ? ' is-flipped' : ''}${turning === index ? ' is-turning' : ''}${shown ? ' is-shown' : ''}`}
                // Turned leaves stack upward on the left, unturned ones downward on the right.
                style={{ zIndex: flipped ? index + 1 : leaves.length * 2 - index }}
                aria-hidden={!shown}
              >
                <div className="face face-front">
                  <FaceView face={leaf.front} side="is-right" book={book} svgs={svgs} extras={extras} colouring={colouring} />
                </div>
                <div className="face face-back">
                  <FaceView face={leaf.back} side="is-left" book={book} svgs={svgs} extras={extras} colouring={colouring} />
                </div>
              </div>
            )
          })}
        </div>
        {wide && nextButton}
      </div>

      {/* Re-keyed so the flock flies again each time the end is reached. */}
      {flutters > 0 && <Flutter key={flutters} />}

      <footer className={`book-bar ${wide ? 'is-wide' : 'is-single'}`}>
        {!wide && prevButton}
        <span className="page-count" aria-live="polite">{label}</span>
        {!wide && nextButton}
      </footer>
    </div>
  )
}

type Extras = {
  rows: ReturnType<typeof readingRows>
  caption: string
  spark: string | null
  spirit: ReturnType<typeof spiritOf>
  farewell: string[]
  quote: ReturnType<typeof farewellQuoteFor>
  made: string
}

type Colouring = {
  svg: string
  crayon: string
  pick: (colour: string) => void
  paint: (index: number) => void
  reset: () => void
}

type FaceProps = {
  face: Face
  side: 'is-left' | 'is-right'
  book: Book
  svgs: string[]
  extras: Extras
  colouring: Colouring
}

/** Mirrors faceHtml in book-export.ts. */
function FaceView({ face, side, book, svgs, extras, colouring }: FaceProps) {
  switch (face.kind) {
    case 'cover':
      return (
        <div className={`page cover ${side}`}>
          <div className="cover-label">
            {/* Safe: built only from fixed drawing parts. */}
            <figure className="cover-vignette" dangerouslySetInnerHTML={{ __html: svgs[0] ?? '' }} />
            <span className="cover-title">{book.title}</span>
            <span className="cover-rule" />
            <span className="cover-sub">{subtitle(book)}</span>
          </div>
          <span className="cover-mark">
            <span className="cover-motif">{coverMotifs[book.theme]}</span>
            Vesper
          </span>
        </div>
      )
    case 'back-cover':
      return (
        <div className={`page back-cover ${side}`}>
          <span className="cover-mark">{coverMotifs[book.theme]}</span>
        </div>
      )
    case 'endpaper':
      return <div className={`page endpaper ${side}`} />
    case 'paper':
      return <div className={`page paper ${side}`} />
    case 'title':
      return (
        <div className={`page paper title-page ${side}`}>
          <span className="ornament">❦</span>
          <h1>{book.title}</h1>
          <span className="title-rule" />
          <p>{subtitle(book)}</p>
        </div>
      )
    case 'stats':
      return (
        <div className={`page paper stats-page ${side}`}>
          <span className="page-kicker">Your reading</span>
          <h2>How you listened</h2>
          <span className="title-rule" />
          <dl className="stat-list">
            {extras.rows.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>
                  {row.value}
                  {row.unit && <small> {row.unit}</small>}
                </dd>
              </div>
            ))}
          </dl>
          {extras.spark && (
            <figure className="sparkline">
              <svg viewBox="0 0 200 48" preserveAspectRatio="none" aria-hidden="true">
                <polyline points={extras.spark} />
              </svg>
              <figcaption>{extras.caption}</figcaption>
            </figure>
          )}
          <p className="stats-note">Wellness estimates from the camera, not medical readings.</p>
        </div>
      )
    case 'spirit':
      return (
        <div className={`page paper spirit-page ${side}`}>
          <span className="page-kicker">Your spirit animal</span>
          {/* Safe: the portrait is built only from fixed drawing parts. */}
          <figure className="spirit-portrait" dangerouslySetInnerHTML={{ __html: extras.spirit.portrait }} />
          <h2>The {extras.spirit.name}</h2>
          <p className="spirit-trait">{extras.spirit.trait}</p>
          <p className="spirit-line">{extras.spirit.line}</p>
        </div>
      )
    case 'farewell': {
      // Lines rise in one by one each time this page comes into view (.leaf.is-shown).
      const [lead, spiritLine, closing] = extras.farewell
      return (
        <div className={`page paper farewell-page ${side}`}>
          <span className="page-kicker farewell-line" style={{ '--i': 0 } as CSSProperties}>The End</span>
          {lead && (
            <p className="farewell-line is-lead" style={{ '--i': 1 } as CSSProperties}>
              {lead}
            </p>
          )}
          {spiritLine && (
            <p className="farewell-line" style={{ '--i': 2 } as CSSProperties}>
              {spiritLine}
            </p>
          )}
          <blockquote className="farewell-line farewell-quote" style={{ '--i': 3 } as CSSProperties}>
            “{extras.quote.text}”
            <cite className="farewell-author">— {extras.quote.author}</cite>
          </blockquote>
          {closing && (
            <p className="farewell-line farewell-closing" style={{ '--i': 4 } as CSSProperties}>
              {closing}
            </p>
          )}
          <span className="farewell-line farewell-sign" style={{ '--i': 5 } as CSSProperties}>
            — Vesper ❦
          </span>
        </div>
      )
    }
    case 'keepsake':
      return (
        <div className={`page paper keepsake-page ${side}`}>
          <div className="bookplate">
            <span className="page-kicker">Ex libris</span>
            <span className="title-rule" />
            <p className="keepsake-title">{book.title}</p>
            <p className="keepsake-made">Made just for you on {extras.made}</p>
          </div>
        </div>
      )
    case 'colour':
      return (
        // Taps here colour the picture; they must not also turn the page.
        <div className={`page paper colour-page ${side}`} onClick={(event) => event.stopPropagation()}>
          <span className="page-kicker">Colour me in</span>
          <figure
            className="colour-plate"
            // Safe: line art built only from fixed drawing parts; fills are validated hex.
            dangerouslySetInnerHTML={{ __html: colouring.svg }}
            onClick={(event) => {
              const shape = (event.target as Element).closest('[data-c]')
              const index = Number(shape?.getAttribute('data-c'))
              if (Number.isInteger(index)) colouring.paint(index)
            }}
          />
          <div className="crayon-row" role="radiogroup" aria-label="Crayons">
            {crayons.map(({ colour, name }) => (
              <button
                key={colour}
                type="button"
                role="radio"
                aria-checked={colouring.crayon === colour}
                aria-label={name}
                title={name}
                className={`crayon${colouring.crayon === colour ? ' is-picked' : ''}`}
                style={{ background: colour }}
                onClick={() => colouring.pick(colour)}
              />
            ))}
          </div>
        </div>
      )
    case 'crayons':
      return (
        <div className={`page paper crayons-page ${side}`}>
          <span className="ornament">✎</span>
          <h2>A page to colour</h2>
          <span className="title-rule" />
          <p>Pick a crayon, then tap any part of the picture to fill it in.</p>
          <p>Tap again with a new crayon to change your mind.</p>
          <button
            type="button"
            className="crayon-reset"
            onClick={(event) => {
              event.stopPropagation()
              colouring.reset()
            }}
          >
            Start over
          </button>
          <p className="crayons-note">Saved books include this page to print and colour by hand.</p>
        </div>
      )
    case 'picture':
      return (
        <div className={`page paper story-page ${side}`}>
          {/* Safe: the SVG is built only from fixed parts selected by enum tags. */}
          <figure className="plate" dangerouslySetInnerHTML={{ __html: svgs[face.art] ?? '' }} />
          <Paragraphs list={face.paragraphs} dropCap={face.first} />
          <span className="folio">{face.folio}</span>
        </div>
      )
    case 'text':
      return (
        <div className={`page paper story-page text-page ${side}`}>
          <Paragraphs list={face.paragraphs} dropCap={false} />
          {face.last && (
            <p className="the-end">
              The End <span className="ornament">❦</span>
            </p>
          )}
          <span className="folio">{face.folio}</span>
        </div>
      )
  }
}

function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
}

function Paragraphs({ list, dropCap }: { list: string[]; dropCap: boolean }) {
  return (
    <div className="story-text">
      {list.map((text, index) => {
        if (index === 0 && dropCap) {
          const { cap, rest } = splitDropCap(text)
          return (
            <p key={index}>
              <span className="drop-cap">{cap}</span>
              {rest}
            </p>
          )
        }
        return <p key={index}>{text}</p>
      })}
    </div>
  )
}

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function FullscreenButton() {
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement))
  useEffect(() => {
    const onChange = () => setActive(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  if (!document.fullscreenEnabled) return null
  const toggle = () => {
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    request.catch(() => undefined)
  }
  return (
    <button type="button" className="fullscreen-button" onClick={toggle} aria-label={active ? 'Exit full screen' : 'Full screen'}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          d={active ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </button>
  )
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = () => setMatches(list.matches)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])
  return matches
}
