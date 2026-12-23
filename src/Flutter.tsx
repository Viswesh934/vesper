import type { CSSProperties } from 'react'
import './Flutter.css'

/*
 * The surprise at the end of the book: a swarm of butterflies and birds
 * bursts out of the empty last pages, fans out in every direction and
 * drifts off the screen. Paths come from a seeded generator at module load,
 * so every render is identical and pure; the CSS does all the motion.
 * Distances use vw/vh so the swarm clears the screen at any size.
 */

const swarmSize = 72

type Flyer = {
  kind: 'butterfly' | 'bird'
  colour: string
  x: number
  y: number
  mx: number
  my: number
  delay: number
  duration: number
  scale: number
  flap: number
}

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

const flyers: Flyer[] = Array.from({ length: swarmSize }, (_, i) => {
  // Mostly upward, but the whole fan from left to right, a few dipping low.
  const angle = Math.PI * (1.05 + rand() * 0.9) + (rand() < 0.15 ? Math.PI * 0.35 : 0)
  const reach = 70 + rand() * 50
  const curve = (rand() - 0.5) * 30
  return {
    kind: i % 4 === 3 ? 'bird' : 'butterfly',
    colour: colours[Math.floor(rand() * colours.length)]!,
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.9,
    mx: Math.cos(angle) * reach * 0.35 + curve,
    my: Math.sin(angle) * reach * 0.3 - 8,
    // A first burst, then stragglers.
    delay: 0.3 + (i < 40 ? rand() * 0.6 : 0.6 + rand() * 1.4),
    duration: 3 + rand() * 1.8,
    scale: 0.45 + rand() * 0.75,
    flap: 0.16 + rand() * 0.14,
  }
})

export function Flutter() {
  return (
    <div className="flutter" aria-hidden="true">
      {flyers.map((flyer, i) => (
        <span
          key={i}
          className={`flyer is-${flyer.kind}`}
          style={
            {
              '--x': `${flyer.x.toFixed(1)}vw`,
              '--y': `${flyer.y.toFixed(1)}vh`,
              '--mx': `${flyer.mx.toFixed(1)}vw`,
              '--my': `${flyer.my.toFixed(1)}vh`,
              '--delay': `${flyer.delay.toFixed(2)}s`,
              '--dur': `${flyer.duration.toFixed(2)}s`,
              '--scale': flyer.scale.toFixed(2),
              '--flap': `${flyer.flap.toFixed(2)}s`,
            } as CSSProperties
          }
        >
          {flyer.kind === 'butterfly' ? (
            <svg viewBox="0 0 40 32">
              <g className="wing wing-left">
                <ellipse cx="12" cy="11" rx="10" ry="8" fill={flyer.colour} stroke="#3a2815" strokeWidth="1.4" />
                <ellipse cx="13" cy="23" rx="7" ry="6" fill={flyer.colour} stroke="#3a2815" strokeWidth="1.4" />
                <circle cx="11" cy="11" r="2.6" fill="#fff6dc" opacity=".8" />
              </g>
              <g className="wing wing-right">
                <ellipse cx="28" cy="11" rx="10" ry="8" fill={flyer.colour} stroke="#3a2815" strokeWidth="1.4" />
                <ellipse cx="27" cy="23" rx="7" ry="6" fill={flyer.colour} stroke="#3a2815" strokeWidth="1.4" />
                <circle cx="29" cy="11" r="2.6" fill="#fff6dc" opacity=".8" />
              </g>
              <path d="M20 6 V28 M20 6 l-4 -5 M20 6 l4 -5" fill="none" stroke="#3a2815" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 40 20">
              <path className="wing-beat" d="M2 12 Q11 2 20 12 Q29 2 38 12" fill="none" stroke="#f3e6c4" strokeWidth="3" strokeLinecap="round" />
            </svg>
          )}
        </span>
      ))}
    </div>
  )
}
