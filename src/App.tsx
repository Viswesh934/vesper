import { useEffect, useRef, useState } from 'react'
import {
  bookLimits,
  isBookId,
  isRecord,
  parseBook,
  themeIds,
  type Book,
  type BreatheResult,
  type Reading,
  type SessionMode,
  type ServerMessage,
  type Vitals,
} from '../shared/protocol.ts'
import { BookViewer } from './BookViewer'
import { BreatheCard } from './BreatheCard'
import { BreathOrb } from './BreathOrb'
import { breathCue } from './breathe'
import { ChantPlayer, chantKinds, isChantKind, nextChant, type ChantKind } from './chant'
import { getBackendHttpUrl, StorySessionClient } from './session-client'
import { Showcase } from './Showcase'
import './App.css'

type Phase = 'setup' | 'starting' | 'listening' | 'writing' | 'reading' | 'breathed'

// Books this device has read, so the server can serve something new.
const seenKey = 'vesper.seen'

const chantKey = 'vesper.chant'

function readChant(): ChantKind {
  try {
    const saved = localStorage.getItem(chantKey)
    return isChantKind(saved) ? saved : 'om'
  } catch {
    return 'om'
  }
}

// Dev only: /?demo-breathe opens a sample breathing result.
const demoBreathe: BreatheResult | null =
  import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo-breathe')
    ? { seconds: 60, before: { pulse: 74, breathing: 15.2 }, after: { pulse: 66, breathing: 7.8 } }
    : null

function readSeen(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(seenKey) ?? '[]')
    return Array.isArray(value) ? value.filter(isBookId).slice(-bookLimits.maxSeen) : []
  } catch {
    return []
  }
}

function rememberSeen(id: string) {
  try {
    const seen = readSeen().filter((item) => item !== id)
    localStorage.setItem(seenKey, JSON.stringify([...seen, id].slice(-bookLimits.maxSeen)))
  } catch {
    // Private mode or storage full: repeats are possible but harmless.
  }
}

function App() {
  if (import.meta.env.VITE_SHOWCASE === '1') return <Showcase />
  return <LiveApp />
}

function LiveApp() {
  const [cameraConsent, setCameraConsent] = useState(false)
  const [shareVitals, setShareVitals] = useState(true)
  const [presageReady, setPresageReady] = useState<boolean | null>(null)
  const [healthError, setHealthError] = useState('')
  const [phase, setPhase] = useState<Phase>(demoBreathe ? 'breathed' : 'setup')
  const [vitals, setVitals] = useState<Vitals | null>(null)
  const [validationHint, setValidationHint] = useState('')
  const [listenEndsAt, setListenEndsAt] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [book, setBook] = useState<Book | null>(null)
  const [reading, setReading] = useState<Reading | null>(null)
  const [demoFace, setDemoFace] = useState(0)
  const [mode, setMode] = useState<SessionMode>('book')
  const [breathe, setBreathe] = useState<BreatheResult | null>(demoBreathe)
  const [cue, setCue] = useState(() => breathCue(0))
  const [chant] = useState(() => new ChantPlayer())
  const [chantKind, setChantKind] = useState<ChantKind>(readChant)
  const [errorMessage, setErrorMessage] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const phaseRef = useRef<Phase>(demoBreathe ? 'breathed' : 'setup')
  const [client] = useState(() => new StorySessionClient())

  function changePhase(next: Phase) {
    phaseRef.current = next
    setPhase(next)
  }

  useEffect(() => {
    let mounted = true
    fetch(getBackendHttpUrl('/api/health'))
      .then(async (response) => {
        if (!response.ok) throw new Error(`The server is unavailable (${response.status}).`)
        const result: unknown = await response.json()
        if (!isRecord(result) || !isRecord(result.services)) {
          throw new Error('The server sent an unexpected reply.')
        }
        if (mounted) {
          setPresageReady(result.services.presageConfigured === true)
          setHealthError('')
        }
      })
      .catch((error: unknown) => {
        if (mounted) {
          setHealthError(error instanceof Error ? error.message : 'The server is unavailable.')
        }
      })

    return () => {
      mounted = false
      void client.stop()
    }
  }, [client])

  // Dev only: /?demo-book opens a sample book; /?demo-book=4&theme=sea opens
  // the Under the Sea sample at face 4. Uses a made-up reading.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const params = new URLSearchParams(window.location.search)
    if (!params.has('demo-book')) return
    const themeParam = params.get('theme')
    const theme = themeIds.find((id) => id === themeParam) ?? 'woodland'
    void import('../backend/book-templates.ts').then(({ templateBook }) => {
      const sample = parseBook({
        ...templateBook(theme, 'curious', 'calm', 0),
        theme,
        mood: 'curious',
        tempo: 'calm',
      })
      if (!sample) return
      setDemoFace(Number(params.get('demo-book')) || 0)
      setReading({
        seconds: 60,
        pulse: { avg: 66, min: 61, max: 72 },
        breathing: { avg: 11.4, min: 10, max: 13 },
        pulseTrace: [70, 71, 69, 68, 68, 67, 66, 66, 65, 64, 65, 64, 63, 63, 62, 62, 61, 62, 61, 61],
        tempo: 'calm',
        hrv: { avg: 48, min: 36, max: 61 },
        blinks: 14,
        look: 'peaceful',
      })
      setBook(sample)
      changePhase('reading')
    })
  }, [])

  // Chant along with the breathing minute, lined up to the pacer's cycle.
  const breathingNow = phase === 'listening' && mode === 'breathe'
  useEffect(() => {
    if (!breathingNow) return
    const total = bookLimits.listenSeconds
    const elapsed = total - Math.max(0, listenEndsAt - Date.now()) / 1000
    chant.start(chantKind, elapsed, total)
    return () => chant.stop()
  }, [breathingNow, chantKind, listenEndsAt, chant])

  useEffect(() => {
    if (phase !== 'listening') return
    const tick = () => {
      const left = Math.max(0, listenEndsAt - Date.now())
      setSecondsLeft(Math.ceil(left / 1000))
      setCue(breathCue(bookLimits.listenSeconds * 1000 - left))
    }
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [phase, listenEndsAt])

  function handleServerMessage(message: ServerMessage) {
    switch (message.type) {
      case 'session.started':
        setListenEndsAt(Date.now() + message.listenSeconds * 1000)
        setErrorMessage('')
        changePhase('listening')
        break
      case 'metrics':
        // A packet may carry only one of the two; keep the other's last value.
        setVitals((current) => ({ ...current, ...message.vitals }))
        break
      case 'validation':
        setValidationHint(message.hint)
        break
      case 'book.writing':
        client.stopCamera()
        setValidationHint('')
        changePhase('writing')
        break
      case 'book.ready':
        rememberSeen(message.book.id)
        setReading(message.reading)
        setBook(message.book)
        changePhase('reading')
        break
      case 'breathe.result':
        setBreathe(message.result)
        changePhase('breathed')
        break
      case 'session.stopped':
        void client.stop()
        if (phaseRef.current !== 'reading' && phaseRef.current !== 'breathed') changePhase('setup')
        break
      case 'error':
        if (phaseRef.current === 'reading' || phaseRef.current === 'breathed') return
        setErrorMessage(message.message)
        if (message.code === 'connection_closed' || message.code === 'book_failed') {
          void client.stop()
          changePhase('setup')
        }
        break
    }
  }

  async function begin(nextMode: SessionMode) {
    // Browsers only allow sound that starts from a tap, so wake audio now.
    if (nextMode === 'breathe') chant.unlock()
    setMode(nextMode)
    setBreathe(null)
    setErrorMessage('')
    setValidationHint('')
    setVitals(null)
    setBook(null)

    if (!cameraConsent) {
      setErrorMessage('Please allow the camera to begin.')
      return
    }
    if (presageReady === false || healthError) {
      setErrorMessage(healthError || 'The server is not set up yet.')
      return
    }
    if (!videoRef.current) return

    changePhase('starting')
    try {
      await client.start(videoRef.current, { mode: nextMode, shareVitals, seen: readSeen() }, handleServerMessage)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The camera could not start.')
      changePhase('setup')
    }
  }

  async function cancel() {
    await client.stop()
    setValidationHint('')
    changePhase('setup')
  }

  function closeBook() {
    setBook(null)
    setReading(null)
    setDemoFace(0)
    changePhase('setup')
  }

  function pickChant(kind: ChantKind) {
    setChantKind(kind)
    try {
      localStorage.setItem(chantKey, kind)
    } catch {
      // Not saved; it still plays for this session.
    }
  }

  const currentChant = chantKinds.find((kind) => kind.id === chantKind) ?? chantKinds[0]
  const hasVitals = vitals?.pulseBpm != null || vitals?.breathingRatePerMin != null

  function closeBreathe() {
    setBreathe(null)
    changePhase('setup')
  }

  const listening = phase === 'listening'
  const cameraOn = listening || phase === 'starting'
  const breathing = listening && mode === 'breathe'
  const progress = listening ? 1 - secondsLeft / bookLimits.listenSeconds : 0


  return (
    <main className={`app-shell${cameraOn ? ' is-camera' : ''}`}>
      <video
        ref={videoRef}
        className="camera-feed"
        aria-label="Camera preview"
        autoPlay
        muted
        playsInline
      />
      <div className="camera-veil" aria-hidden="true" />

      <header className="topbar">
        <span className="wordmark">Vesper</span>
        {listening && (
          <aside className="vitals-hud" aria-live="polite">
            {hasVitals ? (
              <>
                <span>
                  Pulse <strong>{vitals?.pulseBpm ?? '—'}</strong>
                </span>
                <span>
                  Breath <strong>{vitals?.breathingRatePerMin ?? '—'}</strong>
                </span>
              </>
            ) : (
              <span className="vitals-finding">
                <span className="vitals-dot" aria-hidden="true" />
                Finding your rhythm…
              </span>
            )}
          </aside>
        )}
        {phase === 'setup' && (
          <button
            type="button"
            className="turtle-button"
            onClick={() => void begin('breathe')}
            aria-label="Breathe with the turtle"
            title="Breathe with the turtle"
          >
            {/* A turtle looking straight at you: shell behind, head and flippers in front. */}
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <ellipse cx="20" cy="19" rx="15" ry="12" fill="#8a6a3c" stroke="currentColor" strokeWidth="1.6" />
              <path d="M15 12 l5 -3 l5 3 v5 l-5 3 l-5 -3 Z" fill="#c8a56a" stroke="currentColor" strokeWidth="1" />
              <path d="M8 16 l4 -2 l3 3 M32 16 l-4 -2 l-3 3" fill="none" stroke="#c8a56a" strokeWidth="1.6" strokeLinecap="round" />
              <ellipse cx="7" cy="29" rx="5.5" ry="3.2" transform="rotate(-28 7 29)" fill="#8fb07a" stroke="currentColor" strokeWidth="1.4" />
              <ellipse cx="33" cy="29" rx="5.5" ry="3.2" transform="rotate(28 33 29)" fill="#8fb07a" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="20" cy="27" r="8.5" fill="#8fb07a" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="16.8" cy="25.6" r="1.5" fill="currentColor" />
              <circle cx="23.2" cy="25.6" r="1.5" fill="currentColor" />
              <path d="M17.2 29.6 q2.8 2.4 5.6 0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="14.6" cy="29" r="1.5" fill="#e8a293" opacity=".6" />
              <circle cx="25.4" cy="29" r="1.5" fill="#e8a293" opacity=".6" />
            </svg>
          </button>
        )}
      </header>

      {phase === 'setup' && (
        <div className="welcome">
          <BreathOrb />
          <h1>A story, just for you</h1>
          <p>Sit back, breathe slowly, and we’ll write and draw a little book for you.</p>
        </div>
      )}

      {phase === 'writing' && (
        <div className="welcome">
          <BreathOrb />
          <h1>Writing your book…</h1>
          <p>Just a moment while the pages come together.</p>
        </div>
      )}

      {phase === 'reading' && book && (
        <BookViewer book={book} reading={reading} onClose={closeBook} initialFace={demoFace} />
      )}

      {phase === 'breathed' && breathe && (
        <BreatheCard
          result={breathe}
          onAgain={() => void begin('breathe')}
          onDone={closeBreathe}
        />
      )}

      {phase !== 'reading' && phase !== 'writing' && phase !== 'breathed' && (
        <section className={`control-dock${cameraOn ? ' is-listening' : ''}`} aria-label="Start">
          {cameraOn ? (
            <div className="listen-panel">
              {breathing ? (
                // One compact row: pacer orb, cue and timer, sound pill, and cancel.
                <div className="breathe-bar">
                  {/* 6 breaths a minute: 4 s in, 6 s out, timed from the session start. */}
                  <span className="pacer" aria-hidden="true">
                    <span className="pacer-orb" />
                  </span>
                  <span className="breathe-cue">
                    <strong>{cue}</strong>
                    <span>{secondsLeft}s</span>
                  </span>
                  <button
                    type="button"
                    className={`chant-pill${chantKind === 'silence' ? ' is-silent' : ''}`}
                    onClick={() => pickChant(nextChant(chantKind))}
                    title={`${currentChant.name}: ${currentChant.note} Tap to change.`}
                    aria-label={`Sound: ${currentChant.name}. ${currentChant.note} Tap to change.`}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M6 12.5 V3.5 L13 2 V11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      <circle cx="4.4" cy="12.6" r="2" fill="currentColor" />
                      <circle cx="11.4" cy="11.1" r="2" fill="currentColor" />
                      {chantKind === 'silence' && <path d="M2 2 L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
                    </svg>
                    {currentChant.name}
                  </button>
                  <button className="cancel-pill" type="button" onClick={() => void cancel()}>
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="listen-heading">
                  <strong>{phase === 'starting' ? 'Getting ready…' : 'Breathe easy, stay still'}</strong>
                  <span className="listen-actions">
                    {listening && <span className="listen-time">{secondsLeft}s</span>}
                    <button className="cancel-pill" type="button" onClick={() => void cancel()}>
                      Cancel
                    </button>
                  </span>
                </div>
              )}
              <div className="listen-bar" aria-hidden="true">
                <span style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              {/* SmartSpectra's positioning hint ("Move closer", "Too dark") replaces the tip while active. */}
              <p className={`listen-tip${validationHint && listening ? ' is-hint' : ''}`} role="status">
                {(listening && validationHint) || 'Sit comfortably facing the camera.'}
              </p>
            </div>
          ) : (
            <div className="consent-options">
              <label className="consent-option">
                <input
                  type="checkbox"
                  checked={cameraConsent}
                  onChange={(event) => setCameraConsent(event.target.checked)}
                />
                <span>Use my camera to sense my breathing and pulse</span>
              </label>
              <label className="consent-option">
                <input
                  type="checkbox"
                  checked={shareVitals}
                  onChange={(event) => setShareVitals(event.target.checked)}
                />
                <span>Let them shape the story</span>
              </label>
            </div>
          )}

          {errorMessage && (
            <p className="error-message" role="alert">{errorMessage}</p>
          )}

          {!cameraOn && (
            <button className="primary-button" type="button" onClick={() => void begin('book')}>
              Make my storybook
            </button>
          )}
        </section>
      )}
    </main>
  )
}

export default App
