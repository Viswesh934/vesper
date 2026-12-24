import { templateBook } from '../backend/book-templates.ts'
import type { Book, Reading } from '../shared/protocol.ts'
import { spiritFor, spirits } from '../shared/spirit.ts'

export type ShowcaseEntry = {
  book: Book
  reading: Reading
  source: 'generated' | 'sample'
  spiritName: string
}

const woodBook: Book = {
  id: 'b-f0d49d957b1f',
  title: "Mabel's New Friend",
  theme: 'woodland',
  mood: 'merry',
  tempo: 'steady',
  scenes: [
    {
      scene: { backdrop: 'garden', time: 'day', characters: ['rabbit'], props: ['flower'] },
      paragraphs: [
        'Mabel the rabbit hops through the garden. Flowers bloom bright around her tiny feet. A bright butterfly flutters near a rose bush.',
      ],
    },
    {
      scene: { backdrop: 'garden', time: 'day', characters: ['rabbit', 'hedgehog'], props: ['mushroom', 'flower'] },
      paragraphs: [
        'Mabel meets a shy hedgehog by the mushroom patch. "Hello, I\'m Mabel," she says softly. "I\'m new and lost," the hedgehog replies.',
      ],
    },
    {
      scene: { backdrop: 'garden', time: 'day', characters: ['rabbit', 'hedgehog'], props: ['flower', 'basket'] },
      paragraphs: [
        'Mabel listens and nods. "Let\'s find your burrow!" she smiles. The hedgehog\'s nose twitches with hope under the blue sky.',
      ],
    },
    {
      scene: { backdrop: 'pond', time: 'day', characters: ['rabbit', 'hedgehog'], props: ['basket', 'flower'] },
      paragraphs: [
        'They walk past the pond where a badger watches. "Can we check near the old oak tree?" Mabel asks. The hedgehog agrees, feeling brave with friends.',
      ],
    },
    {
      scene: { backdrop: 'burrow', time: 'dusk', characters: ['rabbit', 'hedgehog'], props: ['star', 'moon'] },
      paragraphs: [
        'Under the oak, the hedgehog\'s burrow appears! "Thank you, Mabel!" he says happily. Mabel smiles. "Friends help friends," she nods, as stars twinkle above.',
      ],
    },
  ],
}

const snowBook: Book = {
  id: 'b-f516d6aa7e2e',
  title: "Finn's Snowy Home",
  theme: 'snow',
  mood: 'merry',
  tempo: 'steady',
  scenes: [
    {
      scene: { backdrop: 'icefield', time: 'day', characters: ['polar-bear', 'penguin'], props: ['sled'] },
      paragraphs: [
        'Finn the polar bear and his friend Ping the penguin walk across the wide icefield. Snow glitters under a bright day sky.',
        '"Where is your igloo, Finn?" Ping asks. Finn frowns. "I think we went too far."',
        '"Don\'t worry," says Ping. "I\'ll help you find your way back."',
      ],
    },
    {
      scene: { backdrop: 'snowwood', time: 'dusk', characters: ['polar-bear', 'penguin'], props: ['snowman'] },
      paragraphs: [
        'The sky turns pink and orange as dusk settles over the snowwood. Trees stand tall in the quiet forest.',
        '"It looks magical here," says Finn. "But I miss my warm igloo."',
        'Suddenly, a snowman appears near the trees. "Hello!" it seems to say. "Can you help us?"',
      ],
    },
    {
      scene: { backdrop: 'snowwood', time: 'night', characters: ['polar-bear', 'penguin'], props: ['star'] },
      paragraphs: [
        'A friendly snow fox trots out from behind the snowman. "I know the way to icy caves and starry skies," he laughs.',
        '"Can you show us the way home?" Finn asks. The fox nods, his fur sparkling like snow under stars.',
        'Together they follow the fox’s bright footprints in the snow. The night is calm and full of stars.',
      ],
    },
    {
      scene: { backdrop: 'igloo', time: 'night', characters: ['polar-bear', 'penguin'], props: ['sled', 'fish', 'star'] },
      paragraphs: [
        'Under the northern lights, the friends see a glowing igloo near snowy pines. The colors ripple in the dark sky.',
        '"That must be my home!" whispers Finn happily. Ping claps his wings and smiles wide.',
        'They hurry across the snowfield, the sled carrying fresh fish and good cheer.',
      ],
    },
    {
      scene: { backdrop: 'igloo', time: 'night', characters: ['polar-bear', 'penguin'], props: ['moon', 'star'] },
      paragraphs: [
        'Inside the warm igloo, Finn and Ping share fresh fish by soft light. The snow fox visits, too.',
        '"Thank you for helping me find my way," says Finn, snug and glad to be home.',
        'Outside, the moon and stars shine gently. All is quiet. All is well.',
      ],
    },
  ],
}

const starlightBook: Book = {
  id: 'b-ec638fd829aa',
  title: 'Elin and the Quiet Moon',
  theme: 'starlight',
  mood: 'curious',
  tempo: 'steady',
  scenes: [
    {
      scene: { backdrop: 'moon', time: 'night', characters: ['astronaut', 'robot'], props: ['rocket'] },
      paragraphs: [
        'Elin the astronaut looks at the moon. It is big and round, grey and quiet. She wants to explore it.',
        '"The moon looks so big," Elin says. "But it also looks a bit lonely."',
        'Elin\'s robot friend chirps, "Let\'s go! The moon is a calm place with soft light."',
      ],
    },
    {
      scene: { backdrop: 'moon', time: 'night', characters: ['astronaut', 'robot'], props: ['rocket', 'comet'] },
      paragraphs: [
        'Elin and her robot climb out of their little rocket. The moon is quiet and dark. Shadows stretch like soft blankets.',
        '"It feels strange here," Elin says. "I hear a tiny noise."',
        'Robot says, "Don’t worry. Let’s look together. I think it’s just the comet passing by."',
      ],
    },
    {
      scene: { backdrop: 'moon', time: 'night', characters: ['astronaut', 'robot'], props: ['rocket'] },
      paragraphs: [
        'A small shadow moves near a rocky hill. Elin feels a twinge of fear. "What is that?" she whispers.',
        'The shadow is small and round. It blinks tiny lights. "Hello," it says softly.',
        '"It’s a moon-cat!" says Robot. "They are friendly and shy."',
      ],
    },
    {
      scene: { backdrop: 'moon', time: 'night', characters: ['astronaut', 'robot'], props: ['rocket'] },
      paragraphs: [
        'Elin smiles shyly. "Hello, little moon-cat. Do you want to see our rocket?"',
        'The moon-cat nods and jumps up. Elin pets its round head.',
        '"I thought the moon would be scary," Elin says. "But it’s quiet and new friends live here."',
      ],
    },
    {
      scene: { backdrop: 'moon', time: 'night', characters: ['astronaut', 'robot'], props: ['rocket', 'star'] },
      paragraphs: [
        'The moon-cat curls up near Elin’s feet. Stars twinkle softly overhead.',
        '"Thank you for coming," Elin says. "The moon is a bright and calm place with friends."',
        'Robot beeps happily. "Goodnight, moon, goodnight, friends. Tomorrow we fly among the stars!"',
      ],
    },
  ],
}

const seaBook: Book = {
  ...templateBook('sea', 'sleepy', 'calm', 0),
  theme: 'sea',
  mood: 'sleepy',
  tempo: 'calm',
}

const kingdomBook: Book = {
  ...templateBook('kingdom', 'brave', 'lively', 0),
  theme: 'kingdom',
  mood: 'brave',
  tempo: 'lively',
}

const rawEntries: Array<{ book: Book; reading: Reading; source: 'generated' | 'sample' }> = [
  {
    book: starlightBook,
    source: 'generated',
    reading: {
      seconds: 60,
      pulse: { avg: 78, min: 73, max: 84 },
      breathing: { avg: 14.2, min: 13, max: 16 },
      pulseTrace: [82, 83, 81, 80, 79, 80, 78, 77, 78, 76, 77, 75, 76, 75, 76, 74, 75, 74, 73, 74],
      tempo: 'steady',
      hrv: { avg: 36, min: 28, max: 44 },
      blinks: 18,
      look: 'wondering',
    },
  },
  {
    book: seaBook,
    source: 'sample',
    reading: {
      seconds: 60,
      pulse: { avg: 64, min: 59, max: 70 },
      breathing: { avg: 10.2, min: 9, max: 12 },
      pulseTrace: [70, 69, 68, 67, 67, 66, 65, 65, 64, 63, 64, 62, 63, 62, 61, 61, 60, 61, 59, 60],
      tempo: 'calm',
      hrv: { avg: 56, min: 44, max: 66 },
      blinks: 11,
      look: 'peaceful',
    },
  },
  {
    book: woodBook,
    source: 'generated',
    reading: {
      seconds: 60,
      pulse: { avg: 74, min: 69, max: 79 },
      breathing: { avg: 13.4, min: 12, max: 15 },
      pulseTrace: [78, 79, 77, 76, 75, 76, 74, 73, 74, 73, 72, 73, 72, 71, 72, 70, 71, 70, 69, 70],
      tempo: 'steady',
      hrv: { avg: 52, min: 40, max: 62 },
      blinks: 15,
      look: 'smiling',
    },
  },
  {
    book: snowBook,
    source: 'generated',
    reading: {
      seconds: 60,
      pulse: { avg: 82, min: 76, max: 88 },
      breathing: { avg: 15.1, min: 14, max: 17 },
      pulseTrace: [87, 86, 85, 84, 83, 84, 82, 81, 83, 81, 80, 81, 80, 79, 78, 79, 77, 78, 77, 76],
      tempo: 'steady',
      hrv: { avg: 38, min: 30, max: 46 },
      blinks: 16,
      look: 'smiling',
    },
  },
  {
    book: kingdomBook,
    source: 'sample',
    reading: {
      seconds: 60,
      pulse: { avg: 102, min: 96, max: 108 },
      breathing: { avg: 17.6, min: 16, max: 19 },
      pulseTrace: [98, 100, 103, 105, 104, 106, 107, 105, 103, 102, 101, 103, 102, 100, 101, 99, 100, 98, 97, 98],
      tempo: 'lively',
      hrv: { avg: 32, min: 25, max: 39 },
      blinks: 21,
      look: 'peaceful',
    },
  },
]

export const showcaseBooks: ShowcaseEntry[] = rawEntries.map((entry) => ({
  ...entry,
  spiritName: spirits[spiritFor(entry.reading, entry.book.mood)].name,
}))
