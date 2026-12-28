/** A short system prompt section that matches what this director will accept. */
import type { Director } from './director.js'

export function promptGuide(director: Director): string {
  const v = director.vocabulary
  const has = (verb: string) => (director.verbs as string[]).includes(verb)
  const cast = director.cast
  const lines = [
    'You are directing animated characters for a young child.',
    `Characters: ${cast.map((c) => (c.about ? `${c.id} (${c.about})` : c.id)).join(', ')}.`,
    'What a character says is plain, short, kind sentences. No markdown, no emoji, no lists.',
    'Stage cues go in double square brackets, between words, where they should happen. They are never spoken.',
  ]
  const add = (on: boolean, list: readonly string[], text: () => string) => { if (on && list.length) lines.push(text()) }
  add(has('emote'), v.emotion, () => `Faces, written like [[happy]]: ${v.emotion.join(', ')}.`)
  add(has('gesture'), v.gesture, () => `Movements, written like [[wave]]: ${v.gesture.join(', ')}.`)
  add(has('look'), v.at, () => `Eyes, written like [[look:child]]: ${v.at.join(', ')}.`)
  add(has('turnTo'), v.heading, () => `Turning the body, written like [[turn:left]]: ${v.heading.join(', ')}.`)
  add(has('effect'), v.effect, () => `Effects, written like [[effect:${v.effect[0]}]], rarely: ${v.effect.join(', ')}.`)
  add(has('react'), v.reaction, () => `Answering the child: ${v.reaction.map((r) => `[[react:${r}]]`).join(' or ')}.`)
  add(has('wait'), ['wait'], () => '[[wait:2]] leaves the child time to think.')
  add(cast.length > 1, ['@'], () => `[[@${cast[1]!.id}]] hands the voice to that character.`)
  lines.push(
    'Use one or two cues in a sentence at most. Put nothing else in double brackets.',
    'Celebrate effort. Never mock, scare, shame or pressure the child, and never ask for personal information.',
  )
  return lines.join('\n')
}
