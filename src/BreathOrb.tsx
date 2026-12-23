import { useEffect, useRef, useState, type PointerEvent } from 'react'
import './BreathOrb.css'

/** Taps within this window count toward a panic. */
const tapWindowMs = 1_200
const tapsToPanic = 5
const panicMs = 1_700

/**
 * The breathing orb. It slowly breathes on its own; drag to spin it (with a
 * little momentum), and tap it quickly several times to make it panic and
 * bounce. Spin is written straight to the DOM so dragging never re-renders.
 */
export function BreathOrb() {
  const spinRef = useRef<HTMLDivElement>(null)
  const angle = useRef(0)
  const velocity = useRef(0)
  const drag = useRef<{ x: number; last: number; moved: number; time: number } | null>(null)
  const frame = useRef(0)
  const taps = useRef<number[]>([])
  const panicTimer = useRef<number | undefined>(undefined)
  const [panicking, setPanicking] = useState(false)
  const [poked, setPoked] = useState(0)

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      window.clearTimeout(panicTimer.current)
    },
    [],
  )

  const apply = () => {
    if (spinRef.current) spinRef.current.style.transform = `rotate(${angle.current}deg)`
  }

  // Momentum after letting go, slowing with friction.
  const coast = () => {
    cancelAnimationFrame(frame.current)
    const step = () => {
      velocity.current *= 0.95
      angle.current += velocity.current
      apply()
      if (Math.abs(velocity.current) > 0.05) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    cancelAnimationFrame(frame.current)
    drag.current = { x: event.clientX, last: event.clientX, moved: 0, time: performance.now() }
    velocity.current = 0
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state) return
    const dx = event.clientX - state.last
    const now = performance.now()
    angle.current += dx * 0.9
    velocity.current = (dx * 0.9 * 16) / Math.max(now - state.time, 1)
    state.last = event.clientX
    state.time = now
    state.moved += Math.abs(dx)
    apply()
  }

  const onPointerUp = () => {
    const state = drag.current
    drag.current = null
    if (!state) return
    if (state.moved > 6) {
      coast()
      return
    }
    // A tap: squish, and count toward a panic.
    const now = performance.now()
    taps.current = [...taps.current.filter((t) => now - t < tapWindowMs), now]
    setPoked((n) => n + 1)
    if (taps.current.length >= tapsToPanic && !panicking) {
      taps.current = []
      setPanicking(true)
      velocity.current = 28
      coast()
      window.clearTimeout(panicTimer.current)
      panicTimer.current = window.setTimeout(() => setPanicking(false), panicMs)
    }
  }

  return (
    <div className={`orb-bounce${panicking ? ' is-panicking' : ''}`}>
      <div
        className="orb-hit"
        role="img"
        aria-label="A breathing orb. Drag to spin it."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        {/* Re-keyed on each tap so the squish animation replays. */}
        <div key={poked} className={`orb-squish${poked ? ' is-poked' : ''}`}>
          <div className="orb-breathe">
            <div ref={spinRef} className="orb-body">
              <svg className="orb-face" viewBox="0 0 100 100" aria-hidden="true">
                {panicking ? (
                  <>
                    <circle cx="36" cy="44" r="7" fill="#fff" stroke="#33413a" strokeWidth="2.5" />
                    <circle cx="64" cy="44" r="7" fill="#fff" stroke="#33413a" strokeWidth="2.5" />
                    <circle cx="36" cy="44" r="2.5" fill="#33413a" />
                    <circle cx="64" cy="44" r="2.5" fill="#33413a" />
                    <ellipse cx="50" cy="66" rx="6" ry="8" fill="#33413a" />
                    <path d="M78 26 q5 9 0 13 q-5 -4 0 -13 Z" fill="#9fc4e0" />
                  </>
                ) : (
                  <>
                    <path d="M30 46 q6 -6 12 0 M58 46 q6 -6 12 0" fill="none" stroke="#33413a" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M42 60 q8 7 16 0" fill="none" stroke="#33413a" strokeWidth="2.5" strokeLinecap="round" />
                    <circle cx="28" cy="58" r="5" fill="#e8a293" opacity=".45" />
                    <circle cx="72" cy="58" r="5" fill="#e8a293" opacity=".45" />
                  </>
                )}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
