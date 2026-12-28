/**
 * What an AI may ask for, in one table. Validation ({@link parseCommand}), the
 * cue words and the tool definitions are all made from it.
 */
import { HEADINGS, type EmotionName, type Gesture, type Heading } from '../types.js'
import { STATES, type ReactionName, type ReactionSize, type StateName } from '../clips.js'
import { EMOTIONS } from '../emotions.js'
import { GESTURE_NAMES } from '../gestures.js'

export type Command =
  | { do: 'say'; text: string; who?: string }
  | { do: 'state'; state: StateName | 'idle'; who?: string }
  | { do: 'react'; reaction: ReactionName; size?: ReactionSize; who?: string }
  | { do: 'gesture'; gesture: Gesture; who?: string }
  | { do: 'emote'; emotion: EmotionName; intensity?: number; who?: string }
  | { do: 'look'; at: string; who?: string }
  | { do: 'turnTo'; heading: Heading; who?: string }
  | { do: 'effect'; effect: string; who?: string }
  | { do: 'wait'; seconds: number }
  | { do: 'scene'; name: string }
  | { do: 'stop' }

export type Verb = Command['do']

/** The names each enumerated field may take. */
export interface Vocabulary {
  who: readonly string[]
  state: readonly string[]
  reaction: readonly string[]
  size: readonly string[]
  gesture: readonly string[]
  emotion: readonly string[]
  at: readonly string[]
  heading: readonly string[]
  effect: readonly string[]
  scene: readonly string[]
}

// Keyed by the types, so that a name added to either fails to compile until it is here.
const REACTIONS: Record<ReactionName, true> = { correct: true, tryAgain: true }
const SIZES: Record<ReactionSize, true> = { small: true, medium: true, big: true }

/** Every name the library has, before the app's limits. */
export const ALL = {
  state: [...Object.keys(STATES), 'idle'] as readonly string[],
  reaction: Object.keys(REACTIONS) as readonly string[],
  size: Object.keys(SIZES) as readonly string[],
  gesture: GESTURE_NAMES as readonly string[],
  emotion: Object.keys(EMOTIONS) as readonly string[],
  heading: HEADINGS as readonly string[],
} as const

export interface Field {
  name: string
  type: 'string' | 'number'
  /** the {@link Vocabulary} list it must come from */
  from?: keyof Vocabulary
  optional?: boolean
  about: string
}

export interface VerbSpec {
  about: string
  fields: readonly Field[]
}

const WHO: Field = { name: 'who', type: 'string', from: 'who', optional: true, about: 'Which character. Leave out for the first one.' }

export const COMMANDS: Record<Verb, VerbSpec> = {
  say: {
    about: 'Speak a line aloud with a moving mouth. Use short, simple sentences. The text may hold inline cues such as [[wave]] or [[happy]]; they act at that point and are not spoken. Returns when the line has been spoken.',
    fields: [{ name: 'text', type: 'string', about: 'The words to speak.' }, WHO],
  },
  state: {
    about: 'Set what the character is doing while nothing else happens: listening to the child, thinking, speaking, waiting, sleeping, or idle. It loops until changed.',
    fields: [{ name: 'state', type: 'string', from: 'state', about: 'The state to loop.' }, WHO],
  },
  react: {
    about: 'Answer what the child just did: "correct" celebrates, "tryAgain" gently encourages another go. Never punishing. Returns when the reaction ends.',
    fields: [
      { name: 'reaction', type: 'string', from: 'reaction', about: 'How the child did.' },
      { name: 'size', type: 'string', from: 'size', optional: true, about: 'How big. Keep "big" for real achievements. Default medium.' },
      WHO,
    ],
  },
  gesture: {
    about: 'Make one body movement. Returns when it ends.',
    fields: [{ name: 'gesture', type: 'string', from: 'gesture', about: 'The movement.' }, WHO],
  },
  emote: {
    about: 'Change the face. It stays until changed.',
    fields: [
      { name: 'emotion', type: 'string', from: 'emotion', about: 'The feeling to show.' },
      { name: 'intensity', type: 'number', optional: true, about: 'Strength from 0 to 1. Default 0.8.' },
      WHO,
    ],
  },
  look: {
    about: 'Move the eyes to a named place: the child, a direction, or another character.',
    fields: [{ name: 'at', type: 'string', from: 'at', about: 'What to look at.' }, WHO],
  },
  turnTo: {
    about: "Turn the whole body to face the screen's left or right, or back to the front. It stays until changed. Flat (2D) characters do not visibly turn.",
    fields: [{ name: 'heading', type: 'string', from: 'heading', about: 'Which way to face, as seen on screen.' }, WHO],
  },
  effect: {
    about: 'Play a decorative effect around the character.',
    fields: [{ name: 'effect', type: 'string', from: 'effect', about: 'The effect.' }, WHO],
  },
  wait: {
    about: 'Pause before the next step, for example to give the child time to answer.',
    fields: [{ name: 'seconds', type: 'number', about: 'How long, in seconds. Long waits are shortened.' }],
  },
  scene: {
    about: "Play one of the app's ready-made scenes. Returns when it ends.",
    fields: [{ name: 'name', type: 'string', from: 'scene', about: 'The scene.' }],
  },
  stop: {
    about: 'Stop speaking and moving, cancel everything that is waiting, and return every character to a neutral face.',
    fields: [],
  },
}

export const VERBS = Object.keys(COMMANDS) as Verb[]
const verbs = new Map<string, VerbSpec>(Object.entries(COMMANDS))

export type Parsed = { ok: true; command: Command } | { ok: false; reason: string }

/** A short, printable form of something untrusted, for a reason. */
export function quote(v: unknown): string {
  if (typeof v !== 'string') return typeof v
  const s = v.slice(0, 40).replace(/[^\x20-\x7e\u00a0-\ud7ff]/g, '?')
  return `"${s}${v.length > 40 ? '...' : ''}"`
}

/** An own property, and never one from a prototype. */
export function own(o: object, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(o, key) ? (o as Record<string, unknown>)[key] : undefined
}

export interface ParseRules {
  verbs: ReadonlySet<string>
  vocabulary: Vocabulary
  /** longest `text` accepted, cues included */
  maxText: number
  maxWait: number
}

/**
 * A command from untrusted JSON: a fresh object holding only known fields with
 * known values, or the reason there is none. `null` counts as left out, which
 * is how strict tool schemas send an optional field.
 */
export function parseCommand(input: unknown, rules: ParseRules): Parsed {
  const no = (reason: string): Parsed => ({ ok: false, reason })
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return no('a command is a JSON object')
  const verb = own(input, 'do')
  const spec = typeof verb === 'string' ? verbs.get(verb) : undefined
  if (!spec) return no(`unknown command ${quote(verb)}`)
  if (!rules.verbs.has(verb as string)) return no(`the app does not allow "${verb}"`)
  const command: Record<string, unknown> = { do: verb }
  for (const f of spec.fields) {
    const v = own(input, f.name)
    if (v === undefined || v === null) {
      if (f.optional) continue
      return no(`"${f.name}" is missing`)
    }
    if (f.type === 'number') {
      if (typeof v !== 'number' || !Number.isFinite(v)) return no(`"${f.name}" must be a number`)
      command[f.name] = Math.min(f.name === 'seconds' ? rules.maxWait : 1, Math.max(0, v))
      continue
    }
    if (typeof v !== 'string') return no(`"${f.name}" must be a string`)
    if (f.from) {
      if (!rules.vocabulary[f.from].includes(v)) {
        const all: readonly string[] | undefined = Object.prototype.hasOwnProperty.call(ALL, f.from)
          ? ALL[f.from as keyof typeof ALL] : undefined
        return no(all?.includes(v) ? `the app does not allow ${f.name} "${v}"` : `unknown ${f.name} ${quote(v)}`)
      }
    } else if (v.length > rules.maxText) return no(`text is too long (limit ${rules.maxText} characters)`)
    command[f.name] = v
  }
  return { ok: true, command: command as unknown as Command }
}

/**
 * What the words inside `[[...]]` ask for, as an unchecked command for
 * {@link parseCommand}; `{ speaker }` for `@name`; `null` for no cue word.
 */
export function cueCommand(body: string, v: Vocabulary): Record<string, unknown> | { speaker: string } | null {
  const find = (list: readonly string[], s: string): string | undefined =>
    list.find((x) => x.toLowerCase() === s.toLowerCase())
  if (body[0] === '@') return { speaker: find(v.who, body.slice(1).trim()) ?? body.slice(1).trim() }
  const [head = '', a, b] = body.split(':', 3).map((s) => s.trim())
  const key = head.toLowerCase()
  const value = (list: readonly string[]) => find(list, a ?? '') ?? a ?? ''
  switch (key) {
    case 'gesture': return { do: 'gesture', gesture: value(ALL.gesture) }
    case 'emote':
    case 'emotion': return { do: 'emote', emotion: value(ALL.emotion) }
    case 'look': return { do: 'look', at: value(v.at) }
    case 'turn':
    case 'turnto': return { do: 'turnTo', heading: value(ALL.heading) }
    case 'effect': return { do: 'effect', effect: value(v.effect) }
    case 'state': return { do: 'state', state: value(ALL.state) }
    case 'react': return { do: 'react', reaction: value(ALL.reaction), ...(b ? { size: b.toLowerCase() } : {}) }
    case 'wait': return { do: 'wait', seconds: a ? Number(a) : NaN }
  }
  const gesture = find(ALL.gesture, key)
  if (gesture) return { do: 'gesture', gesture }
  const emotion = find(ALL.emotion, key)
  if (emotion) return { do: 'emote', emotion, ...(a ? { intensity: Number(a) } : {}) }
  const reaction = find(ALL.reaction, key)
  if (reaction) return { do: 'react', reaction, ...(a ? { size: a.toLowerCase() } : {}) }
  const effect = find(v.effect, key)
  if (effect) return { do: 'effect', effect }
  return null
}
