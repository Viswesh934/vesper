import { useState, type CSSProperties } from 'react'
import './Flutter.css'

/*
 * The finale when the book is finished, staged like a film moment:
 *  1. a golden glow blooms out of the open pages,
 *  2. a vortex of butterflies spirals up out of the book, widening as it rises,
 *  3. a second wave of butterflies and birds bursts out across the screen,
 *  4. sparkles twinkle around the book.
 * Paths come from a seeded generator at module load, so renders are pure;
 * the CSS does all the motion. Phones get a smaller swarm to stay smooth.
 */

const colours = ['#e2574c', '#f2a541', '#f6d55c', '#9b6fc0', '#5aa9d6', '#e78fb3', '#8cc47a', '#f2c9a5', '#2a9d8f']

function seeded(seed: number) {
  let t = seed
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), t | 1)
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

const rand = seeded(20261224)
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!

/** Spiralling up out of the book, each on its own orbit of the column. */
const vortex = Array.from({ length: 110 }, (_, i) => ({
  colour: pick(colours),
  startAngle: rand() * 360,
  turns: (1.1 + rand() * 1.3) * 360 * (i % 2 === 0 ? 1 : -1),
  radius: 6 + rand() * 22,
  rise: 70 + rand() * 40,
  drift: (rand() - 0.5) * 24,
  delay: 0.25 + (i / 110) * 1.6 + rand() * 0.3,
  duration: 3.6 + rand() * 1.6,
  scale: 0.45 + rand() * 0.6,
  flap: 0.14 + rand() * 0.12,
}))

/** The second wave: fanning out across the whole screen. */
const burst = Array.from({ length: 52 }, (_, i) => {
  const angle = Math.PI * (1.02 + rand() * 0.96) + (rand() < 0.18 ? Math.PI * 0.4 : 0)
  const reach = 70 + rand() * 50
  return {
    kind: i % 3 === 2 ? ('bird' as const) : ('butterfly' as const),
    colour: pick(colours),
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.9,
    mx: Math.cos(angle) * reach * 0.35 + (rand() - 0.5) * 30,
    my: Math.sin(angle) * reach * 0.3 - 8,
    delay: 0.9 + rand() * 1.4,
    duration: 3 + rand() * 1.8,
    scale: 0.45 + rand() * 0.75,
    flap: 0.16 + rand() * 0.14,
  }
})

const sparkles = Array.from({ length: 44 }, () => ({
  x: (rand() - 0.5) * 70,
  y: (rand() - 0.6) * 70,
  size: 6 + rand() * 12,
  delay: 0.2 + rand() * 2.6,
}))

function Butterfly({ colour }: { colour: string }) {
  return (
    <svg viewBox="0 0 40 32">
      <g className="wing wing-left">
        <ellipse cx="12" cy="11" rx="10" ry="8" fill={colour} stroke="#3a2815" strokeWidth="1.4" />
        <ellipse cx="13" cy="23" rx="7" ry="6" fill={colour} stroke="#3a2815" strokeWidth="1.4" />
        <circle cx="11" cy="11" r="2.6" fill="#fff6dc" opacity=".8" />
      </g>
      <g className="wing wing-right">
        <ellipse cx="28" cy="11" rx="10" ry="8" fill={colour} stroke="#3a2815" strokeWidth="1.4" />
        <ellipse cx="27" cy="23" rx="7" ry="6" fill={colour} stroke="#3a2815" strokeWidth="1.4" />
        <circle cx="29" cy="11" r="2.6" fill="#fff6dc" opacity=".8" />
      </g>
      <path d="M20 6 V28 M20 6 l-4 -5 M20 6 l4 -5" fill="none" stroke="#3a2815" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function Bird() {
  return (
    <svg viewBox="0 0 40 20">
      <path className="wing-beat" d="M2 12 Q11 2 20 12 Q29 2 38 12" fill="none" stroke="#f3e6c4" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

const vars = (values: Record<string, string | number>) => values as CSSProperties

export function Flutter() {
  // Phones get roughly half the swarm.
  const [small] = useState(() => window.matchMedia('(max-width: 700px)').matches)
  const spiralCount = small ? 56 : vortex.length
  const burstCount = small ? 26 : burst.length

  return (
    <div className="flutter" aria-hidden="true">
      <span className="flutter-glow" />

      {vortex.slice(0, spiralCount).map((flyer, i) => (
        <span
          key={`v${i}`}
          className="flyer is-spiral"
          style={vars({
            '--a0': `${flyer.startAngle.toFixed(0)}deg`,
            '--turns': `${flyer.turns.toFixed(0)}deg`,
            '--r': `${flyer.radius.toFixed(1)}vw`,
            '--rise': `${flyer.rise.toFixed(1)}vh`,
            '--drift': `${flyer.drift.toFixed(1)}vw`,
            '--delay': `${flyer.delay.toFixed(2)}s`,
            '--dur': `${flyer.duration.toFixed(2)}s`,
            '--scale': flyer.scale.toFixed(2),
            '--flap': `${flyer.flap.toFixed(2)}s`,
          })}
        >
          <Butterfly colour={flyer.colour} />
        </span>
      ))}

      {burst.slice(0, burstCount).map((flyer, i) => (
        <span
          key={`b${i}`}
          className={`flyer is-burst is-${flyer.kind}`}
          style={vars({
            '--x': `${flyer.x.toFixed(1)}vw`,
            '--y': `${flyer.y.toFixed(1)}vh`,
            '--mx': `${flyer.mx.toFixed(1)}vw`,
            '--my': `${flyer.my.toFixed(1)}vh`,
            '--delay': `${flyer.delay.toFixed(2)}s`,
            '--dur': `${flyer.duration.toFixed(2)}s`,
            '--scale': flyer.scale.toFixed(2),
            '--flap': `${flyer.flap.toFixed(2)}s`,
          })}
        >
          {flyer.kind === 'butterfly' ? <Butterfly colour={flyer.colour} /> : <Bird />}
        </span>
      ))}

      {sparkles.map((sparkle, i) => (
        <span
          key={`s${i}`}
          className="sparkle"
          style={vars({
            '--sx': `${sparkle.x.toFixed(1)}vw`,
            '--sy': `${sparkle.y.toFixed(1)}vh`,
            '--size': `${sparkle.size.toFixed(0)}px`,
            '--delay': `${sparkle.delay.toFixed(2)}s`,
          })}
        />
      ))}
    </div>
  )
}
