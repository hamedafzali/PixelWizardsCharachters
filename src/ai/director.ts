/**
 * Runs an AI's commands on a cast of characters, one {@link Performer} each,
 * inside the limits the app sets, and says how each one ended.
 *
 * Two rules hold the edge with `Performer`: only names from the library's own
 * lists reach it, and nothing of the app's runs inside one of its callbacks.
 */
import { Performer, type Performable } from '../perform.js'
import { defaultFrame, type ActorFrame, type EmotionName, type Gesture, type Heading } from '../types.js'
import { effect, EFFECTS, EFFECT_NAMES, type EffectAnchors, type EffectName, type EffectTarget } from '../effects.js'
import { cuesFromWords, type WordTiming } from '../speech-adapters.js'
import type { SpeakOptions, SpeechHandle, VisemeCue } from '../speech.js'
import type { ReactionName, StateName } from '../clips.js'
import {
  ALL, VERBS, cueCommand, own, parseCommand, quote,
  type Command, type ParseRules, type Verb, type Vocabulary,
} from './commands.js'
import { CueParser, type CueToken } from './cues.js'
import { buildTools, TOOL_PREFIX, type ToolFormat, type ToolFormats, type ToolOptions } from './tools.js'

/** What a character must be able to do: an `ActorRig` or a `ThreeActor`. */
export interface DirectedActor extends Performable {
  speak(input: string | readonly VisemeCue[], options?: SpeakOptions): SpeechHandle
  /** `ActorRig` says here which gestures this body cannot show */
  planFor?(g: Gesture): unknown
  /** `ActorRig` and `ThreeActor` have it: the library's effects can play on them */
  effectAnchors?(): EffectAnchors | null
  /** `ActorRig` and `ThreeActor` have it; only the 3D body visibly turns */
  turnTo?(heading: Heading): void
  readonly heading?: Heading
}

/** The effects layer, as far as a director needs it. */
export interface Effects {
  readonly names: readonly string[]
  play(name: string): { stop(): void; readonly done: Promise<string> }
}

/** `zzz` and `tears` run until stopped; a model's command has to end. */
const LASTING_EFFECT = 5

function builtIn(actor: DirectedActor): Effects | false {
  if (typeof actor.effectAnchors !== 'function') return false
  return {
    names: EFFECT_NAMES,
    play: (name) => effect(actor as unknown as EffectTarget, name as EffectName,
      Number.isFinite(EFFECTS[name as EffectName].duration) ? {} : { duration: LASTING_EFFECT }),
  }
}

export interface CastMember {
  actor: DirectedActor
  /** yours, if you already have one; otherwise one is made and destroyed with the director */
  performer?: Performer
  /**
   * What `effect` plays. Left out, an `ActorRig` or `ThreeActor` gets the
   * library's own; `false` gives this character none.
   */
  effects?: Effects | false
  /** left-to-right position on screen, for characters looking at each other; default: cast order */
  place?: number
  /** a line about the character for the model, such as "a small patient elephant" */
  about?: string
  /**
   * Called with each piece of speech just before the mouth moves. Start your
   * own voice for it and return its clock. Without it the mouth is timed by letters.
   */
  voice?(text: string): Voiced | undefined | Promise<Voiced | undefined>
  /**
   * Your voice reports word timings: give `voice` a whole line at a time, so
   * that a cue in mid-sentence does not cut the audio. It is cut only at a
   * `wait` or a change of speaker, and in a live line at the end of a sentence.
   */
  wholeLine?: boolean
}

/** What `voice` returns: the clock of your audio and, if your service has them, its word timings. */
export type Voiced = SpeakOptions & { words?: readonly WordTiming[] }

export interface Limits {
  commands?: readonly Verb[]
  states?: readonly (StateName | 'idle')[]
  reactions?: readonly ReactionName[]
  gestures?: readonly Gesture[]
  emotions?: readonly EmotionName[]
  effects?: readonly string[]
  /** commands and cues from the model per window; default 60 per 10 s. `stop` is free. */
  rate?: { max: number; seconds: number }
  /** characters in one `say`; default 400 */
  maxSpeech?: number
  /** characters spoken from one live line; default 2000 */
  maxStream?: number
  /** lines waiting to be spoken; default 8 */
  maxQueue?: number
  /** seconds one `wait` may last; default 10 */
  maxWait?: number
}

export type Status = 'done' | 'interrupted' | 'dropped' | 'rejected'

export interface Result {
  status: Status
  /** the command; absent when it could not be read */
  do?: Verb
  who?: string
  reason?: string
}

/** A command, or scenes `seq` one after another, or `all` together. */
export type Scene =
  /** `keep`: leave the face or gaze this step sets when the scene is over */
  | (Command & { keep?: boolean })
  | { seq: readonly Scene[] }
  | { all: readonly Scene[] }

export interface SceneResult extends Result {
  /** the steps that did not end `done` */
  problems: Result[]
}

export interface SceneHandle {
  stop(): void
  readonly done: Promise<SceneResult>
}

export interface LiveLine {
  /** Add streamed text. Returns the clean text it completes, ready to show. */
  push(chunk: string): string
  /** No more text. Returns what was being held back. */
  end(): string
  /** All the clean text so far. */
  readonly text: string
  /** Stop speaking this line. */
  stop(): void
  /** how the whole line ended; never rejects */
  readonly done: Promise<Result>
}

export interface Description {
  characters: {
    id: string
    about?: string
    state: StateName | 'idle'
    emotion: EmotionName
    speaking: boolean
    /** gestures this body cannot show */
    cannot?: string[]
  }[]
  paused: boolean
  linesWaiting: number
  can: Record<string, readonly string[]>
  recent: Result[]
}

export interface DirectorOptions {
  /** by the name the model uses; the first is the default */
  cast: Record<string, CastMember>
  limits?: Limits
  /** extra things to look at, as gaze values (-1..1) */
  targets?: Record<string, { x: number; y: number }>
  /** scenes a model may start by name */
  scenes?: Record<string, Scene>
  /** every result as it happens, cues and scene steps included */
  onResult?(result: Result): void
  /** milliseconds, for the rate limit; default `Date.now` */
  now?(): number
}

interface Member extends CastMember {
  id: string
  show: Performer
  ours: boolean
  at: number
  /** what emote and look last asked for */
  face: Partial<Pick<ActorFrame, 'emotion' | 'intensity' | 'gaze'>>
  /** the scene that last set the face or the gaze, and will give it back */
  by: { emotion?: SceneRun; gaze?: SceneRun; heading?: SceneRun }
  /** the state to return to once speech is over */
  before?: StateName | 'idle'
  turned: boolean
  /** which way it faced before the first `turnTo`, for `stop` */
  home?: Heading
}

/** A command under way. `cancel` settles it. */
interface Task {
  done: Promise<Result>
  cancel(reason: string): void
}

type Channel = 'emotion' | 'gaze' | 'heading'
type Face = Member['face'] & { yaw?: number; browRaise?: number; heading?: Heading }

/** What one playing scene has to give back. */
interface SceneRun {
  taken: { m: Member; channel: Channel; face: Face; own: Member['face']; turned: boolean; by?: SceneRun }[]
}

/** `brk` marks the end of a sentence in a live line. */
type Part = { text: string } | { cue: Command; who: string } | { who: string } | { brk: true }

/** A cue inside a line spoken whole: how many letters come before it. */
interface Mark { letters: number; cue: Command }

/** One `say` or live stream in the queue of the one voice. */
interface Line {
  who: string
  parts: Part[]
  /** the scene this line belongs to, and whether its cues are to stay */
  run?: SceneRun
  keep?: boolean
  /** stop waiting for the next cue of a whole line */
  uncue?: () => void
  closed: boolean
  over: boolean
  speech?: SpeechHandle
  /** a `wait` cue being waited for */
  wait?: Task
  /** bumped to disown a voice that is still loading */
  turn: number
  busy: boolean
  unwatch?: () => void
  settle(status: Status, reason?: string): void
}

interface Timer {
  left: number
  since: number
  id?: ReturnType<typeof setTimeout>
  fire(): void
}

const RESERVED = ['child', 'left', 'right', 'up', 'down']
const LOOK: [string, { x: number; y: number }][] = [
  ['child', { x: 0, y: 0 }], ['left', { x: -0.8, y: 0 }], ['right', { x: 0.8, y: 0 }],
  ['up', { x: 0, y: -0.7 }], ['down', { x: 0, y: 0.7 }],
]
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/
const ARGS = ['who', 'text', 'state', 'reaction', 'size', 'gesture', 'emotion', 'intensity', 'at', 'heading', 'effect', 'seconds', 'name']
const MAX_ARGS = 10_000
const MAX_CLEAN = 20_000
const MAX_CUES = 40
const MAX_SCENE = 100
const MAX_DEPTH = 6
/** seconds of silence after which an unfinished stream is taken to have ended */
const STREAM_IDLE = 60
/** seconds after which a movement that never reported back is given up on */
const PATIENCE = { react: 15, gesture: 10, effect: 30 }

const clampGaze = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(-1, n)) : 0)
const letters = (s: string): number => s.match(/[\p{L}\p{N}]/gu)?.length ?? 0
const speakable = (s: string): boolean => /[\p{L}\p{N}]/u.test(s)

/** Word timings from an app's voice, without anything that could not be one. */
function timings(words: unknown): WordTiming[] {
  if (!Array.isArray(words)) return []
  return (words as WordTiming[]).slice(0, 2000).filter((w) =>
    typeof w?.word === 'string' && Number.isFinite(w.start) && Number.isFinite(w.end))
}

/**
 * When to fire a cue that has `before` of the line's `total` letters ahead of
 * it: the start of the word nearest that point, or the end of the last one.
 * Letters rather than words are counted, as a service may split words its own way.
 */
function wordTime(words: readonly WordTiming[], before: number, total: number): number {
  const sizes = words.map((w) => letters(w.word))
  const target = (before / Math.max(1, total)) * sizes.reduce((a, b) => a + b, 0)
  let seen = 0
  let best = 0
  let nearest = Infinity
  for (let i = 0; i <= words.length; i++) {
    const off = Math.abs(seen - target)
    if (off < nearest) {
      nearest = off
      best = i
    }
    seen += sizes[i] ?? 0
  }
  return best < words.length ? words[best]!.start : words[words.length - 1]!.end
}

const positive = (n: number | undefined, fallback: number): number =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : fallback

export class Director {
  private members = new Map<string, Member>()
  private targets = new Map(LOOK)
  private scenes: Map<string, Scene>
  private rules: ParseRules
  private opts: DirectorOptions
  private max: Required<Pick<Limits, 'maxSpeech' | 'maxStream' | 'maxQueue' | 'maxWait' | 'rate'>>
  private lines: Line[] = []
  private current: Line | null = null
  private tasks = new Set<Task>()
  private running = new Set<() => void>()
  private timers = new Set<Timer>()
  private resumers: (() => void)[] = []
  private stamps: number[] = []
  private recent: Result[] = []
  private held = false
  /** a scene started by the `scene` command is playing */
  private telling = false
  private halting = false
  private dead = false

  constructor(opts: DirectorOptions) {
    this.opts = opts
    const ids = Object.keys(opts.cast)
    if (!ids.length) throw new TypeError('a director needs at least one character')
    for (const id of ids) {
      if (!ID.test(id) || RESERVED.includes(id)) throw new TypeError(`unusable character name ${quote(id)}`)
    }
    ids.forEach((id, i) => {
      const m = opts.cast[id]!
      this.members.set(id, {
        ...m, id, at: m.place ?? i,
        effects: m.effects ?? builtIn(m.actor), face: {}, by: {}, turned: false,
        ours: !m.performer, show: m.performer ?? new Performer(m.actor),
      })
    })
    for (const [name, at] of Object.entries(opts.targets ?? {})) {
      if (ID.test(name) && !ids.includes(name)) this.targets.set(name, { x: clampGaze(at?.x), y: clampGaze(at?.y) })
    }
    this.scenes = new Map(Object.entries(opts.scenes ?? {}).filter(([n]) => ID.test(n)))
    const l = opts.limits ?? {}
    this.max = {
      maxSpeech: positive(l.maxSpeech, 400),
      maxStream: positive(l.maxStream, 2000),
      maxQueue: positive(l.maxQueue, 8),
      maxWait: positive(l.maxWait, 10),
      rate: l.rate ?? { max: 60, seconds: 10 },
    }
    // Filtered from the library's lists, so an app's list cannot add a name.
    const allow = <T extends string>(all: readonly T[], only?: readonly string[]) =>
      (only ? all.filter((x) => only.includes(x)) : [...all])
    const effects = [...new Set([...this.members.values()].flatMap((m) => [...(m.effects ? m.effects.names : [])]))]
    const vocabulary: Vocabulary = {
      who: ids,
      state: allow(ALL.state, l.states),
      reaction: allow(ALL.reaction, l.reactions),
      size: ALL.size,
      gesture: allow(ALL.gesture, l.gestures),
      emotion: allow(ALL.emotion, l.emotions),
      at: [...this.targets.keys(), ...(ids.length > 1 ? ids : [])],
      heading: [...this.members.values()].some((m) => m.actor.turnTo) ? ALL.heading : [],
      effect: allow(effects, l.effects),
      scene: [...this.scenes.keys()],
    }
    this.rules = {
      verbs: new Set(allow(VERBS, l.commands)),
      vocabulary,
      // Room for cues on top of the spoken limit.
      maxText: this.max.maxSpeech + MAX_CUES * 16,
      maxWait: this.max.maxWait,
    }
  }

  get paused(): boolean {
    return this.held
  }

  /** The tools to hand a model, in its provider's shape. */
  tools<F extends ToolFormat = 'json-schema'>(format?: F, opts?: ToolOptions): ToolFormats[F] {
    return buildTools(this.rules, (format ?? 'json-schema') as F, opts)
  }

  /** The names commands may use here. */
  get vocabulary(): Readonly<Vocabulary> {
    return this.rules.vocabulary
  }

  /** The commands the app allows. */
  get verbs(): Verb[] {
    return VERBS.filter((v) => this.rules.verbs.has(v))
  }

  get cast(): { id: string; about?: string }[] {
    return [...this.members.values()].map((m) => ({ id: m.id, ...(m.about ? { about: m.about } : {}) }))
  }

  /** Run one command from the model. Resolves when it has ended; never rejects. */
  run(command: unknown): Promise<Result> {
    return this.start(command, true).done
  }

  /** Run a tool call: `name` as defined by {@link tools}, `args` as an object or a JSON string. */
  callTool(name: unknown, args: unknown): Promise<Result> {
    const refuse = (reason: string) => Promise.resolve(this.note({ status: 'rejected', reason }))
    if (typeof name !== 'string' || !name.startsWith(TOOL_PREFIX)) return refuse(`unknown tool ${quote(name)}`)
    let input = args ?? {}
    if (typeof input === 'string') {
      if (input.length > MAX_ARGS) return refuse('arguments are too long')
      try {
        input = JSON.parse(input || '{}')
      } catch {
        return refuse('arguments are not valid JSON')
      }
    }
    if (typeof input !== 'object' || input === null || Array.isArray(input)) return refuse('arguments must be an object')
    const command: Record<string, unknown> = {}
    for (const key of ARGS) command[key] = own(input as object, key)
    command.do = name.slice(TOOL_PREFIX.length)
    return this.run(command)
  }

  /** Speak text that is still being written, acting on its cues. */
  live(options: { who?: string } = {}): LiveLine {
    const who = options.who ?? this.first
    const refusal = this.dead ? 'the director is gone'
      : !this.rules.verbs.has('say') ? 'the app does not allow "say"'
        : !this.members.has(who) ? `unknown character ${quote(who)}`
          : !this.spend() ? 'too many commands; slow down' : ''
    const { line, task } = this.newLine(who)
    if (refusal) line.settle('rejected', refusal)
    else this.enqueue(line)

    const parser = new CueParser()
    const state = { speaker: who, cues: 0 }
    let clean = ''
    let buffer = ''
    let spoken = 0
    let over = false
    let quietFor: (() => void) | undefined

    const say = (text: string) => {
      if (!text.trim() || spoken > this.max.maxStream) return
      spoken += text.trim().length
      if (spoken > this.max.maxStream) {
        this.note({ status: 'rejected', do: 'say', who, reason: `too much text (limit ${this.max.maxStream} characters)` })
      } else line.parts.push({ text })
    }
    // Speak whole sentences as they arrive rather than waiting for the end.
    const flush = (all: boolean) => {
      for (;;) {
        const end = /[.!?\u2026\u061f\u3002]+["')\u00bb\u201d\u2019]*\s|\n/.exec(buffer)
        let cut = end ? end.index + end[0].length : -1
        if (cut < 0 && buffer.length > 200) cut = buffer.lastIndexOf(' ', 200) + 1 || 200
        if (cut < 0) break
        say(buffer.slice(0, cut))
        line.parts.push({ brk: true })
        buffer = buffer.slice(cut)
      }
      if (all) {
        say(buffer)
        buffer = ''
      }
    }
    const feed = (tokens: CueToken[]): string => {
      let out = ''
      for (const t of tokens) {
        if (line.over) {
          if (t.type === 'text') out += t.text
        } else if (t.type === 'text') {
          out += t.text
          buffer += t.text
          flush(false)
        } else {
          flush(true)
          this.cue(t, line, state)
        }
      }
      clean += out
      this.pump()
      return out
    }

    const end = (): string => {
      if (over) return ''
      over = true
      quietFor?.()
      const out = feed(parser.end())
      flush(true)
      line.closed = true
      this.pump()
      return out
    }
    // A stream that dies without `end()` must not hold the one voice for good.
    const listen = () => {
      quietFor?.()
      if (!line.over) quietFor = this.after(STREAM_IDLE, end)
    }
    listen()
    void task.done.then(() => quietFor?.())

    return {
      push: (chunk) => {
        if (over || typeof chunk !== 'string') return ''
        listen()
        return feed(parser.push(chunk.slice(0, Math.max(0, MAX_CLEAN - clean.length))))
      },
      end,
      get text() {
        return clean
      },
      stop: () => {
        over = true
        quietFor?.()
        task.cancel('stopped')
      },
      done: task.done,
    }
  }

  /** Run a scene written by the app. Its steps obey the allow lists but not the rate limit. */
  play(scene: Scene): SceneHandle {
    let stopped = false
    let count = 0
    const tasks = new Set<Task>()
    const problems: Result[] = []
    const run: SceneRun = { taken: [] }
    const fits = (node: unknown, depth: number): boolean => {
      if (++count > MAX_SCENE || depth > MAX_DEPTH || typeof node !== 'object' || node === null) return false
      const list = own(node, 'seq') ?? own(node, 'all')
      if (list === undefined) return true
      return Array.isArray(list) && list.every((n) => fits(n, depth + 1))
    }
    const stop = () => {
      stopped = true
      for (const t of [...tasks]) t.cancel('the scene was stopped')
      this.giveBack(run)
      for (const r of this.resumers.splice(0)) r()
    }
    const step = async (node: Scene): Promise<void> => {
      if (stopped) return
      if ('seq' in node) {
        for (const n of node.seq) await step(n)
      } else if ('all' in node) {
        await Promise.all(node.all.map(step))
      } else {
        while (this.held && !stopped) await new Promise<void>((r) => this.resumers.push(r))
        if (stopped) return
        const task: Task = own(node, 'do') === 'scene'
          ? this.refused('scene', 'a scene cannot start a scene')
          : this.start(node, false, run, own(node, 'keep') === true)
        tasks.add(task)
        const result = await task.done
        tasks.delete(task)
        if (result.status !== 'done') problems.push(result)
      }
    }
    const end = (status: Status, reason?: string): SceneResult =>
      ({ status, do: 'scene', ...(reason ? { reason } : {}), problems })
    if (this.dead || !fits(scene, 0)) {
      const reason = this.dead ? 'the director is gone' : 'not a scene, or too large'
      return { stop() {}, done: Promise.resolve(end('rejected', reason)) }
    }
    this.running.add(stop)
    const done = step(scene).then(
      () => end(stopped ? 'interrupted' : 'done', stopped ? 'the scene was stopped' : undefined),
      () => end('rejected', 'the scene could not run'),
    ).then((r) => {
      this.giveBack(run)
      this.running.delete(stop)
      return r
    })
    return { stop, done }
  }

  /** Freeze the whole stage: characters, speech, waits and scenes. Pause your own audio too. */
  pause(): void {
    if (this.held || this.dead) return
    this.held = true
    for (const m of this.members.values()) m.show.pause()
    for (const t of this.timers) {
      clearTimeout(t.id)
      t.left = Math.max(0, t.left - (Date.now() - t.since))
    }
  }

  resume(): void {
    if (!this.held) return
    this.held = false
    for (const m of this.members.values()) m.show.resume()
    for (const t of this.timers) this.arm(t)
    for (const r of this.resumers.splice(0)) r()
    this.pump()
  }

  /**
   * Cancel every scene, line, wait and effect, and bring every character to
   * rest: speech and movement end, the face and gaze go back to neutral.
   */
  stop(): void {
    if (this.halting || this.dead) return
    this.halting = true
    // Scenes first: nothing a movement calls as it ends may carry one on.
    for (const s of [...this.running]) s()
    // Last first, so that ending one line does not start the next.
    for (const t of [...this.tasks].reverse()) t.cancel('stopped')
    for (const m of this.members.values()) {
      m.before = undefined
      m.face = {}
      m.by = {}
      m.turned = false
      m.show.stop()
      const { emotion, intensity, gaze, browRaise, yaw } = defaultFrame(m.id)
      m.show.setFace({ emotion, intensity, gaze, browRaise, yaw })
      // The performer does not know about headings.
      if (m.home) m.actor.turnTo?.(m.home)
      m.home = undefined
    }
    this.halting = false
    this.pump()
  }

  /** The state of the stage and what can be asked of it, small enough for a prompt. */
  describe(): Description {
    const v = this.rules.vocabulary
    const speaking = this.current?.speech ? this.current.who : ''
    return {
      characters: [...this.members.values()].map((m) => {
        const cannot = m.actor.planFor ? v.gesture.filter((g) => m.actor.planFor!(g as Gesture) === null) : []
        return {
          id: m.id,
          ...(m.about ? { about: m.about } : {}),
          state: m.show.state,
          emotion: m.actor.goal?.emotion ?? 'neutral',
          ...(m.actor.heading && m.actor.heading !== 'front' ? { heading: m.actor.heading } : {}),
          speaking: m.id === speaking,
          ...(cannot.length ? { cannot } : {}),
        }
      }),
      paused: this.held,
      linesWaiting: this.lines.length,
      can: {
        commands: this.verbs,
        states: v.state, reactions: v.reaction, gestures: v.gesture,
        emotions: v.emotion, lookAt: v.at, headings: v.heading, effects: v.effect, scenes: v.scene,
      },
      recent: this.recent.slice(),
    }
  }

  destroy(): void {
    if (this.dead) return
    this.stop()
    if (this.held) this.resume()
    this.dead = true
    for (const m of this.members.values()) if (m.ours) m.show.destroy()
  }

  // ------------------------------------------------------------ internals ---

  private get first(): string {
    return this.members.keys().next().value as string
  }

  private spend(): boolean {
    const now = (this.opts.now ?? Date.now)()
    const { max, seconds } = this.max.rate
    while (this.stamps.length && now - this.stamps[0]! >= seconds * 1000) this.stamps.shift()
    if (this.stamps.length >= max) return false
    this.stamps.push(now)
    return true
  }

  private note(result: Result): Result {
    this.recent.push(result)
    if (this.recent.length > 5) this.recent.shift()
    // Later, so the app's code never runs inside a character's own callbacks.
    queueMicrotask(() => {
      try {
        this.opts.onResult?.(result)
      } catch (e) {
        console.error(e)
      }
    })
    return result
  }

  private task(verb: Verb, who: string | undefined, begin: (settle: (s: Status, reason?: string) => void) => void | (() => void)): Task {
    let resolve!: (r: Result) => void
    let undo: void | (() => void)
    let over = false
    const settle = (status: Status, reason?: string): void => {
      if (over) return
      over = true
      this.tasks.delete(task)
      resolve(this.note({ status, do: verb, ...(who ? { who } : {}), ...(reason ? { reason } : {}) }))
    }
    const task: Task = {
      done: new Promise<Result>((r) => { resolve = r }),
      cancel: (reason) => {
        if (over) return
        settle('interrupted', reason)
        undo?.()
      },
    }
    this.tasks.add(task)
    try {
      undo = begin(settle)
    } catch {
      settle('dropped', 'the character could not do it')
    }
    return task
  }

  private refused(verb: Verb | undefined, reason: string): Task {
    const result = this.note({ status: 'rejected', ...(verb ? { do: verb } : {}), reason })
    return { done: Promise.resolve(result), cancel() {} }
  }

  private start(input: unknown, fromModel: boolean, run?: SceneRun, keep?: boolean): Task {
    const verb = typeof input === 'object' && input !== null ? own(input, 'do') : undefined
    const known = VERBS.includes(verb as Verb) ? (verb as Verb) : undefined
    if (this.dead) return this.refused(known, 'the director is gone')
    if (fromModel && verb !== 'stop' && !this.spend()) return this.refused(known, 'too many commands; slow down')
    const parsed = parseCommand(input, this.rules)
    if (!parsed.ok) return this.refused(known, parsed.reason)
    return this.execute(parsed.command, run, keep)
  }

  /** `c` has been through {@link parseCommand}. */
  private execute(c: Command, run?: SceneRun, keep?: boolean): Task {
    if (c.do === 'stop') {
      this.stop()
      return this.task(c.do, undefined, (settle) => settle('done'))
    }
    if (c.do === 'wait') return this.task(c.do, undefined, (settle) => this.after(c.seconds, () => settle('done')))
    if (c.do === 'scene') {
      // One at a time, or a model could pile them up faster than they play.
      if (this.telling) return this.refused(c.do, 'a scene is already playing')
      return this.task(c.do, undefined, (settle) => {
        this.telling = true
        const over = () => { this.telling = false }
        const scene = this.play(this.scenes.get(c.name)!)
        void scene.done.then((r) => {
          if (r.status !== 'interrupted') over()
          settle(r.status, r.reason)
        })
        return () => {
          over()
          scene.stop()
        }
      })
    }
    const who = c.who ?? this.first
    const m = this.members.get(who)!
    if (c.do === 'say') return this.say(c.text, who, run, keep)
    return this.task(c.do, who, (settle) => {
      switch (c.do) {
        case 'state':
          m.before = undefined
          m.show.setState(c.state)
          return settle('done')
        case 'emote':
          this.wear(m, 'emotion', { emotion: c.emotion, intensity: c.intensity ?? 0.8 }, run, keep)
          return settle('done')
        case 'look':
          this.look(m, c.at, run, keep)
          return settle('done')
        case 'turnTo':
          if (!m.actor.turnTo) return settle('rejected', `${who} cannot turn`)
          this.turnBody(m, c.heading, run, keep)
          return settle('done')
        case 'react': {
          const end = this.watched(m, PATIENCE.react, settle)
          m.show.react(c.reaction, {
            size: c.size,
            // Deferred: nothing here may throw into, or call back into, the performer.
            onEnd: (how) => queueMicrotask(() => {
              end.settle(how, how === 'done' ? undefined
                : how === 'interrupted' ? 'something else took its place' : 'another reaction or movement came first')
              if (!this.dead && m.show.state === 'speaking') this.reface(m)
            }),
          })
          return end.clear
        }
        case 'gesture': {
          if (m.actor.planFor?.(c.gesture) === null) return settle('rejected', `${who} has nothing to move for "${c.gesture}"`)
          const end = this.watched(m, PATIENCE.gesture, settle)
          m.show.playGesture(c.gesture, {
            onEnd: (how) => queueMicrotask(() => {
              if (how === 'done') end.settle('done')
              else if (how === 'interrupted') end.settle('interrupted', 'another movement took its place')
              else if (how === 'blocked') end.settle('dropped', 'not possible while doing that')
              else end.settle('dropped', 'nothing to show (reduced motion, or not on screen)')
            }),
          })
          return end.clear
        }
        case 'effect': {
          if (!m.effects || !m.effects.names.includes(c.effect)) return settle('rejected', `${who} has no effect "${c.effect}"`)
          const playing = m.effects.play(c.effect)
          const end = this.watched(m, PATIENCE.effect, settle, () => playing.stop())
          void playing.done.then(
            (how) => (how === 'done' ? end.settle('done')
              : how === 'skipped' ? end.settle('dropped', 'the effect was not shown')
                : end.settle('interrupted', 'the effect was cut short')),
            () => end.settle('dropped', 'the effect failed'),
          )
          return () => {
            end.clear()
            playing.stop()
          }
        }
      }
    })
  }

  /** `settle`, with a limit on how long a character may take to report back. */
  private watched(m: Member, seconds: number, settle: (s: Status, reason?: string) => void, giveUp?: () => void) {
    let clear: () => void
    const wait = () => {
      clear = this.after(seconds, () => {
        // Paused behind the director's back: it has not had its time.
        if (m.show.paused) return wait()
        settle('dropped', 'the character did not report back')
        giveUp?.()
      })
    }
    wait()
    return {
      settle: (s: Status, reason?: string) => {
        clear()
        settle(s, reason)
      },
      clear: () => clear(),
    }
  }

  /** Keep the face that was asked for over the speaking state's own. */
  private reface(m: Member): void {
    if (Object.keys(m.face).length) m.actor.apply(m.face)
  }

  /** Change the face or the gaze, noting what a scene will have to give back. */
  private wear(m: Member, channel: Channel, face: Face, run?: SceneRun, keep?: boolean): void {
    if (run && !keep && m.by[channel] !== run) {
      const was = m.show.face
      run.taken.push({
        m, channel, by: m.by[channel], own: { ...m.face }, turned: m.turned,
        face: channel === 'gaze'
          ? { gaze: { ...was.gaze }, yaw: was.yaw }
          : { emotion: was.emotion, intensity: was.intensity },
      })
    }
    m.by[channel] = keep ? undefined : run
    const { yaw, ...kept } = face
    Object.assign(m.face, kept)
    m.show.setFace(face)
  }

  private turnBody(m: Member, heading: Heading, run?: SceneRun, keep?: boolean): void {
    const was = m.actor.heading ?? 'front'
    if (run && !keep && m.by.heading !== run) {
      run.taken.push({ m, channel: 'heading', by: m.by.heading, own: {}, turned: m.turned, face: { heading: was } })
    }
    m.by.heading = keep ? undefined : run
    m.home ??= was
    m.actor.turnTo!(heading)
  }

  /** Undo what a scene changed, unless something after it has changed it again. */
  private giveBack(run: SceneRun): void {
    for (const t of run.taken.splice(0).reverse()) {
      if (t.m.by[t.channel] !== run) continue
      t.m.by[t.channel] = t.by
      if (t.channel === 'heading') {
        t.m.actor.turnTo!(t.face.heading!)
        continue
      }
      if (t.channel === 'gaze') {
        t.m.turned = t.turned
        if (t.own.gaze) t.m.face.gaze = t.own.gaze
        else delete t.m.face.gaze
      } else if (t.own.emotion) Object.assign(t.m.face, { emotion: t.own.emotion, intensity: t.own.intensity })
      else {
        delete t.m.face.emotion
        delete t.m.face.intensity
      }
      t.m.show.setFace(t.face)
    }
  }

  private look(m: Member, at: string, run?: SceneRun, keep?: boolean): void {
    const mirror = m.actor.goal?.facing === 'left' ? -1 : 1
    const other = at === m.id ? undefined : this.members.get(at)
    let gaze = this.targets.get(at) ?? { x: 0, y: 0 }
    let turn = 0
    if (other) {
      const side = Math.sign(other.at - m.at)
      gaze = { x: 0.6 * side, y: 0 }
      turn = 0.15 * side
    }
    // Gaze is in the art's own space, which a left-facing character mirrors.
    const seen = { x: gaze.x * mirror, y: gaze.y }
    this.wear(m, 'gaze', turn || m.turned ? { gaze: seen, yaw: turn * mirror + 0 } : { gaze: seen }, run, keep)
    m.turned = turn !== 0
  }

  /** One cue of a line: a change of speaker, or a command queued where it stood. */
  private cue(t: CueToken, line: Line, state: { speaker: string; cues: number }): void {
    if (t.type === 'text') return
    const refuse = (reason: string, verb?: Verb) => {
      this.note({ status: 'rejected', ...(verb ? { do: verb } : {}), who: state.speaker, reason })
    }
    if (++state.cues > MAX_CUES) {
      if (state.cues === MAX_CUES + 1) refuse('too many cues in one line')
      return
    }
    if (t.type === 'broken') return refuse(`${t.why}: ${quote(t.body)}`)
    const made = cueCommand(t.body, this.rules.vocabulary)
    if (!made) return refuse(`unknown cue ${quote(t.body)}`)
    if ('speaker' in made) {
      const name = made.speaker as string
      if (!this.members.has(name)) return refuse(`unknown character ${quote(name)}`)
      state.speaker = name
      line.parts.push({ who: name })
      return
    }
    const verb = made.do as Verb
    const parsed = parseCommand(verb === 'wait' ? made : { ...made, who: state.speaker }, this.rules)
    if (!parsed.ok) return refuse(parsed.reason, verb)
    if (!this.spend()) return refuse('too many commands; slow down', verb)
    line.parts.push({ cue: parsed.command, who: state.speaker })
  }

  private say(text: string, who: string, run?: SceneRun, keep?: boolean): Task {
    const parser = new CueParser()
    const tokens = [...parser.push(text), ...parser.end()]
    const words = tokens.reduce((n, t) => n + (t.type === 'text' ? t.text.length : 0), 0)
    if (words > this.max.maxSpeech) return this.refused('say', `text is too long (limit ${this.max.maxSpeech} characters)`)
    const { line, task } = this.newLine(who)
    line.run = run
    line.keep = keep
    const state = { speaker: who, cues: 0 }
    for (const t of tokens) {
      if (t.type !== 'text') this.cue(t, line, state)
      else line.parts.push({ text: t.text })
    }
    line.closed = true
    if (!line.parts.some((p) => 'cue' in p || ('text' in p && speakable(p.text)))) line.settle('rejected', 'nothing to say')
    else this.enqueue(line)
    this.pump()
    return task
  }

  private newLine(who: string): { line: Line; task: Task } {
    let line!: Line
    const task = this.task('say', who, (settle) => {
      line = {
        who, parts: [], closed: false, over: false, turn: 0, busy: false,
        settle: (status, reason) => {
          line.over = true
          settle(status, reason)
        },
      }
      return () => this.drop(line)
    })
    return { line, task }
  }

  private enqueue(line: Line): void {
    const waiting = this.lines.length + (this.current ? 1 : 0)
    if (waiting > this.max.maxQueue) return line.settle('dropped', 'too many lines are waiting')
    this.lines.push(line)
  }

  /** Take a cancelled line out, wherever it is. */
  private drop(line: Line): void {
    line.over = true
    line.turn++
    line.parts = []
    const i = this.lines.indexOf(line)
    if (i >= 0) this.lines.splice(i, 1)
    if (this.current !== line) return
    this.current = null
    line.unwatch?.()
    line.uncue?.()
    line.wait?.cancel('stopped')
    line.speech?.stop()
    this.quiet(line.who)
    this.pump()
  }

  private finish(line: Line, status: Status, reason?: string): void {
    if (line.over) return
    this.current = null
    line.parts = []
    line.unwatch?.()
    line.uncue?.()
    this.quiet(line.who)
    line.settle(status, reason)
    this.pump()
  }

  /** The speaking state ends, unless the same character has more to say. */
  private quiet(who: string): void {
    const m = this.members.get(who)!
    if (m.before === undefined || this.lines[0]?.who === who) return
    if (m.show.state === 'speaking') {
      m.show.setState(m.before)
    }
    m.before = undefined
  }

  private pump(): void {
    if (this.held || this.halting || this.dead) return
    const line = (this.current ??= this.lines.shift() ?? null)
    if (!line || line.busy) return
    // `busy` while speaking or waiting, and against being entered twice.
    line.busy = true
    while (!line.over && !this.held) {
      if (this.members.get(line.who)!.wholeLine) {
        const whole = this.whole(line)
        // the rest of the sentence has not arrived
        if (whole === 'more') break
        if (whole) return this.utter(line, whole.text, whole.marks)
      }
      const part = line.parts.shift()
      if (!part) {
        line.busy = false
        if (line.closed) this.finish(line, 'done')
        return
      }
      if ('text' in part) {
        if (speakable(part.text)) return this.utter(line, part.text.trim())
        continue
      }
      if ('brk' in part) continue
      if (part.who !== line.who) {
        const was = line.who
        line.who = part.who
        this.quiet(was)
      }
      if (!('cue' in part)) continue
      const task = this.execute(part.cue, line.run, line.keep)
      if (part.cue.do === 'wait') {
        line.wait = task
        void task.done.then(() => {
          line.wait = undefined
          line.busy = false
          if (!line.over) this.pump()
        })
        return
      }
    }
    line.busy = false
  }

  /**
   * The next stretch of a line that can be spoken in one breath, with the cues
   * inside it, taken off the line. `'more'` if its end has not arrived, and
   * nothing if the line starts with something that is not speech.
   */
  private whole(line: Line): { text: string; marks: Mark[] } | 'more' | undefined {
    const stops = (p: Part) => 'brk' in p || (!('text' in p) && (!('cue' in p) || p.cue.do === 'wait'))
    let end = line.parts.findIndex(stops)
    if (end === 0) return
    if (end < 0) {
      if (!line.closed) return line.parts.length ? 'more' : undefined
      end = line.parts.length
    }
    if (!line.parts.slice(0, end).some((p) => 'text' in p && speakable(p.text))) return
    let text = ''
    const marks: Mark[] = []
    for (const p of line.parts.splice(0, end)) {
      if ('text' in p) text += p.text
      else if ('cue' in p) marks.push({ letters: letters(text), cue: p.cue })
    }
    return { text: text.replace(/\s+/g, ' ').trim(), marks }
  }

  /** Fire a whole line's cues as its audio reaches them. */
  private follow(line: Line, text: string, marks: Mark[], words: WordTiming[], options: SpeakOptions): void {
    if (!marks.length) return
    const total = letters(text)
    const { audio } = options
    // With no audio the clock is our own, which stops while paused.
    let at = 0
    const read = !audio ? () => at
      : 'context' in audio
        ? () => audio.context.currentTime - audio.startTime - (audio.context.outputLatency || 0)
        : () => audio.currentTime
    const due = (before: number): number => {
      if (words.length) return wordTime(words, before, total)
      const length = options.duration ?? (audio && !('context' in audio) ? audio.duration : undefined)
      if (length !== undefined && Number.isFinite(length)) return (before / total) * length
      return before * (options.perViseme ?? 85) / 1000
    }
    const turn = line.turn
    const next = (): void => {
      while (!line.over && line.turn === turn && marks.length) {
        const time = due(marks[0]!.letters)
        const wait = time - read()
        if (wait > 0.005) {
          line.uncue = this.after(audio ? Math.min(0.05, Math.max(0.01, wait)) : wait, () => {
            if (!audio) at = time
            next()
          })
          return
        }
        this.execute(marks.shift()!.cue, line.run, line.keep)
      }
    }
    next()
  }

  private utter(line: Line, text: string, marks: Mark[] = []): void {
    const m = this.members.get(line.who)!
    if (m.show.state !== 'speaking') {
      const now = m.show.state
      m.before = now === 'listening' || now === 'waiting' ? now : 'idle'
      m.show.setState('speaking')
      // The speaking state has a face of its own; keep the one that was asked for.
      this.reface(m)
    }
    const turn = ++line.turn
    const end = this.watched(m, 20 + text.length * 0.3, (_, reason) => {
      line.turn++
      line.speech?.stop()
      this.finish(line, 'dropped', reason)
    })
    line.unwatch = end.clear
    const speak = (voiced?: Voiced) => {
      if (line.over || line.turn !== turn) return
      const { words: given, ...options } = voiced ?? {}
      const words = timings(given)
      let speech: SpeechHandle
      try {
        speech = m.actor.speak(words.length ? cuesFromWords(words) : text, voiced ? options : undefined)
      } catch {
        return this.finish(line, 'dropped', 'speech failed')
      }
      line.speech = speech
      this.follow(line, text, marks, words, options)
      void speech.done.then((how) => {
        if (line.over || line.turn !== turn) return
        end.clear()
        line.uncue?.()
        line.speech = undefined
        // A voice that ran short still gets the cues it had not reached.
        if (how === 'done') for (const mark of marks.splice(0)) this.execute(mark.cue, line.run, line.keep)
        if (line.over) return
        line.busy = false
        if (how === 'done') this.pump()
        else if (how === 'interrupted') this.finish(line, 'interrupted', 'other speech took over')
        else this.finish(line, 'dropped', 'the voice stopped, or the character is not on screen')
      })
    }
    let voice: ReturnType<NonNullable<CastMember['voice']>>
    try {
      voice = m.voice?.(text)
    } catch {
      voice = undefined
    }
    if (voice && typeof (voice as Promise<unknown>).then === 'function') {
      void (voice as Promise<Voiced | undefined>).then(speak, () => speak())
    } else speak(voice as Voiced | undefined)
  }

  private after(seconds: number, fire: () => void): () => void {
    const timer: Timer = {
      left: seconds * 1000,
      since: Date.now(),
      fire: () => {
        this.timers.delete(timer)
        fire()
      },
    }
    this.timers.add(timer)
    if (!this.held) this.arm(timer)
    return () => {
      clearTimeout(timer.id)
      this.timers.delete(timer)
    }
  }

  private arm(t: Timer): void {
    t.since = Date.now()
    t.id = setTimeout(t.fire, t.left)
  }
}
