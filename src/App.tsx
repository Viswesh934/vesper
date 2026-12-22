import { useEffect, useRef, useState } from 'react'
import {
  atmospheres,
  isRecord,
  type AtmosphereId,
  type ServerMessage,
  type Vitals,
} from '../shared/protocol.ts'
import { getBackendHttpUrl, StorySessionClient } from './session-client'
import './App.css'

type BackendHealth = {
  services: {
    presageConfigured: boolean
    openAiConfigured: boolean
  }
}

function App() {
  const [selectedAtmosphere, setSelectedAtmosphere] =
    useState<AtmosphereId>('reverie')
  const [cameraConsent, setCameraConsent] = useState(false)
  const [shareVitals, setShareVitals] = useState(false)
  const [health, setHealth] = useState<BackendHealth | null>(null)
  const [healthError, setHealthError] = useState('')
  const [starting, setStarting] = useState(false)
  const [sessionActive, setSessionActive] = useState(false)
  const [vitals, setVitals] = useState<Vitals | null>(null)
  const [validationHint, setValidationHint] = useState('')
  const [storyPassages, setStoryPassages] = useState<string[]>([])
  const [generatingStory, setGeneratingStory] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const [client] = useState(() => new StorySessionClient())

  const atmosphere = atmospheres.find(
    (option) => option.id === selectedAtmosphere,
  )!

  useEffect(() => {
    let mounted = true
    fetch(getBackendHttpUrl('/api/health'))
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Backend health check failed (${response.status}).`)
        }
        const result: unknown = await response.json()
        if (
          !isRecord(result) ||
          !isRecord(result.services) ||
          typeof result.services.presageConfigured !== 'boolean' ||
          typeof result.services.openAiConfigured !== 'boolean'
        ) {
          throw new Error('The backend returned an invalid health response.')
        }
        if (mounted) {
          setHealth({
            services: {
              presageConfigured: result.services.presageConfigured,
              openAiConfigured: result.services.openAiConfigured,
            },
          })
          setHealthError('')
        }
      })
      .catch((error: unknown) => {
        if (mounted) {
          setHealthError(
            error instanceof Error ? error.message : 'Backend is unavailable.',
          )
        }
      })

    return () => {
      mounted = false
      void client.stop()
    }
  }, [client])

  function handleServerMessage(message: ServerMessage) {
    if (message.type === 'session.started') {
      setSessionActive(true)
      setErrorMessage('')
    } else if (message.type === 'session.stopped') {
      setSessionActive(false)
      void client.stop()
    } else if (message.type === 'metrics') {
      setVitals(message.vitals)
    } else if (message.type === 'validation') {
      setValidationHint(message.hint)
    } else if (message.type === 'story.generating') {
      setGeneratingStory(true)
    } else if (message.type === 'story.segment') {
      setGeneratingStory(false)
      setStoryPassages((current) => [...current, message.text].slice(-3))
    } else {
      setGeneratingStory(false)
      setErrorMessage(message.message)
      if (message.code === 'connection_closed') {
        setSessionActive(false)
        void client.stop()
      }
    }
  }

  async function startSession() {
    setErrorMessage('')
    setValidationHint('')
    setStoryPassages([])
    setGeneratingStory(false)
    setVitals(null)

    if (!cameraConsent) {
      setErrorMessage('Agree to send camera frames to your Vesper server first.')
      return
    }
    if (!health?.services.presageConfigured) {
      setErrorMessage(
        healthError || 'Add PRESAGE_API_KEY to the backend .env before starting.',
      )
      return
    }
    if (!videoRef.current) {
      setErrorMessage('The camera preview is not ready.')
      return
    }

    setStarting(true)
    try {
      await client.start(
        videoRef.current,
        selectedAtmosphere,
        shareVitals,
        handleServerMessage,
      )
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not start the camera session.',
      )
      setSessionActive(false)
    } finally {
      setStarting(false)
    }
  }

  async function stopSession() {
    await client.stop()
    setSessionActive(false)
    setValidationHint('')
  }

  function requestStory() {
    setErrorMessage('')
    try {
      client.requestStory()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not request a story passage.',
      )
    }
  }

  const presageStatus = health
    ? health.services.presageConfigured
      ? 'Presage key set'
      : 'Presage key needed'
    : healthError
      ? 'Backend offline'
      : 'Checking backend'

  return (
    <main className="app-shell">
      <video
        ref={videoRef}
        className="camera-feed"
        aria-label="Full-screen camera preview"
        autoPlay
        muted
        playsInline
      />
      <div className="camera-shade" aria-hidden="true" />

      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Vesper home">
          <span className="wordmark-icon" aria-hidden="true">
            <svg viewBox="0 0 28 28" fill="none">
              <path
                d="M19.8 4.8a10.2 10.2 0 1 0 3.4 15.6A10.2 10.2 0 0 1 19.8 4.8Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <circle cx="20.8" cy="7.2" r="1" fill="currentColor" />
            </svg>
          </span>
          <span>vesper</span>
        </a>
        <div className="topbar-status">
          <span className={`status-dot${sessionActive ? ' is-active' : ''}`} />
          <span>{sessionActive ? 'LIVE' : presageStatus}</span>
        </div>
      </header>

      {!sessionActive && (
        <div className="camera-off">
          <span className="camera-off-mark" aria-hidden="true">◌</span>
          <p>{starting ? 'Opening camera…' : 'Camera is off'}</p>
          {!starting && <span>Start a session when you’re ready.</span>}
        </div>
      )}

      {sessionActive && (
        <aside className="vitals-hud" aria-live="polite">
          <div>
            <span>Pulse</span>
            <strong>{vitals?.pulseBpm ?? '—'}</strong>
            <small>bpm</small>
          </div>
          <div>
            <span>Breathing</span>
            <strong>{vitals?.breathingRatePerMin ?? '—'}</strong>
            <small>/ min</small>
          </div>
          <span className="wellness-note">Wellness estimates only</span>
        </aside>
      )}

      {validationHint && sessionActive && (
        <p className="validation-hint" role="status">{validationHint}</p>
      )}

      {storyPassages.length > 0 && sessionActive && (
        <div className="story-overlay" aria-live="polite">
          {storyPassages.slice(-2).map((passage, index) => (
            <p key={`${index}-${passage.slice(0, 24)}`}>{passage}</p>
          ))}
        </div>
      )}

      <section className="control-dock" aria-label="Story session controls">
        <div className="dock-heading">
          <div>
            <span className="dock-label">ATMOSPHERE</span>
            <strong>{atmosphere.name}</strong>
          </div>
          {sessionActive && (
            <span className="sharing-status">
              {shareVitals ? 'VITALS SHARED WITH OPENAI' : 'VITALS STAY ON SERVER'}
            </span>
          )}
        </div>

        <div className="atmosphere-list" role="group" aria-label="Story atmosphere">
          {atmospheres.map((option) => (
            <button
              className={`atmosphere-option${selectedAtmosphere === option.id ? ' is-selected' : ''}`}
              key={option.id}
              type="button"
              aria-pressed={selectedAtmosphere === option.id}
              disabled={sessionActive || starting}
              onClick={() => setSelectedAtmosphere(option.id)}
            >
              <span aria-hidden="true">{option.symbol}</span>
              {option.name}
            </button>
          ))}
        </div>

        {!sessionActive && (
          <div className="consent-options">
            <label className="consent-option">
              <input
                type="checkbox"
                checked={cameraConsent}
                disabled={starting}
                onChange={(event) => setCameraConsent(event.target.checked)}
              />
              <span>
                Send camera frames to the Vesper server for SmartSpectra analysis.
              </span>
            </label>
            <label className="consent-option">
              <input
                type="checkbox"
                checked={shareVitals}
                disabled={starting}
                onChange={(event) => setShareVitals(event.target.checked)}
              />
              <span>
                Share derived pulse and breathing estimates with OpenAI. Frames
                and audio are not sent to OpenAI.
              </span>
            </label>
          </div>
        )}

        {(errorMessage || healthError) && (
          <p className="error-message" role="alert">
            {errorMessage || healthError}
          </p>
        )}

        <div className="action-row">
          {sessionActive ? (
            <>
              <button
                className="primary-button"
                type="button"
                disabled={!health?.services.openAiConfigured || generatingStory}
                onClick={requestStory}
              >
                {generatingStory
                  ? 'Writing…'
                  : health?.services.openAiConfigured
                    ? 'Write next passage'
                    : 'Add OpenAI key'}
              </button>
              <button
                className="stop-button"
                type="button"
                onClick={() => void stopSession()}
              >
                Stop
              </button>
            </>
          ) : (
            <button
              className="primary-button"
              type="button"
              disabled={starting}
              onClick={() => void startSession()}
            >
              {starting
                ? 'Starting…'
                : health?.services.presageConfigured
                  ? 'Start camera session'
                  : 'Configure Presage'}
            </button>
          )}
        </div>
        <p className="privacy-note">
          {sessionActive
            ? 'Camera frames are sent to your server and are not saved.'
            : `${presageStatus} · camera stays off until you start`}
        </p>
      </section>
    </main>
  )
}

export default App
