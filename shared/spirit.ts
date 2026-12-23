import type { MoodId, Reading } from './protocol.ts'

/*
 * A spirit animal from the session. Pace picks the family (calm, steady,
 * lively); HRV, expression, breathing and blink rate pick the animal within
 * it. Without vitals the mood decides. Playful and non-diagnostic by design.
 */

export const spirits = {
  // Calm
  turtle: {
    name: 'Turtle',
    trait: 'Patient and unhurried',
    line: 'The turtle carries its home wherever it goes and never needs to rush. Tonight you moved with the slow, easy rhythm of the tide.',
  },
  seahorse: {
    name: 'Seahorse',
    trait: 'Gentle and dreamy',
    line: 'The seahorse drifts through the kelp, curling its tail around whatever catches its eye. You were calm, with a little sparkle of wonder.',
  },
  owl: {
    name: 'Owl',
    trait: 'Quiet and watchful',
    line: 'The owl sits still in the moonlight and notices everything. You were settled and focused, just like the owl on its branch.',
  },
  hedgehog: {
    name: 'Hedgehog',
    trait: 'Snug and cosy',
    line: 'The hedgehog curls up warm under the leaves when the evening comes. You were soft and peaceful, ready for a snug night.',
  },
  // Steady
  bear: {
    name: 'Bear',
    trait: 'Strong and steady',
    line: 'The bear is gentle and strong and keeps an even pace through the snow. You stayed steady from the first page to the last.',
  },
  penguin: {
    name: 'Penguin',
    trait: 'Cheerful and loyal',
    line: 'The penguin waddles happily beside its friends, whatever the weather. You brought a steady, cheerful glow.',
  },
  octopus: {
    name: 'Octopus',
    trait: 'Clever and curious',
    line: 'The octopus explores every nook of the reef with eight curious arms. You were steady and full of questions.',
  },
  whale: {
    name: 'Whale',
    trait: 'Deep and gentle',
    line: 'The whale sings long, slow songs that travel across the whole ocean. Your rhythm was even and deep, like the whale’s song.',
  },
  // Lively
  hare: {
    name: 'Hare',
    trait: 'Lively and joyful',
    line: 'The hare leaps across the meadow just for the joy of it. You brought a happy, bouncing energy to the tale.',
  },
  fox: {
    name: 'Fox',
    trait: 'Bright and curious',
    line: 'The fox is quick and clever and always ready for a new path. You came to this story full of spark.',
  },
  dragon: {
    name: 'Dragon',
    trait: 'Bold and big-hearted',
    line: 'The dragon is brave and warm, with a fire that keeps its friends safe. You had a bold, glowing energy tonight.',
  },
  'moon-cat': {
    name: 'Moon Cat',
    trait: 'Playful and starry-eyed',
    line: 'The moon cat chases comets across the sky and naps on the edge of the moon. You were playful and full of light.',
  },
} as const

export type SpiritId = keyof typeof spirits

const byMood: Record<MoodId, SpiritId> = {
  sleepy: 'owl',
  curious: 'fox',
  merry: 'hare',
  brave: 'dragon',
}

export function spiritFor(reading: Reading | null, mood: MoodId): SpiritId {
  if (!reading || (!reading.pulse && !reading.breathing)) return byMood[mood]
  const pulse = reading.pulse?.avg
  const breathing = reading.breathing?.avg
  // Higher HRV (RMSSD) usually goes with a more relaxed, settled body.
  const settled = (reading.hrv?.avg ?? 0) >= 45
  const minutes = Math.max(reading.seconds, 1) / 60
  const blinkRate = reading.blinks == null ? null : reading.blinks / minutes
  const look = reading.look

  switch (reading.tempo) {
    case 'calm':
      if (settled || (breathing !== undefined && breathing < 11)) return 'turtle'
      if (look === 'wondering') return 'seahorse'
      if (blinkRate !== null && blinkRate < 10) return 'owl'
      return 'hedgehog'
    case 'steady':
      if (settled) return 'bear'
      if (look === 'smiling') return 'penguin'
      if (look === 'wondering') return 'octopus'
      return pulse !== undefined && pulse < 75 ? 'bear' : 'whale'
    case 'lively':
      if (look === 'smiling') return 'hare'
      if (look === 'wondering') return 'fox'
      if (pulse !== undefined && pulse >= 100) return 'dragon'
      return blinkRate !== null && blinkRate > 25 ? 'moon-cat' : 'fox'
  }
}
