/**
 * Five ready-made scenes. Each is plain data: read it, change it, or pass your
 * own words. With `b` left out, one character plays it alone.
 */
import type { Command } from './commands.js'
import type { Scene } from './director.js'

export interface SceneCast {
  a: string
  b?: string
}

const say = (who: string, text: string): Command => ({ do: 'say', who, text })
const look = (who: string, at: string): Command => ({ do: 'look', who, at })
const seq = (...s: (Scene | false)[]): Scene => ({ seq: s.filter(Boolean) as Scene[] })
const all = (...s: (Scene | false)[]): Scene => ({ all: s.filter(Boolean) as Scene[] })
/** `a` and `b` turn to each other, or `a` to the child when alone. */
const meet = ({ a, b }: SceneCast): Scene => (b ? all(look(a, b), look(b, a)) : look(a, 'child'))
const front = ({ a, b }: SceneCast): Scene => all(look(a, 'child'), !!b && look(b, 'child'))
const rest = ({ a, b }: SceneCast): Scene =>
  all({ do: 'state', who: a, state: 'idle' }, !!b && { do: 'state', who: b, state: 'idle' })

export function greeting(cast: SceneCast, o: { line?: string; reply?: string } = {}): Scene {
  const { a, b } = cast
  return seq(
    front(cast),
    say(a, o.line ?? '[[happy]] Hello there! [[wave]] It is so nice to see you.'),
    !!b && meet(cast),
    !!b && say(b, o.reply ?? '[[excited]] I am happy too! [[bounce]] What shall we do today?'),
    front(cast),
    rest(cast),
  )
}

export function quiz(cast: SceneCast, o: { question?: string; answer?: string; seconds?: number } = {}): Scene {
  const { a, b } = cast
  return seq(
    front(cast),
    say(a, o.question ?? '[[thinking]] Here is a puzzle. [[tilt]] Which is bigger, a whale or a mouse?'),
    all({ do: 'state', who: a, state: 'listening' }, !!b && { do: 'state', who: b, state: 'thinking' }),
    { do: 'wait', seconds: o.seconds ?? 4 },
    !!b && { do: 'state', who: b, state: 'idle' },
    say(a, o.answer ?? '[[proud]] It is the whale! A whale is much, much bigger.'),
    all({ do: 'react', who: a, reaction: 'correct', size: 'medium' }, !!b && { do: 'gesture', who: b, gesture: 'clap' }),
    rest(cast),
  )
}

export function story(cast: SceneCast, o: { lines?: readonly string[] } = {}): Scene {
  const { a, b = a } = cast
  const lines = o.lines ?? [
    '[[happy]] Once, a little paper boat set off across a puddle.',
    '[[surprised]] A leaf floated by. Would you like a ride? asked the boat.',
    '[[love]] Together they sailed all the way to the other side.',
    '[[proud]] And the little boat said, that was a very big sea!',
  ]
  return seq(
    front(cast),
    ...lines.slice(0, 12).map((line, i) => {
      const [who, other] = i % 2 ? [b, a] : [a, b]
      return seq(who !== other && look(other, who), who !== other && look(who, 'child'), say(who, line))
    }),
    meet(cast),
    { do: 'gesture', who: a, gesture: 'nod' },
    front(cast),
    rest(cast),
  )
}

export function lessonComplete(cast: SceneCast, o: { line?: string; reply?: string } = {}): Scene {
  const { a, b } = cast
  return seq(
    front(cast),
    all(
      { do: 'react', who: a, reaction: 'correct', size: 'big' },
      !!b && { do: 'gesture', who: b, gesture: 'cheer' },
    ),
    say(a, o.line ?? '[[proud]] You did the whole lesson! [[clap]] You kept trying, and that is wonderful.'),
    !!b && meet(cast),
    !!b && say(b, o.reply ?? '[[happy]] High five! [[highfive]] See you next time.'),
    front(cast),
    rest(cast),
  )
}

export function goodnight(cast: SceneCast, o: { line?: string; reply?: string } = {}): Scene {
  const { a, b } = cast
  return seq(
    front(cast),
    { do: 'emote', who: a, emotion: 'sleepy', intensity: 0.7 },
    say(a, o.line ?? '[[stretch]] The stars are coming out. It is time to rest.'),
    !!b && meet(cast),
    !!b && say(b, o.reply ?? '[[sleepy]] Goodnight, my friend. [[nod]] Sweet dreams.'),
    front(cast),
    say(a, '[[love]] Goodnight. [[wave]] Sleep well.'),
    all({ do: 'state', who: a, state: 'sleeping' }, !!b && { do: 'state', who: b, state: 'sleeping' }),
  )
}

export const SCENES = { greeting, quiz, story, lessonComplete, goodnight }
