/**
 * The performance layer: looping states, graded reactions and idle variety,
 * over either renderer.
 *
 * ```ts
 * const show = new Performer(rig, { seed: 7 })   // rig or ThreeActor
 * show.setState('listening')
 * show.react('correct', { size: 'big' })
 * show.pause(); show.resume()
 * ```
 *
 * It owns no animation loop. The renderer's own clock ticks it and composes
 * what it returns with posture, breathing, gait and the motion engine, so soft
 * parts follow through for free and nothing drifts. Every change of clip is a
 * crossfade of weights, which is why nothing can jump: a loop wraps onto its
 * own first key, and a one-shot starts and ends at rest.
 *
 * Callbacks: the performer updates its own state completely, then calls out.
 * Each `onEnd` is called exactly once, one after another and never one inside
 * another, and may call anything here, `destroy()` included. A call made from
 * inside a callback takes effect at once; the `onEnd`s it causes run when that
 * callback returns. An exception from a callback is reported as an uncaught
 * error and stops nothing.
 */

import type { ActorFrame, CharacterSpec, Gesture, LayerName, PlayGestureOptions } from './types.js'
import type { Pose } from './timing.js'
import type { MotionTarget } from './motion.js'
import type { ArmKey } from './three/arms.js'
import { blinkStyle } from './micro.js'
import { isKnownGesture, type OnInvalidFrame, sanitizeFrame } from './validate.js'
import {
  STATES, FIDGETS, PERSONALITIES, DEFAULT_PERSONALITY, reactionClip, stateLoop,
  type Channel, type Clip, type Key, type Personality, type ReactionName, type ReactionSize, type StateName,
} from './clips.js'

/** What a renderer tells a pose source each tick. */
export interface PoseContext {
  spec: CharacterSpec
  has: (l: LayerName) => boolean
  reduced: boolean
  frame: ActorFrame
  /** whether this renderer was asked to blink at all */
  blink: boolean
  /** the renderer is speaking, or playing a gesture it was asked for */
  busy?: boolean
  /** 3D only: the pose that puts an arm where the key says */
  solveArm?: (arm: 'nearArm' | 'farArm', key: ArmKey) => Pose
}

/** Something that adds poses to a character on the renderer's clock. */
export interface PoseSource {
  tick(dt: number, ctx: PoseContext): Partial<Record<MotionTarget, Pose>>
  /**
   * Read after each tick. While a source is attached it owns the blink, so two
   * renderers with sources of one seed close their eyes at the same moments.
   */
  readonly eyesShut?: boolean
  /** 2D: arms to paint in front of the head for now */
  readonly front?: ReadonlySet<LayerName>
}

/** What a {@link Performer} needs from a renderer; `ActorRig`, `ActorModel` and `ThreeActor` all fit. */
export interface Performable {
  setPoseSource(source: PoseSource | null): void
  /** tick the source once without advancing time, and write the result */
  refreshPose(): void
  apply(frame: Partial<ActorFrame>): void
  playGesture(g: Gesture, opts?: PlayGestureOptions): void
  /** end every playing gesture, for {@link Performer.stop} */
  stopGesture?(): void
  /** stop the renderer's own clock: blinks, breathing, gestures, speech */
  pause?(): void
  resume?(): void
  readonly goal: ActorFrame | null
}

export interface PerformerOptions {
  /** idle variety and reactions are repeatable for one seed; default 1 */
  seed?: number
  /** idle variety; `false` for a character that only does what it is told */
  idle?: false | { second?: number; sleep?: number }
  personality?: Partial<Personality>
  /** let states and reactions set emotion, gaze and brows; default true */
  face?: boolean
  /** told of an unknown state, reaction or size, as a renderer is told of an unknown emotion */
  onInvalidFrame?: OnInvalidFrame
}

export type PerformEnd = 'done' | 'interrupted' | 'dropped'

export interface ReactOptions {
  size?: ReactionSize
  onEnd?: (how: PerformEnd) => void
}

type Kind = 'state' | 'accent' | 'react' | 'fidget'

interface Layer {
  kind: Kind
  name: string
  clip: Clip
  loop: boolean
  t: number
  /** 0..1, ramping toward 1, or toward 0 once `out` */
  fade: number
  fadeIn: number
  fadeOut: number
  out: boolean
  /** clip time per second of clock: 1 / tempo */
  rate: number
  rank: number
  onEnd?: (how: PerformEnd) => void
}

type Face = Partial<Pick<ActorFrame, 'emotion' | 'intensity' | 'gaze' | 'browRaise'>>

/** The app's own face, as {@link Performer.setFace} takes it and {@link Performer.face} gives it. */
export type AppFace = Pick<ActorFrame, 'emotion' | 'intensity' | 'gaze' | 'browRaise' | 'yaw'>

/** A gesture asked for and not yet reported. */
interface HeldGesture {
  g: Gesture
  opts: PlayGestureOptions
  wait: number
  running: boolean
  told: boolean
}

const FACE_KEYS = ['emotion', 'intensity', 'gaze', 'browRaise'] as const
/** What an app can change on an actor: any of it moving means the app did something. */
const APP_KEYS = [...FACE_KEYS, 'character', 'facing', 'locomotion', 'speed', 'yaw', 'viseme', 'mouthOpen', 'gesture'] as const

/** The performer an actor is listening to, so that only it lets the actor go. */
const owners = new WeakMap<Performable, Performer>()

/** The longest a layer takes to fade out after {@link Performer.stop}, s. */
const STOP_FADE = 0.2

/** Callbacks sent in one go before the rest wait a turn, so a chain that feeds itself cannot hang the page. */
const CHAIN = 100

/** Let an app's exception be seen without it cutting our own work short. */
function surface(error: unknown): void {
  const host = globalThis as { reportError?: (e: unknown) => void }
  if (typeof host.reportError === 'function') host.reportError(error)
  else setTimeout(() => { throw error }, 0)
}

function safely(call: () => void): void {
  try {
    call()
  } catch (error) {
    surface(error)
  }
}

const ownState = (name: unknown): boolean =>
  typeof name === 'string' && Object.prototype.hasOwnProperty.call(STATES, name)

const STATE_FACE: Record<StateName, Face> = {
  listening: { emotion: 'neutral', gaze: { x: 0, y: 0 }, browRaise: 0.6 },
  thinking: { emotion: 'thinking', intensity: 0.8, gaze: { x: 0, y: -0.35 }, browRaise: 0.3 },
  speaking: { emotion: 'neutral', gaze: { x: 0, y: 0 }, browRaise: 0.2 },
  waiting: { emotion: 'neutral', browRaise: 0 },
  sleeping: { emotion: 'sleepy', intensity: 1, gaze: { x: 0, y: 0.3 }, browRaise: 0 },
}

/** The faces of a reaction, each from a share of its length onwards. */
function reactionFaces(name: ReactionName, size: ReactionSize): [number, Face][] {
  const at = { x: 0, y: 0 }
  if (name === 'tryAgain') {
    // Attentive first, then "go on". Never a sad or a startled face.
    return [
      [0, { emotion: 'neutral', intensity: 0.7, gaze: at, browRaise: 0.8 }],
      [0.55, { emotion: 'encouraging', intensity: 0.8, gaze: at, browRaise: 0.6 }],
    ]
  }
  if (size === 'small') return [[0, { emotion: 'neutral', intensity: 1, gaze: at, browRaise: 0.8 }]]
  if (size === 'medium') return [[0, { emotion: 'happy', intensity: 0.9, gaze: at, browRaise: 0.4 }]]
  return [[0, { emotion: 'excited', intensity: 1, gaze: at, browRaise: 0.7 }]]
}

/** Higher wins. Feedback replaces other feedback; a big one is left to finish. */
const rankOf = (name: ReactionName, size: ReactionSize): number =>
  name === 'correct' && size === 'big' ? 2 : 1

/** A small, fast, seedable generator (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** How much of the stage a reaction holds: eased in and out, so a raised arm under it can travel. */
const envelope = (l: { t: number; clip: Clip }): number =>
  smooth(Math.min(l.t / 0.4, (l.clip.dur - l.t) / 0.42))
const smooth = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const CHANNELS = ['x', 'y', 'rot', 'rotY', 'rotX', 'z'] as const

function mix(a: Pose, b: Pose, t: number): Pose {
  const out: Pose = {}
  for (const c of CHANNELS) out[c] = (a[c] ?? 0) + ((b[c] ?? 0) - (a[c] ?? 0)) * t
  out.sx = (a.sx ?? 1) + ((b.sx ?? 1) - (a.sx ?? 1)) * t
  out.sy = (a.sy ?? 1) + ((b.sy ?? 1) - (a.sy ?? 1)) * t
  return out
}

/**
 * One track at clip time `u`. A loop wraps from its last key to its first; a
 * one-shot has rest at both ends whether or not it says so.
 */
export function sampleTrack(keys: readonly (Pose & { at: number })[], u: number, loop: boolean, snap = false): Pose {
  if (!keys.length) return {}
  const first = keys[0]!
  const last = keys[keys.length - 1]!
  let a: Pose & { at: number } = last
  let b: Pose & { at: number } = first
  let from = last.at - 1
  let to = first.at
  if (loop) {
    u = ((u % 1) + 1) % 1
    if (u >= last.at) { from = last.at; to = first.at + 1 }
  } else {
    u = Math.max(0, Math.min(1, u))
    if (u <= first.at) { a = { at: 0 }; from = 0 }
    if (u >= last.at) { a = last; b = { at: 1 }; from = last.at; to = 1 }
  }
  for (let i = 0; i < keys.length - 1; i++) {
    if (u >= keys[i]!.at && u < keys[i + 1]!.at) {
      a = keys[i]!
      b = keys[i + 1]!
      from = a.at
      to = b.at
    }
  }
  // Snapping: there in the first three quarters of the segment, then held.
  return mix(a, b, to - from <= 0 ? 1 : smooth(((u - from) / (to - from)) * (snap ? 1.3 : 1)))
}

const scale = (p: Pose, w: number, energy: number): Pose => {
  const out: Pose = {}
  for (const c of CHANNELS) out[c] = (p[c] ?? 0) * w * (c === 'x' || c === 'y' ? energy : 1)
  out.sx = 1 + ((p.sx ?? 1) - 1) * w * energy
  out.sy = 1 + ((p.sy ?? 1) - 1) * w * energy
  return out
}

const add = (out: Partial<Record<MotionTarget, Pose>>, t: MotionTarget, p: Pose): void => {
  const cur = out[t] ?? {}
  const next: Pose = {}
  for (const c of CHANNELS) next[c] = (cur[c] ?? 0) + (p[c] ?? 0)
  next.sx = (cur.sx ?? 1) * (p.sx ?? 1)
  next.sy = (cur.sy ?? 1) * (p.sy ?? 1)
  out[t] = next
}

/** Upward perk, limited for ears that stand close together. */
function perked(droop: number, ctx: PoseContext): number {
  return droop < 0 ? droop * (PERSONALITIES[ctx.spec.slug]?.perk ?? 1) : droop
}

/** An authored track as one pose track per rig target, for this body and renderer. */
function compile(channel: Channel, keys: Key[], ctx: PoseContext): [MotionTarget, (Pose & { at: number })[]][] {
  const three = !!ctx.solveArm
  if (channel === 'nearArm' || channel === 'farArm') {
    if (!ctx.has(channel)) return []
    const sign = channel === 'farArm' ? 1 : -1
    // A near arm that may not swing high (see `armReach`) keeps its size too.
    const reach = !three && channel === 'nearArm' ? ctx.spec.armReach : undefined
    const share = reach === undefined ? 1 : Math.min(1, reach / Math.max(reach, ...keys.map((key) => key.up ?? 0)))
    return [[channel, keys.map((key) => ({
      at: key.at,
      ...(three
        ? ctx.solveArm!(channel, key.arm ?? (key.up ? { out: Math.max(0, key.up) } : 'rest'))
        : reach !== undefined
          ? { rot: sign * ((key.up ?? 0) > 0 ? key.up! * share : (key.up ?? 0)), sx: 1, sy: 1, x: 0, y: key.y ?? 0 }
          : { rot: sign * (key.up ?? 0), sx: (key.grow ?? 1) * (key.wide ?? 1), sy: key.grow ?? 1, x: sign * (key.tuck ?? 0), y: key.y ?? 0 }),
    }))]]
  }
  if (channel === 'ears') {
    return ([['earL', -1], ['earR', 1]] as const)
      .filter(([l]) => ctx.has(l))
      .map(([l, s]) => [l, keys.map((key) => ({ at: key.at, rot: s * perked(key.droop ?? 0, ctx) + (key.twist ?? 0) }))])
  }
  // The drawing has no depth: rotY would squash it like a card flip and the
  // pitch and z are ignored anyway.
  const strip = (key: Key): Pose & { at: number } => {
    const { up: _u, arm: _a, droop: _d, twist: _t, grow: _g, wide: _w, tuck: _k, ...p } = key
    if (!three) { delete p.rotY; delete p.rotX; delete p.z }
    return p
  }
  if (channel === 'head') {
    // No neck: the whole body says it, more quietly.
    if (!ctx.has('head')) {
      return [['body', keys.map(strip).map((p) => ({ ...p, rot: (p.rot ?? 0) * 0.5, x: (p.x ?? 0) * 0.5, y: (p.y ?? 0) * 0.6, rotY: (p.rotY ?? 0) * 0.4, rotX: (p.rotX ?? 0) * 0.4 }))]]
    }
    // A character that cannot nod (a head tucked behind a shell) keeps it small.
    const tight = ctx.spec.gestureFallback?.includes('nod')
    return [['head', keys.map(strip).map((p) => (tight ? { ...p, x: 0, y: Math.min(0, (p.y ?? 0) * 0.3), rot: (p.rot ?? 0) * 0.5, rotX: (p.rotX ?? 0) * 0.4 } : p))]]
  }
  if (channel === 'torso') {
    if (!three) return []
    const poses = keys.map(strip)
    const legs = (['nearLeg', 'farLeg'] as const).filter((l) => ctx.has(l))
    // Legs hang from the torso: pitch them back so the feet stay put.
    return [
      ['torso', poses],
      ...legs.map((l): [MotionTarget, (Pose & { at: number })[]] => [l, poses.map((p) => ({ at: p.at, rotX: -(p.rotX ?? 0) }))]),
    ]
  }
  if (channel !== 'body' && !ctx.has(channel)) return []
  return [[channel, keys.map(strip)]]
}

export class Performer implements PoseSource {
  private actor: Performable
  private opts: PerformerOptions
  private rand: () => number
  private layers: Layer[] = []
  private compiled = new WeakMap<Clip, Map<string, [MotionTarget, (Pose & { at: number })[]][]>>()
  private current: StateName | 'idle' = 'idle'
  private queued: { name: ReactionName; size: ReactionSize; onEnd?: (how: PerformEnd) => void } | null = null
  private gesture: HeldGesture | null = null
  /** how deep in state changes we are; nothing calls out until it is 0 */
  private depth = 0
  private sending = false
  private outbox: (() => void)[] = []
  private faceDue = false
  private extraFace: Face | undefined
  private poseDue = false
  private stopDue = false
  /** bring the face up to date even though paused */
  private faceNow = false
  /** the actor's frame as the doze found it, to notice the app changing it */
  private worn: ActorFrame | null = null
  private stillSince = 0
  private stillLayer: Layer | null = null
  private held = false
  private idleFor = 0
  private nextFidget = 0
  private lastFidget = ''
  private dozing = false
  private reduced = false
  private stillTimer: ReturnType<typeof setTimeout> | null = null
  private baseFace: Face | null = null
  private slug = ''
  private dead = false
  private blinkRand: () => number
  private blinkIn: number
  private shutFor = 0
  private secondBlink = 0
  private phase = 0
  private shut = false
  private raised = new Set<LayerName>()

  constructor(actor: Performable, opts: PerformerOptions = {}) {
    this.actor = actor
    this.opts = opts
    this.rand = seeded(opts.seed ?? 1)
    this.nextFidget = this.gap()
    // Its own stream: idle choices differ by body, and blinks must not.
    this.blinkRand = seeded((opts.seed ?? 1) ^ 0x5bd1e995)
    this.blinkIn = 1 + this.blinkRand() * 3
    this.slug = actor.goal?.character ?? ''
    owners.set(actor, this)
    actor.setPoseSource(this)
  }

  get state(): StateName | 'idle' {
    return this.current
  }

  get paused(): boolean {
    return this.held
  }

  /** The reaction or fidget playing now, if any. */
  get playing(): string | null {
    return this.layers.find((l) => (l.kind === 'react' || l.kind === 'fidget') && !l.out)?.name ?? null
  }

  get eyesShut(): boolean {
    return this.shut
  }

  get front(): ReadonlySet<LayerName> {
    return this.raised
  }

  get dozingOff(): boolean {
    return this.dozing
  }

  get personality(): Personality {
    const slug = this.slug || this.actor.goal?.character || ''
    return { ...(PERSONALITIES[slug] ?? DEFAULT_PERSONALITY), ...this.opts.personality }
  }

  /** Enter a looping state, or `'idle'` to leave whichever is playing. */
  setState(name: StateName | 'idle'): void {
    this.change(() => {
      if (this.dead) return
      if (name !== 'idle' && !ownState(name)) {
        this.opts.onInvalidFrame?.({ channel: 'state', value: name, kept: this.current })
        return
      }
      this.wake()
      if (name === this.current) return
      const prev = this.current
      this.current = name
      for (const l of this.layers) if (l.kind === 'state' || l.kind === 'accent') l.out = true
      // No clock takes them away under reduced motion.
      if (this.reduced) this.layers = this.layers.filter((l) => !l.out)
      const p = this.personality
      if (prev !== 'idle' && !this.reduced) this.push('accent', `${prev}.exit`, STATES[prev].exit, false, 0.05, 0.2)
      if (name !== 'idle') {
        const s = STATES[name]
        const loop = stateLoop(name, this.slug)
        const fade = loop.fade ?? 1
        this.push('state', name, loop, true, s.fadeIn * p.tempo * fade, s.fadeOut * fade)
        if (!this.reduced && prev === 'idle') this.push('accent', `${name}.enter`, s.enter, false, 0.05, 0.2)
      }
      this.showFace()
      this.poseDue = true
    })
  }

  /** A one-shot answer to what just happened. */
  react(name: ReactionName, opts: ReactOptions = {}): void {
    this.change(() => {
      // As a destroyed renderer: nothing is called, so a chain ends here.
      if (this.dead) return
      const onEnd = opts.onEnd
      if (name !== 'correct' && name !== 'tryAgain') {
        this.opts.onInvalidFrame?.({ channel: 'reaction', value: name, kept: this.playing })
        this.tell(onEnd, 'dropped')
        return
      }
      let size = opts.size ?? 'medium'
      if (size !== 'small' && size !== 'medium' && size !== 'big') {
        this.opts.onInvalidFrame?.({ channel: 'size', value: size, kept: 'medium' })
        size = 'medium'
      }
      this.wake()
      const rank = rankOf(name, size)
      const busy = this.layers.find((l) => l.kind === 'react' && !l.out)
      if (busy) {
        const same = busy.name === `${name}.${size}`
        if (rank < busy.rank) return this.enqueue(name, size, onEnd)
        // A child hammering one button: let it finish rather than stutter.
        if (same && busy.t / busy.clip.dur < 0.6) return this.tell(onEnd, 'dropped')
        if (same) return this.enqueue(name, size, onEnd)
        this.end(busy, 'interrupted')
        // What waited behind the old one is older news than this.
        this.dropQueued()
      }
      this.start(name, size, onEnd)
    })
  }

  /** A library gesture, with the performance stepping out of its way first. */
  playGesture(g: Gesture, opts: PlayGestureOptions = {}): void {
    this.change(() => {
      if (this.dead) return
      // The renderer reports and skips a name it does not have; nothing steps aside for it.
      if (!isKnownGesture(g)) {
        this.post(() => this.actor.playGesture(g, opts))
        return
      }
      this.wake()
      for (const l of this.layers) if (l.kind === 'react' && !l.out) this.end(l, 'interrupted')
      this.dropQueued()
      this.clearStill()
      if (this.gesture) this.report(this.gesture, 'interrupted')
      const held: HeldGesture = { g, opts, wait: this.reduced ? 0 : 0.14, running: false, told: false }
      this.gesture = held
      if (this.reduced) this.post(() => this.runGesture(held))
      this.showFace()
    })
  }

  /**
   * Stop everything: the reaction, the gesture, what was queued, idle variety
   * and the state, leaving the character idle with the app's own face. Each
   * request still waiting is told once, `'interrupted'`, or `'dropped'` if it
   * never began. No exit accent plays, and speech carries on. A gesture asked
   * for from one of those callbacks plays: it came after the stop.
   */
  stop(): void {
    this.change(() => {
      if (this.dead) return
      this.idleFor = 0
      if (this.dozing) {
        this.keepAppFace()
        this.dozing = false
      }
      for (const l of this.layers) {
        if (l.kind === 'react' && !l.out) this.end(l, 'interrupted')
        l.out = true
        l.fadeOut = Math.min(l.fadeOut, STOP_FADE)
      }
      // No clock runs to fade them out.
      if (this.reduced || this.held) {
        this.layers = []
        this.duck = 1
      }
      this.current = 'idle'
      this.clearStill()
      this.dropQueued()
      if (this.gesture) {
        this.report(this.gesture, 'interrupted')
        this.gesture = null
      }
      this.extraFace = undefined
      this.stopDue = true
      this.poseDue = true
      this.faceNow = true
      this.showFace()
    })
  }

  /**
   * Set the app's own face. It shows now, and is what comes back after a
   * reaction or a state. Channels left out keep their value. Wakes from doze.
   */
  setFace(face: Partial<AppFace>): void {
    this.change(() => {
      if (this.dead) return
      this.wake()
      const given: Partial<AppFace> = {}
      for (const k of [...FACE_KEYS, 'yaw'] as const) {
        if (face[k] !== undefined && face[k] !== null) Object.assign(given, { [k]: face[k] })
      }
      if (given.gaze) given.gaze = { ...given.gaze }
      if (this.baseFace) {
        // What the renderer would refuse must not be kept for later.
        const { yaw: _, ...saved } = sanitizeFrame(given, { ...this.actor.goal!, ...this.baseFace })
        Object.assign(this.baseFace, saved)
      }
      safely(() => this.actor.apply(given))
    })
  }

  /** The app's own face, also while a state or a reaction is showing another. */
  get face(): AppFace {
    const goal = this.actor.goal
    const base: Face = this.baseFace ?? goal ?? {}
    return {
      emotion: base.emotion ?? 'neutral',
      intensity: base.intensity ?? 1,
      gaze: { ...(base.gaze ?? { x: 0, y: 0 }) },
      browRaise: base.browRaise ?? 0,
      yaw: goal?.yaw ?? 0,
    }
  }

  /**
   * Freeze the whole character where it is: loops and reactions, and through
   * the renderer its blinks, breathing, gestures and speech.
   */
  pause(): void {
    this.change(() => {
      if (this.held || this.dead) return
      this.held = true
      this.clearStill()
      safely(() => this.actor.pause?.())
    })
  }

  resume(): void {
    this.change(() => {
      if (!this.held) return
      this.held = false
      // This can report speech that ended meanwhile, and that may call back in.
      safely(() => this.actor.resume?.())
      if (this.dead || this.held) return
      if (this.reduced) this.holdStill()
      this.showFace()
      this.poseDue = true
    })
  }

  /** The child did something: idle variety starts over from the beginning. */
  wake(): void {
    this.change(() => {
      if (this.dead) return
      this.idleFor = 0
      this.nextFidget = this.gap()
      for (const l of this.layers) if (l.kind === 'fidget') l.out = true
      if (this.dozing) {
        this.keepAppFace()
        this.dozing = false
        for (const l of this.layers) if (l.name === 'doze') l.out = true
        if (!this.reduced) this.push('accent', 'sleeping.exit', STATES.sleeping.exit, false, 0.05, 0.2)
        this.showFace()
      }
    })
  }

  /** Detach and put the face back. */
  destroy(): void {
    this.change(() => {
      if (this.dead) return
      // Sent once this is taken down: what they ask of it is ignored.
      for (const l of this.layers) if (l.kind === 'react') this.end(l, 'interrupted')
      this.dropQueued()
      // A gesture still waiting its turn never reached the renderer, which
      // reports the running ones itself.
      if (this.gesture?.running === false) {
        this.report(this.gesture, 'interrupted')
        this.gesture = null
      }
      this.clearStill()
      const base = this.baseFace
      const owner = owners.get(this.actor)
      const wasHeld = this.held
      this.layers = []
      this.current = 'idle'
      this.dozing = false
      this.held = false
      this.baseFace = null
      this.faceDue = this.poseDue = false
      this.dead = true
      if (wasHeld && !(owner !== this && owner?.held)) safely(() => this.actor.resume?.())
      if (owner !== this && owner) {
        // Another performer has the actor now: it keeps it, and the app's own face.
        if (base) {
          if (owner.baseFace) owner.baseFace = base
          else safely(() => this.actor.apply(base))
        }
        return
      }
      owners.delete(this.actor)
      if (base) safely(() => this.actor.apply(base))
      safely(() => this.actor.setPoseSource(null))
    })
  }

  // ---------------------------------------------------------------- clock ---

  tick(dt: number, ctx: PoseContext): Partial<Record<MotionTarget, Pose>> {
    if (this.dead) return {}
    this.change(() => this.advance(this.held ? 0 : dt, ctx))
    // Posed after the callbacks, so it shows whatever they asked for.
    if (this.dead) return {}
    this.tickBlink(this.held ? 0 : dt, ctx)
    return this.reduced ? this.still(ctx) : this.compose(ctx)
  }

  private advance(dt: number, ctx: PoseContext): void {
    if (ctx.spec.slug !== this.slug) {
      this.slug = ctx.spec.slug
      this.compiled = new WeakMap()
      for (const l of this.layers) {
        if (l.kind === 'state' && l.name !== 'doze') l.clip = stateLoop(l.name as StateName, this.slug)
      }
    }
    if (ctx.reduced !== this.reduced) this.setReduced(ctx.reduced)
    if (this.reduced) return
    this.tickGesture(dt, ctx)
    this.tickIdle(dt, ctx)

    let ended = false
    for (const l of this.layers) {
      l.t += dt * (l.kind === 'state' || l.kind === 'accent' ? l.rate : 1)
      l.fade = l.out
        ? l.fade - dt / Math.max(0.01, l.fadeOut)
        : Math.min(1, l.fade + dt / Math.max(0.01, l.fadeIn))
      if (!l.loop && l.t >= l.clip.dur && !l.out) {
        this.end(l, 'done')
        l.fade = 0
        ended = true
      }
    }
    this.layers = this.layers.filter((l) => !(l.out && l.fade <= 0))
    if (ended) this.afterEnd()
    const react = this.layers.find((l) => l.kind === 'react' && !l.out)
    if (react && this.facePhase(react) !== this.phase) this.showFace()
  }

  /** A reaction carries across the switch, in either direction, and still ends once. */
  private setReduced(on: boolean): void {
    this.reduced = on
    if (on) {
      this.layers = this.layers.filter((l) => !l.out && (l.kind === 'react' || (l.kind === 'state' && l.name !== 'doze')))
      this.dozing = false
      if (!this.held) this.holdStill()
      const waiting = this.gesture
      if (waiting && !waiting.running) this.post(() => this.runGesture(waiting))
    } else this.clearStill()
    this.showFace()
  }

  // ------------------------------------------------------------ calling out ---

  /**
   * Every change of state goes through here. The face, the pose and the
   * callbacks wait until the outermost change is complete.
   */
  private change(update: () => void): void {
    this.depth++
    try {
      update()
    } finally {
      if (--this.depth === 0) this.callOut()
    }
  }

  private post(call: () => void): void {
    this.outbox.push(call)
  }

  private tell(onEnd: ((how: PerformEnd) => void) | undefined, how: PerformEnd): void {
    if (onEnd) this.post(() => onEnd(how))
  }

  private report(held: HeldGesture, how: Parameters<NonNullable<PlayGestureOptions['onEnd']>>[0]): void {
    if (held.told) return
    held.told = true
    const onEnd = held.opts.onEnd
    if (onEnd) this.post(() => onEnd(how))
  }

  private callOut(): void {
    // Before the callbacks, so that a gesture one of them asks for is not stopped.
    if (this.stopDue) {
      this.stopDue = false
      if (!this.dead) safely(() => this.actor.stopGesture?.())
    }
    if (this.faceDue) {
      this.faceDue = false
      const extra = this.extraFace
      this.extraFace = undefined
      safely(() => this.applyFace(extra))
    }
    if (this.poseDue) {
      this.poseDue = false
      if (!this.dead) safely(() => this.actor.refreshPose())
    }
    // Already sending further down the stack: it takes these in turn.
    if (this.sending) return
    this.sending = true
    for (let sent = 0; this.outbox.length; sent++) {
      if (sent === CHAIN) {
        setTimeout(() => this.change(() => {}), 0)
        break
      }
      safely(this.outbox.shift()!)
    }
    this.sending = false
  }

  private facePhase(l: Layer): number {
    const [name, size] = l.name.split('.') as [ReactionName, ReactionSize]
    const u = this.reduced ? 1 : l.t / l.clip.dur
    return reactionFaces(name, size).reduce((n, [at], i) => (u >= at ? i : n), 0)
  }

  private tickBlink(dt: number, ctx: PoseContext): void {
    const asleep = this.reduced
      ? this.current === 'sleeping' || this.dozing
      : this.layers.some((l) => (l.name === 'sleeping' || l.name === 'doze') && !l.out && l.fade > 0.55)
    // The quick acknowledgement closes its eyes at the bottom of the nod.
    const nod = this.layers.find((l) => l.name === 'correct.small' && !l.out)
    const u = nod && !this.reduced ? nod.t / nod.clip.dur : 0
    let blinking = false
    if (ctx.blink && !this.reduced) {
      const style = blinkStyle(ctx.frame.emotion)
      this.shutFor = Math.max(0, this.shutFor - dt)
      if (this.secondBlink > 0 && (this.secondBlink -= dt) <= 0) this.shutFor = style.dur
      this.blinkIn -= dt
      if (this.blinkIn <= 0) {
        this.shutFor = style.dur
        if (this.blinkRand() < style.doubleChance) this.secondBlink = style.dur * 2 + 0.09
        this.blinkIn = style.minGap + this.blinkRand() * (style.maxGap - style.minGap)
      }
      blinking = this.shutFor > 0
    }
    this.shut = asleep || (u > 0.32 && u < 0.62) || blinking
  }

  private compose(ctx: PoseContext): Partial<Record<MotionTarget, Pose>> {
    const out: Partial<Record<MotionTarget, Pose>> = {}
    const { energy, ease } = this.personality
    const wantFront = new Set<LayerName>()
    // A walk owns the limbs; a performance on top would fight it.
    const moving = ctx.frame.locomotion !== 'idle'
    // How much of each target the reactions are using, so loops can make room.
    const used = new Map<MotionTarget, number>()
    let busy = 0
    const weighed = this.layers.map((l) => {
      let w = smooth(l.fade)
      // A one-shot cut off mid-air fades; one playing through needs no ramp.
      if (l.kind === 'react') busy = Math.max(busy, w * envelope(l))
      return { l, w, tracks: this.tracks(l.clip, ctx) }
    })
    for (const { l, w, tracks } of weighed) {
      if (l.kind !== 'react') continue
      const env = w * envelope(l)
      for (const [target] of tracks) used.set(target, Math.max(used.get(target) ?? 0, env))
    }
    const gestureOn = this.gesture !== null || ctx.frame.gesture !== null
    for (const { l, w, tracks } of weighed) {
      const under = l.kind !== 'react'
      if (w > 0.3) for (const arm of l.clip.front ?? []) wantFront.add(arm)
      for (const [target, keys] of tracks) {
        if (moving && /Arm$|Leg$/.test(target)) continue
        let k = w
        // A loop hands a shared part over once, not twice, or a raised arm lurches.
        if (under) k *= (used.has(target) ? 1 - used.get(target)! : 1 - 0.6 * busy) * (gestureOn ? this.duck : 1)
        if (k <= 0) continue
        const u = l.t / l.clip.dur
        const angle = /Arm$|^ear|^tail/.test(target)
        add(out, target, scale(sampleTrack(keys, u, l.loop, ease === 'snap'), k, angle ? 1 : energy))
      }
    }
    this.raise(wantFront, out, gestureOn, ctx)
    return out
  }

  /** In front only once the arm is clear of hanging, so it never pops at rest. */
  private raise(want: Set<LayerName>, out: Partial<Record<MotionTarget, Pose>>, gestureOn: boolean, ctx: PoseContext): void {
    this.raised.clear()
    // Where a limb is held low for the face's sake (`armReach`), the other one
    // does not come in front of it either.
    if (gestureOn || ctx.spec.armReach !== undefined) return
    for (const arm of want) {
      if (Math.abs(out[arm as MotionTarget]?.rot ?? 0) > 32) this.raised.add(arm)
    }
  }

  private duck = 1

  private tickGesture(dt: number, ctx: PoseContext): void {
    const g = this.gesture
    if (g) {
      this.duck = Math.max(0, this.duck - dt / 0.12)
      if (!g.running) {
        g.wait -= dt
        if (g.wait <= 0) this.post(() => this.runGesture(g))
      }
    } else if (ctx.frame.gesture === null) {
      this.duck = Math.min(1, this.duck + dt / 0.25)
    }
  }

  private runGesture(held: HeldGesture): void {
    // Replaced or reported before its turn came.
    if (this.gesture !== held || held.running) return
    held.running = true
    this.actor.playGesture(held.g, {
      onEnd: (how) => this.change(() => {
        if (this.gesture === held) this.gesture = null
        this.report(held, how)
      }),
    })
  }

  private tickIdle(dt: number, ctx: PoseContext): void {
    const idle = this.opts.idle
    if (idle === false || dt <= 0) return
    // Speech, a gesture, walking, or a change to a dozing actor's frame.
    const app = !!ctx.busy || ctx.frame.gesture !== null || ctx.frame.locomotion !== 'idle' ||
      ctx.frame.viseme !== 'rest' || (this.dozing && this.appChanged())
    if (app && (this.idleFor > 0 || this.dozing)) this.wake()
    if (app || this.current !== 'idle' || this.gesture || this.layers.some((l) => l.kind === 'react')) return
    this.idleFor += dt
    if (this.dozing) return
    if (this.idleFor >= (idle?.sleep ?? 45)) {
      this.dozing = true
      this.worn = null
      this.push('state', 'doze', STATES.sleeping.loop, true, 2.5, 0.3)
      this.showFace()
      return
    }
    this.nextFidget -= dt
    if (this.nextFidget > 0 || this.layers.some((l) => l.kind === 'fidget')) return
    const second = this.idleFor >= (idle?.second ?? 15) && this.rand() < 0.6
    // Only what this body can show, and never the same one twice running.
    const pool = FIDGETS[second ? 2 : 1].filter((f) => f.name !== this.lastFidget && this.tracks(f.clip, ctx).length)
    const f = pool[Math.floor(this.rand() * pool.length)]
    this.nextFidget = this.gap()
    if (!f) return
    this.lastFidget = f.name
    const side = this.rand() < 0.5 ? -1 : 1
    const clip = side < 0 ? mirror(f.clip) : f.clip
    this.push('fidget', f.name, clip, false, 0.05, 0.2)
    if (f.gaze) this.showFace({ gaze: { x: f.gaze.x * side, y: f.gaze.y } })
  }

  // ------------------------------------------------------------ internals ---

  private appChanged(): boolean {
    const goal = this.actor.goal
    if (!goal) return false
    // Looked at from the tick after the doze began, once its face is on.
    if (!this.worn) {
      this.worn = { ...goal, gaze: { ...goal.gaze } }
      return false
    }
    const worn = this.worn
    return APP_KEYS.some((k) => JSON.stringify(goal[k]) !== JSON.stringify(worn[k]))
  }

  /** Face fields the app set during a doze are its own now, not to be undone. */
  private keepAppFace(): void {
    const goal = this.actor.goal
    const worn = this.worn
    this.worn = null
    if (!goal || !worn || !this.baseFace) return
    for (const k of FACE_KEYS) {
      if (JSON.stringify(goal[k]) !== JSON.stringify(worn[k])) Object.assign(this.baseFace, { [k]: goal[k] })
    }
  }

  private gap(): number {
    return 3 + this.rand() * 4
  }

  private push(kind: Kind, name: string, clip: Clip, loop: boolean, fadeIn: number, fadeOut: number, rank = 0, onEnd?: (how: PerformEnd) => void): void {
    const tempo = this.personality.tempo
    // Reactions, accents and fidgets take their tempo from their length.
    const stretched = kind === 'state' ? clip : this.stretch(clip, tempo)
    this.layers.push({ kind, name, clip: stretched, loop, t: 0, fade: 0, fadeIn, fadeOut, out: false, rate: kind === 'state' ? 1 / tempo : 1, rank, onEnd })
    // A one-shot starts at rest, so it needs no ramp of its own.
    if (!loop) this.layers[this.layers.length - 1]!.fade = 1
  }

  private stretched = new Map<Clip, Map<number, Clip>>()

  private stretch(clip: Clip, tempo: number): Clip {
    let by = this.stretched.get(clip)
    if (!by) this.stretched.set(clip, (by = new Map()))
    let c = by.get(tempo)
    if (!c) by.set(tempo, (c = { ...clip, dur: clip.dur * tempo }))
    return c
  }

  private tracks(clip: Clip, ctx: PoseContext): [MotionTarget, (Pose & { at: number })[]][] {
    let by = this.compiled.get(clip)
    if (!by) this.compiled.set(clip, (by = new Map()))
    const key = ctx.solveArm ? '3d' : '2d'
    let t = by.get(key)
    if (!t) {
      t = (Object.keys(clip.ch) as Channel[]).flatMap((c) => compile(c, clip.ch[c]!, ctx))
      by.set(key, t)
    }
    return t
  }

  private start(name: ReactionName, size: ReactionSize, onEnd?: (how: PerformEnd) => void): void {
    const clip = reactionClip(name, size, this.personality, this.slug)
    for (const l of this.layers) if (l.kind === 'fidget') l.out = true
    this.push('react', `${name}.${size}`, clip, false, 0.05, 0.18, rankOf(name, size), onEnd)
    this.showFace()
    if (this.held) return
    if (this.reduced) this.holdStill()
    this.poseDue = true
  }

  private end(l: Layer, how: PerformEnd): void {
    l.out = true
    const onEnd = l.onEnd
    l.onEnd = undefined
    this.tell(onEnd, how)
    if (this.reduced) this.layers = this.layers.filter((x) => x !== l)
  }

  private enqueue(name: ReactionName, size: ReactionSize, onEnd?: (how: PerformEnd) => void): void {
    this.dropQueued()
    this.queued = { name, size, onEnd }
  }

  private dropQueued(): void {
    const queued = this.queued
    this.queued = null
    this.tell(queued?.onEnd, 'dropped')
  }

  private afterEnd(): void {
    if (this.layers.some((l) => l.kind === 'react' && !l.out)) return
    const q = this.queued
    this.queued = null
    if (q) this.start(q.name, q.size, q.onEnd)
    else this.showFace()
  }

  /** Ask for the face to be brought up to date, once the state change is complete. */
  private showFace(extra?: Face): void {
    this.faceDue = true
    if (extra) this.extraFace = extra
  }

  /** The face for whatever is on top; the app's own face comes back when nothing is. */
  private applyFace(extra?: Face): void {
    // A paused character keeps its face; resume() shows the current one.
    const now = this.faceNow
    this.faceNow = false
    if (this.opts.face === false || this.dead || (this.held && !now)) return
    const react = this.layers.find((l) => l.kind === 'react' && !l.out)
    let want: Face | null = null
    if (react) {
      const [name, size] = react.name.split('.') as [ReactionName, ReactionSize]
      this.phase = this.facePhase(react)
      want = reactionFaces(name, size)[this.phase]![1]
    } else if (this.current !== 'idle') want = STATE_FACE[this.current]
    else if (this.dozing) want = STATE_FACE.sleeping
    else want = extra ?? null

    const goal = this.actor.goal
    if (want) {
      if (!this.baseFace && goal) {
        this.baseFace = { emotion: goal.emotion, intensity: goal.intensity, gaze: { ...goal.gaze }, browRaise: goal.browRaise }
      }
      this.actor.apply({ ...this.baseFace, ...want })
    } else if (this.baseFace) {
      const base = this.baseFace
      this.baseFace = null
      this.actor.apply(base)
    }
  }

  // --------------------------------------------------------- reduced motion ---

  /**
   * Reduced motion: nothing travels. A state holds the first pose of its loop
   * and a reaction holds one pose for its length, both set at once.
   */
  private still(ctx: PoseContext): Partial<Record<MotionTarget, Pose>> {
    const out: Partial<Record<MotionTarget, Pose>> = {}
    const react = this.layers.find((l) => l.kind === 'react' && !l.out)
    const top = react ?? this.layers.find((l) => l.kind === 'state' && !l.out)
    if (!top) return out
    const u = top.loop ? 0 : (top.clip.still ?? 0.5)
    const wantFront = new Set<LayerName>(top.clip.front ?? [])
    for (const [target, keys] of this.tracks(top.clip, ctx)) {
      // No height off the ground: a still hop reads as a floating character.
      const p = sampleTrack(keys, u, top.loop)
      if (react && target === 'body') continue
      add(out, target, p)
    }
    this.raise(wantFront, out, false, ctx)
    return out
  }

  private holdStill(): void {
    this.clearStill()
    const l = this.layers.find((x) => x.kind === 'react' && !x.out)
    if (!l) return
    this.stillLayer = l
    this.stillSince = performance.now()
    this.stillTimer = setTimeout(() => this.change(() => {
      this.stillTimer = null
      this.end(l, 'done')
      this.afterEnd()
      this.poseDue = true
    }), Math.max(0, l.clip.dur - l.t) * 1000)
  }

  /** Stop the held pose's timer, keeping the time it has already been held. */
  private clearStill(): void {
    if (!this.stillTimer) return
    clearTimeout(this.stillTimer)
    this.stillTimer = null
    const l = this.stillLayer!
    l.t = Math.min(l.clip.dur, l.t + (performance.now() - this.stillSince) / 1000)
  }
}

/** Left for right. */
function mirror(clip: Clip): Clip {
  const flip = (keys: Key[]): Key[] =>
    keys.map((k) => ({ ...k, ...(k.rot !== undefined && { rot: -k.rot }), ...(k.x !== undefined && { x: -k.x }), ...(k.rotY !== undefined && { rotY: -k.rotY }), ...(k.twist !== undefined && { twist: -k.twist }) }))
  const ch: Clip['ch'] = {}
  for (const c of Object.keys(clip.ch) as Channel[]) {
    const to: Channel = c === 'nearArm' ? 'farArm' : c === 'farArm' ? 'nearArm' : c === 'nearLeg' ? 'farLeg' : c === 'farLeg' ? 'nearLeg' : c
    ch[to] = flip(clip.ch[c]!)
  }
  return { ...clip, ch }
}
