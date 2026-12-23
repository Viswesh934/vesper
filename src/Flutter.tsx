import type { CSSProperties } from 'react'
import './Flutter.css'

/*
 * A small surprise for the empty last pages: butterflies and birds rise out
 * of the book and drift off the screen. Flight paths are fixed per index so
 * the render stays pure; the CSS does all the motion.
 */

type Flyer = { kind: 'butterfly' | 'bird'; colour: string; x: number; y: number; mx: number; my: number; delay: number; scale: number }

const colours = ['#e2574c', '#f2a541', '#f6d55c', '#9b6fc0', '#5aa9d6', '#e78fb3', '#8cc47a']

const flyers: Flyer[] = Array.from({ length: 12 }, (_, i) => {
  const side = i % 2 === 0 ? -1 : 1
  const spread = 0.35 + ((i * 37) % 60) / 100
  return {
    kind: i % 3 === 2 ? 'bird' : 'butterfly',
    colour: colours[i % colours.length]!,
    // End points fan out above and to the sides; mid points add a curve.
    x: side * (180 + spread * 520),
    y: -(260 + ((i * 53) % 280)),
    mx: side * (60 + spread * 160) - side * 40,
    my: -(80 + ((i * 29) % 140)),
    delay: 0.35 + ((i * 17) % 10) / 14,
    scale: 0.75 + ((i * 13) % 6) / 10,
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
              '--x': `${flyer.x}px`,
              '--y': `${flyer.y}px`,
              '--mx': `${flyer.mx}px`,
              '--my': `${flyer.my}px`,
              '--delay': `${flyer.delay}s`,
              '--scale': flyer.scale,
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
