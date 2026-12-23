import { useEffect, useRef, useState } from 'react'
import {
  bookLimits,
  isRecord,
  type Book,
  type ServerMessage,
  type Vitals,
} from '../shared/protocol.ts'
import { BookViewer } from './BookViewer'
import { getBackendHttpUrl, StorySessionClient } from './session-client'
import './App.css'

type Phase = 'setup' | 'starting' | 'listening' | 'writing' | 'reading'

function App() {
  const [cameraConsent, setCameraConsent] = useState(false)
  const [shareVitals, setShareVitals] = useState(true)
  const [presageReady, setPresageReady] = useState<boolean | null>(null)
  const [healthError, setHealthError] = useState('')
  const [phase, setPhase] = useState<Phase>('setup')
  const [vitals, setVitals] = useState<Vitals | null>(null)
  const [validationHint, setValidationHint] = useState('')
  const [listenEndsAt, setListenEndsAt] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [book, setBook] = useState<Book | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const phaseRef = useRef<Phase>('setup')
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

  useEffect(() => {
    if (phase !== 'listening') return
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((listenEndsAt - Date.now()) / 1000)))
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
        setVitals(message.vitals)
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
        setBook(message.book)
        changePhase('reading')
        break
      case 'session.stopped':
        void client.stop()
        if (phaseRef.current !== 'reading') changePhase('setup')
        break
      case 'error':
        if (phaseRef.current === 'reading') return
        setErrorMessage(message.message)
        if (message.code === 'connection_closed' || message.code === 'book_failed') {
          void client.stop()
          changePhase('setup')
        }
        break
    }
  }

  async function begin() {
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
      await client.start(videoRef.current, { shareVitals }, handleServerMessage)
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
    changePhase('setup')
  }

  const listening = phase === 'listening'
  const cameraOn = listening || phase === 'starting'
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
          <span className="topbar-status">
            <span className="status-dot" />
            Listening
          </span>
        )}
      </header>

      {phase === 'setup' && (
        <div className="welcome">
          <div className="breath-orb" aria-hidden="true" />
          <h1>A story, just for you</h1>
          <p>Sit back, breathe slowly, and we’ll write and draw a little book for you.</p>
        </div>
      )}

      {cameraOn && (
        <div className="pose-guide" aria-hidden="true">
          <svg viewBox="0 0 200 230" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="6 6">
            <ellipse cx="100" cy="62" rx="38" ry="48" />
            <path d="M20 228 C20 168 52 134 100 134 C148 134 180 168 180 228" />
          </svg>
        </div>
      )}

      {listening && (
        <aside className="vitals-hud" aria-live="polite">
          <span>
            Pulse <strong>{vitals?.pulseBpm ?? '—'}</strong>
          </span>
          <span>
            Breath <strong>{vitals?.breathingRatePerMin ?? '—'}</strong>
          </span>
        </aside>
      )}

      {validationHint && listening && (
        <p className="validation-hint" role="status">{validationHint}</p>
      )}

      {phase === 'writing' && (
        <div className="welcome">
          <div className="breath-orb" aria-hidden="true" />
          <h1>Writing your book…</h1>
          <p>Just a moment while the pages come together.</p>
        </div>
      )}

      {phase === 'reading' && book && <BookViewer book={book} onClose={closeBook} />}

      {phase !== 'reading' && phase !== 'writing' && (
        <section className="control-dock" aria-label="Start">
          {cameraOn ? (
            <div className="listen-panel">
              <div className="listen-heading">
                <strong>{phase === 'starting' ? 'Getting ready…' : 'Breathe easy, stay still'}</strong>
                {listening && <span>{secondsLeft}s</span>}
              </div>
              <div className="listen-bar" aria-hidden="true">
                <span style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="listen-tip">Keep your face and chest inside the outline.</p>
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

          {cameraOn ? (
            <button className="quiet-button" type="button" onClick={() => void cancel()}>
              Cancel
            </button>
          ) : (
            <button className="primary-button" type="button" onClick={() => void begin()}>
              Begin
            </button>
          )}
        </section>
      )}
    </main>
  )
}

export default App
