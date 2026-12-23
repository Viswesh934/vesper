import { useMemo } from 'react'
import type { BreatheResult } from '../shared/protocol.ts'
import { breatheMessage } from './breathe'
import { spiritPortrait } from './illustrations/scene'

type Props = { result: BreatheResult; onAgain: () => void; onDone: () => void }

export function BreatheCard({ result, onAgain, onDone }: Props) {
  const portrait = useMemo(() => spiritPortrait('turtle'), [])
  const row = (label: string, from: number | null, to: number | null, unit: string) => (
    <div className="breathe-row">
      <dt>{label}</dt>
      <dd>
        {from === null ? '—' : Math.round(from * 10) / 10}
        <span className="breathe-arrow" aria-label="to">→</span>
        {to === null ? '—' : Math.round(to * 10) / 10}
        <small> {unit}</small>
      </dd>
    </div>
  )
  return (
    <section className="breathe-card" aria-label="Breathing result">
      {/* Safe: the portrait is built only from fixed drawing parts. */}
      <figure className="breathe-portrait" dangerouslySetInnerHTML={{ __html: portrait }} />
      <h1>You breathed with the turtle</h1>
      <dl className="breathe-rows">
        {row('Pulse', result.before.pulse, result.after.pulse, 'bpm')}
        {row('Breathing', result.before.breathing, result.after.breathing, 'per min')}
      </dl>
      {breatheMessage(result).map((line) => (
        <p key={line} className="breathe-line">{line}</p>
      ))}
      <p className="breathe-note">First 20 seconds compared with the last 20. Wellness estimates only.</p>
      <div className="start-buttons">
        <button className="primary-button" type="button" onClick={onAgain}>
          Breathe again
        </button>
        <button className="quiet-button" type="button" onClick={onDone}>
          Done
        </button>
      </div>
    </section>
  )
}
