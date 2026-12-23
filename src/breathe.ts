import type { BreatheResult } from '../shared/protocol.ts'

/** One breath cycle at 6 breaths a minute: 4 s in, 6 s out. */
export const breathCycleMs = 10_000
export const inhaleMs = 4_000

export function breathCue(elapsedMs: number) {
  return elapsedMs % breathCycleMs < inhaleMs ? 'Breathe in…' : 'Breathe out…'
}

/** Plain-language summary of how the minute went. Never alarming. */
export function breatheMessage(result: BreatheResult) {
  const { before, after } = result
  const lines: string[] = []
  if (before.pulse !== null && after.pulse !== null) {
    const drop = Math.round(before.pulse - after.pulse)
    if (drop >= 2) lines.push(`Your pulse slowed by ${drop} beats a minute.`)
    else if (drop <= -2) lines.push('Your pulse rose a little, and that is okay. Bodies wake up sometimes.')
    else lines.push('Your pulse stayed nice and steady.')
  }
  if (before.breathing !== null && after.breathing !== null && after.breathing < before.breathing - 1) {
    lines.push('Your breathing slowed down too, just like the turtle’s.')
  }
  if (lines.length === 0) lines.push('The camera could not get a clear reading this time. Try again in good light.')
  return lines
}
