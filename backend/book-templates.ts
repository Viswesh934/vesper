import type { AtmosphereId, BookPage, MoodId, Tempo } from '../shared/protocol.ts'

// Handwritten fallback books. Used when OpenAI is unavailable, the daily
// budget is spent, or generation fails, so a book always comes out.

type Template = {
  title: (mood: string) => string
  pages: (mood: string, ending: string) => BookPage[]
}

const moodWords: Record<MoodId, string> = {
  merry: 'merry',
  sleepy: 'sleepy',
  brave: 'brave',
  curious: 'curious',
}

const endings: Record<Tempo, string> = {
  calm: 'and the whole kingdom breathed slow and soft, and fell asleep.',
  steady: 'and everyone walked home together, warm and glad.',
  lively: 'and the bells rang out across the hills until the stars came out.',
}

const templates: Record<AtmosphereId, Template> = {
  reverie: {
    title: (mood) => `The ${capitalize(mood)} Princess and the Paper Moon`,
    pages: (mood, ending) => [
      { text: `Once upon a time, in a castle of pale stone, there lived a ${mood} princess named Elin.`, scene: { backdrop: 'castle', time: 'day', characters: ['princess'], props: ['flag'] } },
      { text: 'Each evening she watched the moon rise over the meadow and wished it would come a little closer.', scene: { backdrop: 'meadow', time: 'dusk', characters: ['princess'], props: ['moon'] } },
      { text: 'One night an old owl landed on her windowsill. "The moon is lonely too," it said.', scene: { backdrop: 'castle', time: 'night', characters: ['owl', 'princess'], props: ['moon'] } },
      { text: 'So Elin folded a lantern from paper and lit it with a single candle.', scene: { backdrop: 'castle', time: 'night', characters: ['princess'], props: ['lantern'] } },
      { text: 'She carried it across the meadow, where the grass whispered silver songs.', scene: { backdrop: 'meadow', time: 'night', characters: ['princess'], props: ['lantern', 'star'] } },
      { text: 'At the top of the hill she let the lantern go. Up, up it floated.', scene: { backdrop: 'mountain', time: 'night', characters: ['princess', 'owl'], props: ['lantern', 'moon'] } },
      { text: 'The moon saw the little light and smiled, and its glow spread over every roof.', scene: { backdrop: 'village', time: 'night', characters: [], props: ['moon', 'star'] } },
      { text: `Elin waved goodnight to her new friend, ${ending}`, scene: { backdrop: 'castle', time: 'night', characters: ['princess'], props: ['moon', 'crown'] } },
    ],
  },
  nocturne: {
    title: (mood) => `The ${capitalize(mood)} Knight of the Lantern Road`,
    pages: (mood, ending) => [
      { text: `When the sun went down, a ${mood} young knight named Bram set out from the village gate.`, scene: { backdrop: 'village', time: 'dusk', characters: ['knight'], props: ['lantern'] } },
      { text: 'The lamplighter had fallen ill, and every lantern on the forest road had gone dark.', scene: { backdrop: 'forest', time: 'night', characters: ['knight'], props: ['tree'] } },
      { text: 'Deep in the trees, two green eyes blinked. It was a fox, lost in the dark.', scene: { backdrop: 'forest', time: 'night', characters: ['fox', 'knight'], props: ['tree'] } },
      { text: '"Walk with me," said Bram. "We will light the way together."', scene: { backdrop: 'forest', time: 'night', characters: ['knight', 'fox'], props: ['lantern'] } },
      { text: 'One by one they lit the lanterns, and the road glowed like a string of pearls.', scene: { backdrop: 'forest', time: 'night', characters: ['knight', 'fox'], props: ['lantern', 'star'] } },
      { text: 'At the end of the road stood a small tower where a wizard kept a book of stars.', scene: { backdrop: 'castle', time: 'night', characters: ['wizard'], props: ['book', 'star'] } },
      { text: 'The wizard thanked them and showed them the brightest star of all, kept just for brave hearts.', scene: { backdrop: 'mountain', time: 'night', characters: ['wizard', 'knight'], props: ['star', 'moon'] } },
      { text: `Bram and the fox followed the lantern light home, ${ending}`, scene: { backdrop: 'village', time: 'night', characters: ['knight', 'fox'], props: ['lantern', 'moon'] } },
    ],
  },
  wildwood: {
    title: (mood) => `The ${capitalize(mood)} Child and the Gentle Dragon`,
    pages: (mood, ending) => [
      { text: `Beyond the old forest lived a ${mood} child named Pip, who loved maps and riddles.`, scene: { backdrop: 'village', time: 'day', characters: ['child'], props: ['book'] } },
      { text: 'One morning Pip found a map with a dragon drawn at the edge of it.', scene: { backdrop: 'meadow', time: 'day', characters: ['child'], props: ['book', 'tree'] } },
      { text: 'Pip followed the map past crooked trees and over a bubbling stream.', scene: { backdrop: 'forest', time: 'day', characters: ['child'], props: ['tree'] } },
      { text: 'High on the mountain sat a dragon, sniffling. "I have lost my crown," it sighed.', scene: { backdrop: 'mountain', time: 'day', characters: ['dragon', 'child'], props: [] } },
      { text: 'Pip read the riddle on the map: "Look where the water shines."', scene: { backdrop: 'mountain', time: 'dusk', characters: ['child', 'dragon'], props: ['book'] } },
      { text: 'Down by the sea, tangled in reeds beside a little boat, something golden glittered.', scene: { backdrop: 'sea', time: 'dusk', characters: ['child'], props: ['boat', 'crown'] } },
      { text: 'The dragon put on its crown and gave a happy rumble that shook the leaves.', scene: { backdrop: 'sea', time: 'dusk', characters: ['dragon', 'child'], props: ['crown'] } },
      { text: `Then it flew Pip home on its back, ${ending}`, scene: { backdrop: 'village', time: 'night', characters: ['dragon', 'child'], props: ['moon', 'star'] } },
    ],
  },
}

export function templateBook(atmosphere: AtmosphereId, mood: MoodId, tempo: Tempo) {
  const template = templates[atmosphere]
  const word = moodWords[mood]
  return {
    title: template.title(word),
    pages: template.pages(word, endings[tempo]),
  }
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1)
}
