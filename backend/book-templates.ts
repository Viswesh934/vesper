import type { MoodId, Story, StoryScene, Tempo, ThemeId } from '../shared/protocol.ts'

// Handwritten fallback books, at least one per theme. Used when OpenAI is
// unavailable, the daily budget is spent, or generation fails, so a book
// always comes out. Each scene becomes a picture page and a text page.

type Template = {
  id: string
  title: (mood: string) => string
  scenes: (mood: string, ending: string) => StoryScene[]
}

const endings: Record<Tempo, string> = {
  calm: 'and everyone grew soft and sleepy, and fell fast asleep.',
  steady: 'and everyone was warm and glad.',
  lively: 'and they laughed and danced until the stars came out.',
}

const s = (
  backdrop: string,
  time: 'day' | 'dusk' | 'night',
  characters: string[],
  props: string[],
  paragraphs: string[],
): StoryScene => ({ scene: { backdrop, time, characters, props }, paragraphs })

const templates: Record<ThemeId, Template[]> = {
  kingdom: [
    {
      id: 't-kingdom-moon',
      title: (mood) => `The ${cap(mood)} Princess and the Paper Moon`,
      scenes: (mood, ending) => [
        s('castle', 'day', ['princess'], ['flag'], [
          `Once upon a time, in a castle of pale stone, there lived a ${mood} princess named Elin.`,
          'Every evening she climbed the tallest tower and looked at the moon.',
          '“It looks so lonely up there,” she said. “I wish it would come a little closer.”',
        ]),
        s('castle', 'night', ['owl', 'princess'], ['moon'], [
          'One night an old owl landed on her windowsill and ruffled its feathers.',
          '“The moon is lonely,” said the owl. “Nobody ever sends it a light of its own.”',
          '“Then I will,” said Elin. “But how?” “Think,” said the owl, and it blinked twice.',
        ]),
        s('castle', 'night', ['princess'], ['lantern'], [
          'Elin folded a sheet of paper this way and that, until it became a little lantern.',
          'She set a candle inside. The lantern glowed soft and gold.',
          '“That will do,” said the owl. “Now we must find a high place.”',
        ]),
        s('meadow', 'night', ['princess', 'owl'], ['lantern', 'star'], [
          'Elin carried the lantern past the sleeping guards and out across the meadow.',
          'The grass whispered. The crickets sang. The owl flew low beside her.',
          'At the top of the hill, Elin held the lantern high, and then she let it go.',
        ]),
        s('mountain', 'night', ['princess', 'owl'], ['lantern', 'moon'], [
          'Up and up the lantern floated, until it was a tiny star beside the moon.',
          'The moon saw the little light, and it smiled. Its glow spread over every roof in the kingdom.',
          `Elin waved goodnight to her new friend, ${ending}`,
        ]),
      ],
    },
    {
      id: 't-kingdom-lantern',
      title: (mood) => `The ${cap(mood)} Knight of the Lantern Road`,
      scenes: (mood, ending) => [
        s('village', 'dusk', ['knight'], ['lantern'], [
          `When the sun went down, a ${mood} young knight named Bram set out from the village gate.`,
          'The lamplighter was ill in bed, and every lantern on the forest road had gone dark.',
          '“Someone must light them,” said Bram, and he took a candle in his hand.',
        ]),
        s('forest', 'night', ['knight', 'fox'], ['tree'], [
          'Deep in the trees, two green eyes blinked at him. It was a small fox, lost in the dark.',
          '“I cannot find my way home,” said the fox.',
          '“Then walk with me,” said Bram. “We will light the way together.”',
        ]),
        s('forest', 'night', ['knight', 'fox'], ['lantern', 'star'], [
          'One by one they lit the lanterns. The fox found each one with its nose, and Bram lit each wick.',
          'Soon the road glowed like a string of pearls through the trees.',
          '“This is much better,” said the fox. “The dark is not so big now.”',
        ]),
        s('castle', 'night', ['wizard'], ['book', 'star'], [
          'At the end of the road stood a small tower, where a wizard was reading by the window.',
          '“Thank you,” said the wizard. “I could not read my book of stars in the dark.”',
          'He pointed at the brightest star of all. “That one,” he said, “is kept for kind hearts.”',
        ]),
        s('village', 'night', ['knight', 'fox'], ['lantern', 'moon'], [
          'The fox’s den was right beside the very last lantern. “I am home!” said the fox.',
          '“And soon,” said Bram, “so will I.”',
          `Bram followed the lantern light back to the village, ${ending}`,
        ]),
      ],
    },
    {
      id: 't-kingdom-dragon',
      title: (mood) => `The ${cap(mood)} Child and the Gentle Dragon`,
      scenes: (mood, ending) => [
        s('village', 'day', ['child'], ['book'], [
          `Beyond the old forest lived a ${mood} child named Pip, who loved maps and riddles.`,
          'One morning Pip found an old map tucked inside a book.',
          'At the very edge of the map, someone had drawn a dragon.',
        ]),
        s('forest', 'day', ['child'], ['tree'], [
          'Pip followed the map past crooked trees and over a bubbling stream.',
          '“Dragons are big,” Pip told the trees. “But I am not afraid. Not very much.”',
          'The trees rustled, and the path went up and up.',
        ]),
        s('mountain', 'day', ['dragon', 'child'], [], [
          'High on the mountain sat a dragon, and the dragon was sniffling.',
          '“What is the matter?” asked Pip. “I have lost my crown,” sighed the dragon.',
          '“I am good at finding things,” said Pip. “Let me look at my map.”',
        ]),
        s('sea', 'dusk', ['child'], ['boat', 'crown'], [
          'Down by the sea, tangled in the reeds beside a little boat, something golden glittered.',
          'The map had said: Look where the water shines. And the water was shining.',
          '“Found it!” Pip shouted, and held the crown up high.',
        ]),
        s('village', 'night', ['dragon', 'child'], ['crown', 'moon'], [
          'The dragon put on its crown and gave a happy rumble that shook the leaves.',
          '“Climb on,” it said. “I will fly you home.”',
          `So Pip rode home on the dragon’s back, ${ending}`,
        ]),
      ],
    },
  ],
  woodland: [
    {
      id: 't-woodland-mushroom',
      title: (mood) => `The ${cap(mood)} Rabbit and the Red Mushroom`,
      scenes: (mood, ending) => [
        s('burrow', 'day', ['rabbit'], ['basket'], [
          `In a snug burrow under the old hill lived a ${mood} rabbit named Hazel.`,
          'Every morning Hazel took her basket and went to visit her friend Bramble the hedgehog.',
          '“Good morning, Bramble!” she called. But nobody answered.',
        ]),
        s('garden', 'day', ['rabbit', 'hedgehog'], ['flower'], [
          'Hazel found Bramble in the garden, curled up in a tight, prickly ball.',
          '“What is the matter?” asked Hazel. “I have lost my best red mushroom,” said Bramble. “It was for my supper.”',
          '“Then we will look for it together,” said Hazel.',
        ]),
        s('woods', 'day', ['rabbit', 'hedgehog'], ['mushroom'], [
          'They looked under leaves and behind logs, all through the woods.',
          'They found a brown mushroom and a spotted one, but not the right one.',
          '“Mushrooms are tricky,” said Bramble. “They like to hide.”',
        ]),
        s('pond', 'dusk', ['mouse', 'hedgehog'], ['mushroom'], [
          'By the pond, a little mouse was sitting under a bright red mushroom.',
          '“Is that my mushroom?” asked Bramble. The mouse looked up. “Oh dear,” she said. “I thought it was an umbrella.”',
          'Everyone laughed, even Bramble.',
        ]),
        s('burrow', 'night', ['rabbit', 'mouse'], ['lantern', 'moon'], [
          'So they all went back to Hazel’s burrow and shared a supper of mushroom soup.',
          'The mouse brought blackberries, and Bramble brought a song.',
          `The friends said goodnight under the moon, ${ending}`,
        ]),
      ],
    },
  ],
  sea: [
    {
      id: 't-sea-song',
      title: (mood) => `The ${cap(mood)} Turtle and the Lost Sea Song`,
      scenes: (mood, ending) => [
        s('reef', 'day', ['turtle'], ['shell'], [
          `Deep in the warm blue sea lived a ${mood} little turtle named Tilly.`,
          'Tilly loved to swim between the corals and listen to the sea singing.',
          'But one morning the sea was quiet. “Where has the song gone?” she wondered.',
        ]),
        s('kelp', 'day', ['turtle', 'seahorse'], [], [
          'In the swaying kelp, Tilly met a seahorse named Sprig.',
          '“The whale sings the sea song,” said Sprig. “But she has lost her voice.”',
          '“Then let us find a way to help her,” said Tilly.',
        ]),
        s('shipwreck', 'dusk', ['turtle', 'octopus'], ['chest'], [
          'They swam to the old shipwreck, where a wise octopus kept a chest of treasures.',
          '“Inside is a humming shell,” said the octopus. “Blow into it, and it sings.”',
          'She lifted the lid with three of her arms and gave Tilly the shell.',
        ]),
        s('reef', 'dusk', ['whale', 'turtle'], ['shell'], [
          'The whale was resting by the reef, looking sad and still.',
          'Tilly blew into the shell. It hummed a low, soft note, round and warm.',
          'The whale listened. Then she hummed too, and her voice came back.',
        ]),
        s('shore', 'night', ['turtle', 'whale'], ['moon', 'star'], [
          'That night the whale sang the sea song, sweeter than ever before.',
          'Tilly floated on the waves and watched the moon shine on the water.',
          `The sea rocked gently, ${ending}`,
        ]),
      ],
    },
  ],
  starlight: [
    {
      id: 't-starlight-star',
      title: (mood) => `The ${cap(mood)} Astronaut and the Sleepy Star`,
      scenes: (mood, ending) => [
        s('moon', 'night', ['astronaut', 'robot'], ['rocket'], [
          `On a little moon far from home lived a ${mood} astronaut named Juno and her robot, Bolt.`,
          'Every night they counted the stars from the door of their silver rocket.',
          '“Ninety-nine,” said Juno. “There should be one hundred.”',
        ]),
        s('moon', 'night', ['robot', 'astronaut'], ['telescope'], [
          'Bolt peered through the telescope. “There,” he beeped. “One star is not shining.”',
          '“Maybe it is tired,” said Juno. “Stars need rest too.”',
          '“Then let us go and see,” said Bolt.',
        ]),
        s('space', 'night', ['astronaut', 'robot'], ['comet'], [
          'They flew past a comet with a long, sparkly tail.',
          '“Have you seen a sleepy star?” Juno called. “By the ringed planet,” said the comet, and it whooshed away.',
          'So off they flew.',
        ]),
        s('planet', 'dusk', ['alien', 'moon-cat'], ['star'], [
          'On the ringed planet lived a little alien named Pim, with a moon-cat curled at his feet.',
          '“A star fell on my roof,” said Pim. “It was too sleepy to stay in the sky.”',
          '“We can carry it home,” said Juno. “Our rocket is very gentle.”',
        ]),
        s('space', 'night', ['astronaut', 'robot'], ['rocket', 'star'], [
          'Juno and Bolt flew the star back and tucked it in among the others.',
          'It gave a tiny twinkle, and then a big one.',
          `“One hundred,” whispered Juno, ${ending}`,
        ]),
      ],
    },
  ],
  snow: [
    {
      id: 't-snow-lights',
      title: (mood) => `The ${cap(mood)} Penguin and the Northern Lights`,
      scenes: (mood, ending) => [
        s('icefield', 'day', ['penguin'], ['fish'], [
          `Far in the snowy north lived a ${mood} little penguin named Pod.`,
          'Pod had heard stories about the northern lights, but he had never seen them.',
          '“Tonight,” he decided, “I will find them.”',
        ]),
        s('snowwood', 'day', ['penguin', 'snow-fox'], [], [
          'In the snowy pines Pod met a white fox named Frost.',
          '“The lights only come when it is very dark and very still,” said Frost.',
          '“I can be still,” said Pod, and he wobbled. Frost laughed. “I will come with you.”',
        ]),
        s('igloo', 'dusk', ['polar-bear', 'penguin'], ['sled'], [
          'They came to an igloo, where a big polar bear was polishing her sled.',
          '“Climb on,” said the bear. “I know the best hill for watching the sky.”',
          'Away they slid over the snow, faster and faster.',
        ]),
        s('icefield', 'night', ['seal', 'penguin'], ['snowman'], [
          'At the top of the hill, a seal was building a snowman.',
          '“Shh,” said the seal. “Be very still now, and look up.”',
          'So they all sat in a row, as still as the snowman.',
        ]),
        s('icefield', 'night', ['penguin', 'polar-bear'], ['star'], [
          'Slowly the sky began to glow green and pink, like ribbons in the wind.',
          '“The northern lights,” whispered Pod. “They came.”',
          `The friends watched until the lights faded, ${ending}`,
        ]),
      ],
    },
  ],
}

export function templateBook(
  theme: ThemeId,
  mood: MoodId,
  tempo: Tempo,
  pick: number = Math.random(),
): Story & { id: string } {
  const list = templates[theme]
  const template = list[Math.min(list.length - 1, Math.floor(pick * list.length))]!
  return {
    id: template.id,
    title: template.title(mood),
    scenes: template.scenes(mood, endings[tempo]),
  }
}

/** Every template for a theme (used by tests). */
export function templateCount(theme: ThemeId) {
  return templates[theme].length
}

function cap(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1)
}
