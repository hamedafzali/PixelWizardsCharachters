/**
 * The headless half of the three.js renderer: an `ActorFrame` in, a posed
 * object tree out. No renderer, no DOM, no timers — one clock, advanced by
 * {@link ActorModel.tick}, drives everything, so the same model runs inside
 * `ThreeActor`'s animation loop and inside a Node test that steps it by hand.
 *
 * It is the SVG `ActorRig`'s driver loop, reading the same data: the frame
 * interpolator, idle micro-motion, gait tables, posture presets, gesture plans
 * and the motion engine. What changes is only where a pose lands — a group's
 * position, rotation and scale instead of a `transform` string — and that the
 * head and body can turn for real, so the engine's 2D stand-ins for a turn (the
 * head slide, the layer parallax) are switched off and its spring state is read
 * as rotation instead.
 */

import * as THREE from 'three'
import type { ActPose,
  ActorFrame, CharacterSpec, EmotionName, Gesture, GestureEnd, PlayGestureOptions, EmotionOverrides, LayerName,
  PostureSpec, Heading } from '../types.js'
import { HEADINGS } from '../types.js'
import { defaultFrame } from '../types.js'
import { resolveEmotion } from '../emotions.js'
import { eyeWidenScale } from '../draw.js'
import { easePosture, resolvePosture, posturePoses } from '../posture.js'
import { composePoses, type Pose, type TimedAction, fadePose, reportAll, STOP_EASE } from '../timing.js'
import { armPose, armRig, boundArm, boundKey } from './arms.js'
import type { PoseSource } from '../perform.js'
import { gestureTarget, resolveGesture3D } from './gestures3d.js'
import { sampleAction } from '../sample.js'
import { IdleMicroMotion, blinkStyle, type MicroConfig } from '../micro.js'
import { FrameInterpolator, type InterpolationProfile } from '../interpolate.js'
import {
  LocomotionDriver, LOCO_TARGETS, FOLLOW_TARGETS, WALK_3D, WEIGHTED_WALK_3D, LOCO_FALLBACK_POSES, LOCO_FALLBACK_DUR, drivesGait, samplePhase, wrapPhase,
  type GaitName, type LocoTarget, type PhaseKey,
} from '../locomotion.js'
import { planGesture, gaitDrivenLayers, type GesturePlan } from '../gestures.js'
import { VISEMES } from '../visemes.js'
import { SpeechTrack, speakArgs, unspoken, type VisemeCue, type SpeakOptions, type SpeechHandle } from '../speech.js'
import { sanitizeFrame, isKnownGesture, type OnInvalidFrame } from '../validate.js'
import { knownCharacter } from '../registry.js'
import { MotionEngine, resolveMotion, type MotionOutput, type MotionOverrides, type MotionSettings, type MotionTarget } from '../motion.js'
import { BROW_LINES, DEFAULT_TURN3D, type Turn3D } from '../body3d.js'
import { buildModel, type BuiltModel } from './build.js'
import { Expression3D } from './face3d.js'

const D2R = Math.PI / 180

/**
 * The SVG rig's emotion idle animations (`MOOD_ANIM` + `RIG_CSS`'s
 * `@keyframes`), as phase tables. Read off the keyframe percentages; sampled
 * with `samplePhase`, which eases each segment rather than replaying CSS's
 * `ease-in-out` exactly — the same documented limit as `LOCO_FALLBACK_POSES`.
 */
const BREATHE: PhaseKey[] = [{ at: 0, pose: {} }, { at: 0.5, pose: { sx: 1.02, sy: 1.02 } }]
const FLOATY: PhaseKey[] = [{ at: 0, pose: {} }, { at: 0.5, pose: { y: -5 } }]
const WIGGLE: PhaseKey[] = [{ at: 0, pose: { rot: -3 } }, { at: 0.5, pose: { rot: 3 } }]
const SWAY: PhaseKey[] = [{ at: 0, pose: { rot: -2 } }, { at: 0.5, pose: { rot: 2, y: -2 } }]
const NOD: PhaseKey[] = [{ at: 0, pose: {} }, { at: 0.4, pose: { y: -4 } }, { at: 0.7, pose: { y: 1 } }]
const DROOP: PhaseKey[] = [{ at: 0, pose: {} }, { at: 0.5, pose: { y: 3, rot: -1 } }]
const POP: PhaseKey[] = [{ at: 0, pose: {} }, { at: 0.3, pose: { sx: 1.12, sy: 1.12 } }, { at: 0.6, pose: { sx: 0.97, sy: 0.97 } }]

export const MOOD_POSES: Record<EmotionName, { keys: readonly PhaseKey[]; dur: number; once?: boolean }> = {
  neutral: { keys: BREATHE, dur: 4 },
  happy: { keys: FLOATY, dur: 3 },
  excited: { keys: WIGGLE, dur: 0.5 },
  thinking: { keys: SWAY, dur: 4 },
  encouraging: { keys: NOD, dur: 1.6 },
  sad: { keys: DROOP, dur: 4.5 },
  surprised: { keys: POP, dur: 0.4, once: true },
  sleepy: { keys: DROOP, dur: 6 },
  love: { keys: FLOATY, dur: 2.4 },
  confused: { keys: SWAY, dur: 2.2 },
  proud: { keys: BREATHE, dur: 5 },
  shy: { keys: DROOP, dur: 5.2 },
}

/**
 * What the engine must not do in 3D: its head slide (`attention.turn`,
 * `pitch`) and layer parallax (`depth.travel`) fake a rotation the model
 * performs for real. Layered last, over every other level, so no setting can
 * double the turn.
 */
export const MOTION_3D: MotionOverrides = { depth: { travel: 0 }, attention: { turn: 0, pitch: 0 } }

export interface ActorModelOptions {
  /** disable autonomous blinking */
  blink?: boolean
  emotions?: EmotionOverrides
  micro?: MicroConfig
  interpolation?: InterpolationProfile
  /** motion-engine overrides, as {@link RigOptions.motion} */
  motion?: MotionOverrides
  /** reduced motion: everything lands at once; no micro-motion, gestures or blinks */
  reducedMotion?: boolean
  /** blink timing randomness, for deterministic tests; default Math.random */
  random?: () => number
  onFrame?: (frame: ActorFrame) => void
  onSettled?: (frame: ActorFrame) => void
  onGestureBlocked?: (gesture: Gesture, reason: 'semantic') => void
  onInvalidFrame?: OnInvalidFrame
}

type Target = MotionTarget | 'mood'

interface ActiveGesture {
  gesture: Gesture
  target: MotionTarget
  action: TimedAction
  /** a 3D-only addition: it yields its joint and never keeps its gesture alive */
  extra: boolean
  t: number
}

const clamp1 = (v: number): number => (v < -1 ? -1 : v > 1 ? 1 : v)

/**
 * Short of a true profile, so that the far eye and the mouth stay in sight and
 * expressions and lip-sync still read.
 */
const SIDE_DEG = 45
/** How far round a sideways heading turns the body, degrees. */
const HEADING_DEG: Record<Heading, number> = { left: -SIDE_DEG, right: SIDE_DEG, front: 0 }
/** How long a turn to a new heading takes, seconds. */
const TURN_SECONDS = 0.4
/** Wheel turns per second at `speed: 1`, and the most they make: faster reads as going backwards. */
const WHEEL_TURNS = 1
const WHEEL_TURNS_MAX = 3
/** How quickly wheels take up a new speed or direction, seconds. */
const WHEEL_EASE = 0.12

export class ActorModel {
  private headingGoal: Heading = 'front'
  /** the turn in progress: degrees from, degrees now, and how far along, 0..1 */
  private headingFrom = 0
  private headingDeg = 0
  private headingT = 1
  private spec: CharacterSpec
  private opts: ActorModelOptions
  private built: BuiltModel
  private frame: ActorFrame
  private interp: FrameInterpolator
  private micro: IdleMicroMotion
  private loco = new LocomotionDriver()
  private engine: MotionEngine
  private source: PoseSource | null = null
  private motionOverrides: MotionOverrides | undefined
  private contrib = new Map<Target, Map<string, Pose>>()
  /** stopped gestures on their way to rest, by target; `t` is seconds so far */
  private easing = new Map<Target, { from: Pose; t: number }>()
  private postureNow: Required<PostureSpec> | null = null
  private out: MotionOutput | null = null
  private saccade = { x: 0, y: 0 }
  private gestures: ActiveGesture[] = []
  private lastGesture: Gesture | null = null
  /** the gesture the driver last sent; see `ActorRig.apply` (PW-05) */
  private sentGesture: Gesture | null = null
  private disposed = false
  /** `onEnd` per gesture in flight */
  private ends = new Map<Gesture, (how: GestureEnd) => void>()
  private settledFired = true
  private clock = 0
  private moodKey = ''
  private moodT = 0
  private fallbackPhase = 0
  /** wheels: radians per second now, and which way they roll on screen, −1 left .. 1 right */
  private wheelRate = 0
  private wheelDir = 1
  private blinkIn: number
  /** seconds the lids stay shut; > 0 while blinking */
  private shut = 0
  private pendingBlink: number | null = null
  /** 0 open … 1 shut, eased */
  private lid = 0
  private held = false
  private speech: SpeechTrack | null = null
  private acting: ActPose | null = null
  private chest = 1
  private fire: { spec: CharacterSpec; at: THREE.Vector3 | null } | null = null
  private rand: () => number

  constructor(spec: CharacterSpec, opts: ActorModelOptions = {}) {
    this.spec = spec
    this.opts = { blink: true, ...opts }
    this.rand = opts.random ?? Math.random
    this.built = buildModel(spec)
    this.frame = defaultFrame(spec.slug)
    this.interp = new FrameInterpolator(this.frame, opts.interpolation)
    this.micro = new IdleMicroMotion(opts.micro)
    this.engine = new MotionEngine(this.resolve())
    this.blinkIn = this.nextBlinkGap()
    this.sync()
    this.settle()
  }

  /** Compose another layer of poses on this model's clock; see `Performer`. */
  setPoseSource(source: PoseSource | null): void {
    this.source = source
    for (const bucket of this.contrib.values()) bucket.delete('perform')
    if (source) this.contrib.get('mood')?.delete('mood')
    if (!source && this.postureNow) this.writePosture(this.targetPosture())
    this.refreshPose()
  }

  /** Ask the pose source again without advancing time, and pose the tree. */
  refreshPose(): void {
    this.tickSource(0)
    this.flush()
  }

  private tickSource(dt: number): void {
    for (const bucket of this.contrib.values()) bucket.delete('perform')
    if (!this.source || this.disposed) return
    if (dt > 0 && this.postureNow) this.writePosture(easePosture(this.postureNow, this.targetPosture(), dt))
    const source = this.source
    const poses = source.tick(dt, {
      busy: (this.speech !== null && !this.speech.ended) || this.gestures.length > 0,
      spec: this.spec,
      has: this.has,
      reduced: this.reduced,
      frame: this.frame,
      blink: this.opts.blink === true && !this.reduced,
      solveArm: (arm, key) => {
        const rig = armRig(this.spec, arm)
        return boundArm(rig, armPose(rig, boundKey(rig, key)))
      },
    })
    // A callback of its tick may have detached it (`Performer.destroy()`).
    if (this.source !== source) return
    for (const t of Object.keys(poses) as MotionTarget[]) this.set(t, 'perform', poses[t]!)
    // Lands at once: the source has already timed it.
    if (source.eyesShut) this.lid = 1
    else if (this.shut <= 0) this.lid = 0
  }

  /** The object tree; add it to a scene. The facing mirror is applied to it. */
  get object(): THREE.Group {
    return this.built.object
  }

  /** The joints, face and shadow, for inspection and tests. */
  get parts(): BuiltModel {
    return this.built
  }

  /** The rendered (eased) frame. */
  get current(): ActorFrame {
    return this.frame
  }

  /** The frame as last requested, before easing. */
  get goal(): ActorFrame {
    return this.interp.goal
  }

  get settling(): boolean {
    return this.interp.settling
  }

  /**
   * Hide the emotion's mark while an effect draws the same thing; see `effect()`.
   *
   * @internal
   */
  muteMark(mark: string, on: boolean): void {
    const group = this.object.getObjectByName('fx-mark')
    if (group) group.visible = !(on && resolveEmotion(this.frame.emotion, this.opts.emotions).mark === mark)
  }

  /**
   * Lay an effect's pose over the model; `null` takes it off. See `effect()`.
   *
   * @internal
   */
  act(pose: ActPose | null): void {
    this.acting = pose
    this.fillChest()
    this.updateFace()
  }

  /** Scale the chest to the pose in force, over whatever the mood joint holds. */
  private fillChest(): void {
    const k = 1 + 0.035 * (this.acting?.inhale ?? 0)
    this.built.mood.node.scale.y *= k / this.chest
    this.chest = k
  }

  /**
   * The face's anchor points in world space, for `…/effects`: the mouth, the
   * two eyes, a point above the head and one in front of the mouth.
   *
   * @internal
   */
  facePoints(): THREE.Vector3[] | null {
    const face = this.built.face
    if (!face || face.eyes.length < 2) return null
    this.built.object.updateWorldMatrix(true, true)
    const m = face.mouth.node
    const [left, right] = face.eyes.map((e) => e.node.getWorldPosition(new THREE.Vector3()))
    const mouth = m.getWorldPosition(new THREE.Vector3())
    const { y: eyeY, r } = this.spec.eyes
    const rise = left!.y - mouth.y + (this.spec.crown === undefined ? r * 3.6 : eyeY - this.spec.crown)
    const points = [mouth, left!, right!,
      m.localToWorld(new THREE.Vector3(0, rise, 0)), m.localToWorld(new THREE.Vector3(0, 0, 30))]
    const fire = this.fireOffset()
    if (fire) points.push(m.localToWorld(fire.clone()))
    return points
  }

  /** The art's `.fxAnchor[data-fx="fire"]`, from the mouth, y up; `null` when it has none. */
  private fireOffset(): THREE.Vector3 | null {
    if (this.fire?.spec !== this.spec) {
      const art = this.spec.render({ emotion: resolveEmotion('neutral'), intensity: 1 })
      const at = /data-fx="fire" data-x="([\d.]+)" data-y="([\d.]+)"/.exec(JSON.stringify(art).replace(/\\"/g, '"'))
      this.fire = {
        spec: this.spec,
        at: at && art.mouth ? new THREE.Vector3(Number(at[1]) - art.mouth.cx, art.mouth.cy - Number(at[2]), 0) : null,
      }
    }
    return this.fire.at
  }

  get reduced(): boolean {
    return !!this.opts.reducedMotion
  }

  /** Switch reduced motion after construction; turning it on lands everything now. */
  setReducedMotion(on: boolean): void {
    if (on === this.reduced) return
    this.opts = { ...this.opts, reducedMotion: on }
    if (on) this.finish()
  }

  /** The motion-engine settings in effect, including the 3D overrides. */
  get motion(): MotionSettings {
    return this.engine.settings
  }

  private resolve(): MotionSettings {
    return resolveMotion(this.spec.motion, this.opts.motion, this.motionOverrides, MOTION_3D)
  }

  /** Retune the motion engine live, as {@link ActorRig.setMotion}. */
  setMotion(overrides?: MotionOverrides): void {
    this.motionOverrides = overrides
    this.engine.settings = this.resolve()
    if (this.reduced) this.settle()
  }

  /** Which way the body is turned, or turning: see {@link turnTo}. */
  get heading(): Heading {
    return this.headingGoal
  }

  /**
   * Turn the body to face screen `'left'`, `'right'` or back to `'front'`,
   * eased, or at once under reduced motion or while paused. It stays so until
   * the next call. `yaw` and `gaze` then act from the turned pose.
   */
  turnTo(heading: Heading): void {
    if (this.disposed) return
    if (!HEADINGS.includes(heading)) {
      this.opts.onInvalidFrame?.({ channel: 'heading', value: heading, kept: this.headingGoal })
      return
    }
    if (heading !== this.headingGoal) {
      this.headingGoal = heading
      this.headingFrom = this.headingDeg
      this.headingT = 0
    }
    if (this.reduced || this.held) {
      this.landTurn()
      this.flush()
    }
  }

  private landTurn(): void {
    this.headingDeg = HEADING_DEG[this.headingGoal]
    this.headingT = 1
  }

  private tickTurn(dt: number): void {
    if (this.headingT >= 1) return
    this.headingT = Math.min(1, this.headingT + dt / TURN_SECONDS)
    const k = this.headingT * this.headingT * (3 - 2 * this.headingT)
    this.headingDeg = this.headingFrom + (HEADING_DEG[this.headingGoal] - this.headingFrom) * k
  }

  /** The turn ranges in effect: the character's, over {@link DEFAULT_TURN3D}. */
  get turn(): Turn3D {
    return { ...DEFAULT_TURN3D, ...this.spec.body3d?.turn }
  }

  /**
   * Request a frame. Sets the goal; {@link tick} eases toward it. Channels with
   * no easing (viseme, emotion, facing) land at once, as in the SVG rig, and
   * under reduced motion everything does.
   */
  apply(frame: Partial<ActorFrame>): void {
    if (this.disposed) return
    // One report may dispose this; the other channels have nothing to say then.
    let clean = sanitizeFrame(frame, this.frame, (issue) => {
      if (!this.disposed) this.opts.onInvalidFrame?.(issue)
    })
    // Same rule as `ActorRig.apply`: a known character switches, an unknown
    // one is reported and the current one kept.
    if (clean.character !== undefined && clean.character !== this.spec.slug) {
      const spec = knownCharacter(clean.character)
      if (spec) this.setCharacter(spec)
      else {
        if (!this.disposed) this.opts.onInvalidFrame?.({ channel: 'character', value: clean.character, kept: this.spec.slug })
        clean = { ...clean, character: this.spec.slug }
      }
    }
    // Same rule as `ActorRig.apply`: a gesture starts when the driver's value
    // changes, not each time it arrives (PW-05).
    if (clean.gesture !== undefined) {
      if (clean.gesture === this.sentGesture) {
        const { gesture: _, ...rest } = clean
        clean = rest
      } else this.sentGesture = clean.gesture
    }
    this.commit(clean)
  }

  /** Target a sanitized frame. The model's own channel writes come in here, not through `apply`. */
  private commit(clean: Partial<ActorFrame>): void {
    this.interp.target(clean)
    if (this.interp.settling) this.settledFired = false
    if (this.reduced) this.interp.finish()
    else if (this.held) this.interp.land('mouthOpen')
    this.frame = this.interp.current
    this.sync()
    if (this.reduced) this.settle()
    else this.flush()
  }

  /** Land every channel and every spring on its goal now. */
  finish(): void {
    this.landTurn()
    this.interp.finish()
    this.frame = this.interp.current
    this.sync()
    this.writePosture(this.targetPosture())
    // a stride still fading out is over
    if (!this.drivenGait()) this.tickLocomotion(1)
    this.wheelRate = 0
    this.settle()
  }

  /** Swap to a different character: a new body, the same frame and clock. */
  setCharacter(spec: CharacterSpec): void {
    // Nothing to build or report on a disposed model.
    if (this.disposed) return
    const parent = this.built.object.parent
    this.built.dispose()
    this.spec = spec
    this.built = buildModel(spec)
    parent?.add(this.built.object)
    this.contrib.clear()
    this.easing.clear()
    this.postureNow = null
    this.gestures = []
    this.endGone('interrupted')
    this.engine.settings = this.resolve()
    this.apply({ character: spec.slug })
    this.finish()
  }

  /**
   * Advance everything by `dt` seconds and pose the tree. The one clock: frame
   * easing, gait, breathing, gestures, mood, blinks, speech and the springs
   * all read it, so nothing drifts against anything else.
   */
  tick(dt: number): void {
    if (this.held || !Number.isFinite(dt) || dt < 0) return
    // Speech keeps real time: clamped, it would fall behind after every long frame.
    this.speech?.update(dt)
    // Here and below: a callback may have disposed the model.
    if (this.disposed) return
    dt = Math.min(dt, 0.1)
    this.clock += dt
    if (this.interp.settling) {
      this.frame = this.interp.tick(dt * 1000)
      this.sync()
      if (this.disposed) return
    }
    if (this.reduced) {
      this.settle()
      return
    }
    this.tickTurn(dt)
    this.tickLocomotion(dt)
    this.tickWheels(dt)
    const m = this.micro.tick(dt, this.frame)
    this.set('torso', 'micro', m.torso)
    this.set('head', 'micro', m.head)
    this.saccade = m.gaze
    this.tickMood(dt)
    this.tickGestures(dt)
    this.tickEase(dt)
    this.tickBlink(dt)
    this.tickSource(dt)
    this.runEngine(dt, false)
    this.flush()
  }

  // ------------------------------------------------------------- channels ---

  private targetPosture(): Required<PostureSpec> {
    return resolvePosture(this.frame.emotion, this.frame.intensity, this.spec.posture)
  }

  private writePosture(p: Required<PostureSpec>): void {
    this.postureNow = p
    const posture = posturePoses(p)
    for (const l of Object.keys(posture) as LayerName[]) this.set(l, 'posture', posture[l]!)
  }

  /** Everything that follows the frame alone. Runs on every frame change. */
  private sync(): void {
    // Under a performer, `tickSource` eases it in.
    if (!this.source || this.reduced || !this.postureNow) this.writePosture(this.targetPosture())
    this.built.object.scale.x = this.frame.facing === 'left' ? -1 : 1
    const g = this.frame.gesture
    if (g && g !== this.lastGesture) this.playGesture(g)
    this.lastGesture = g
    if (this.disposed) return
    this.opts.onFrame?.(this.frame)
    if (!this.disposed && !this.interp.settling && !this.settledFired) {
      this.settledFired = true
      this.opts.onSettled?.(this.frame)
    }
  }

  private set(t: Target, source: string, pose: Pose): void {
    let bucket = this.contrib.get(t)
    if (!bucket) {
      bucket = new Map()
      this.contrib.set(t, bucket)
    }
    bucket.set(source, pose)
  }

  private has = (l: LayerName): boolean => this.built.has(l)

  private drivenGait(): GaitName | null {
    const l = this.frame.locomotion
    if (l !== 'walk' && l !== 'fly' && l !== 'roll') return null
    const has = (t: LocoTarget) => t === 'root' || t === 'torso' || this.has(t)
    return drivesGait(l, has, this.spec.gaits) ? l : null
  }

  private tickLocomotion(dt: number): void {
    const speed = Math.max(0.3, this.frame.speed)
    const gait = this.drivenGait()
    const table = gait !== 'walk' ? undefined : this.spec.walkStyle === 'weighted' ? WEIGHTED_WALK_3D : WALK_3D
    this.loco.advance(dt, gait, speed, table)
    for (const t of LOCO_TARGETS) {
      if (t !== 'root' && t !== 'torso' && !this.has(t)) continue
      this.set(t, 'loco', this.loco.pose(t))
    }
    if (this.spec.walkStyle) for (const t of FOLLOW_TARGETS) if (this.has(t)) this.set(t, 'loco', this.loco.pose(t))
    // The SVG rig's CSS body bob, for a character no gait table drives.
    const l = this.frame.locomotion
    if (gait === null && (l === 'walk' || l === 'fly')) {
      this.fallbackPhase = wrapPhase(this.fallbackPhase + dt / (LOCO_FALLBACK_DUR[l] / speed))
      this.set('root', 'locoFallback', samplePhase(LOCO_FALLBACK_POSES[l], this.fallbackPhase))
    } else {
      this.fallbackPhase = 0
      this.set('root', 'locoFallback', {})
    }
  }

  /**
   * Turn the wheels of a rolling character. A wheel seen face on (axle z) turns
   * the way it would to carry the body where it heads, or faces when heading
   * front; one on the flank (axle x) rolls forward.
   */
  private tickWheels(dt: number): void {
    const rolling = this.drivenGait() === 'roll'
    if (!rolling && this.wheelRate === 0) return
    const turns = Math.min(WHEEL_TURNS_MAX, WHEEL_TURNS * Math.max(0.3, this.frame.speed))
    const way = this.headingGoal === 'front' ? this.frame.facing : this.headingGoal
    const dir = way === 'left' ? -1 : 1
    const k = 1 - Math.exp(-dt / WHEEL_EASE)
    // from a standstill there is no old direction to come round from
    this.wheelDir = this.wheelRate === 0 ? dir : this.wheelDir + (dir - this.wheelDir) * k
    this.wheelRate += ((rolling ? turns * Math.PI * 2 : 0) - this.wheelRate) * k
    if (!rolling && this.wheelRate < 0.1) this.wheelRate = 0
    const step = this.wheelRate * dt
    // the facing mirror would reverse what is seen of a turn about z
    const z = -step * this.wheelDir * Math.sign(this.built.object.scale.x)
    for (const { node, along } of this.built.axles) {
      if (along === 'z') node.rotation.z += z
      else node.rotation.x += step
    }
  }

  private tickMood(dt: number): void {
    const speed = Math.max(0.3, this.frame.speed)
    const m = MOOD_POSES[this.frame.emotion]
    // As in the SVG rig: a performer brings its own body motion, and a cycle that
    // restarts with the emotion makes the whole character jump.
    if (this.source) return this.set('mood', 'mood', {})
    // A change of emotion restarts the cycle, as a new CSS animation would.
    const key = `${this.frame.emotion}|${speed}`
    if (key !== this.moodKey) {
      if (!this.moodKey.startsWith(`${this.frame.emotion}|`)) this.moodT = 0
      this.moodKey = key
    } else {
      this.moodT += dt
    }
    const u = this.moodT / (m.dur / speed)
    this.set('mood', 'mood', m.once && u >= 1 ? {} : samplePhase(m.keys, u))
  }

  /** Start a one-shot gesture, planned exactly as the SVG rig plans it. */
  playGesture(g: Gesture, opts: PlayGestureOptions = {}): void {
    const onEnd = opts?.onEnd
    if (this.disposed) return
    const plan = this.planFor(g)
    // onInvalidFrame may have disposed it, as may any callback below.
    if (this.disposed) return
    if (plan === null) return onEnd?.('skipped')
    if (plan.mode === 'blocked') {
      this.clearGesture(g)
      if (this.disposed) return
      this.opts.onGestureBlocked?.(g, plan.reason)
      if (this.disposed) return
      return onEnd?.('blocked')
    }
    if (this.reduced) {
      this.clearGesture(g)
      if (this.disposed) return
      return onEnd?.('skipped')
    }
    const driven = this.drivenGait()
    const parts = resolveGesture3D(g, plan, this.spec, this.has, driven ? gaitDrivenLayers(driven) : undefined, this.forwardArm())
    if (!parts.length) {
      this.clearGesture(g)
      if (this.disposed) return
      return onEnd?.('skipped')
    }
    // A restart cuts the run in flight short, the same as in the SVG rig.
    this.gestures = this.gestures.filter((a) => a.gesture !== g)
    this.endGone('interrupted')
    for (const { target, action, extra } of parts) {
      // An extra has no 2D counterpart, so it must not cut another gesture's
      // real part short: the two renderers would then report different ends.
      if (extra && this.gestures.some((a) => a.target === target && !a.extra)) continue
      this.gestures = this.gestures.filter((a) => a.target !== target)
      this.gestures.push({ gesture: g, target, action, extra, t: 0 })
      this.dropEase(target)
    }
    this.dropOrphans()
    // ...and so does taking over every part of another gesture.
    this.endGone('interrupted')
    if (onEnd) this.ends.set(g, onEnd)
  }

  /** As `ActorRig.stopGesture`. */
  stopGesture(): void {
    if (this.disposed) return
    const ends = [...this.ends.values()]
    this.ends.clear()
    const running = this.gestures.length > 0
    this.gestures = []
    // A paused character goes to rest at once, a stop already easing included.
    const settle = this.held && this.easing.size > 0
    if (this.held) this.dropEase()
    const snap = this.held || this.reduced
    for (const [target, bucket] of this.contrib) {
      const pose = bucket.get('gesture')
      if (!pose) continue
      bucket.delete('gesture')
      if (snap) continue
      this.easing.set(target, { from: pose, t: 0 })
      bucket.set('stop', pose)
    }
    if (snap && (running || settle)) {
      this.runEngine(0, true)
      this.flush()
    }
    try {
      if (this.interp.goal.gesture !== null) this.commit({ gesture: null })
    } finally {
      // Told even if the app's `onFrame` threw.
      reportAll(ends, 'interrupted', () => this.disposed)
    }
  }

  private tickEase(dt: number): void {
    for (const [target, e] of this.easing) {
      e.t += dt
      const k = (e.t * 1000) / STOP_EASE
      if (k >= 1) this.dropEase(target)
      else this.set(target, 'stop', fadePose(e.from, 1 - k * k * (3 - 2 * k)))
    }
  }

  private dropEase(target?: Target): void {
    for (const t of target ? [target] : [...this.easing.keys()]) {
      this.easing.delete(t)
      this.contrib.get(t)?.delete('stop')
    }
  }

  /** Extras go with their gesture's last main part. */
  private dropOrphans(): void {
    const alive = new Set(this.gestures.filter((a) => !a.extra).map((a) => a.gesture))
    this.gestures = this.gestures.filter((a) => alive.has(a.gesture))
  }

  /** Report `how` to every `onEnd` whose gesture has no part left playing. */
  private endGone(how: GestureEnd): void {
    for (const [g, onEnd] of this.ends) {
      if (this.gestures.some((a) => a.gesture === g)) continue
      this.ends.delete(g)
      onEnd(how)
    }
  }

  /** The arm that the turn brings between the body and the viewer, if it is turned. */
  private forwardArm(): 'nearArm' | 'farArm' | undefined {
    const way = HEADING_DEG[this.heading] * Math.sign(this.object.scale.x)
    return way < 0 ? 'nearArm' : way > 0 ? 'farArm' : undefined
  }

  /** How this gesture would play right now. */
  planFor(g: Gesture): GesturePlan | null {
    if (!isKnownGesture(g)) {
      this.opts.onInvalidFrame?.({ channel: 'gesture', value: g, kept: null })
      return null
    }
    const hasLayer = (cls: string): boolean => {
      const t = gestureTarget(cls)
      return t === 'root' || t === 'body' || (t !== null && this.has(t))
    }
    return planGesture(g, this.frame.locomotion, this.drivenGait(), hasLayer, this.spec.gestureFallback, this.spec)
  }

  private tickGestures(dt: number): void {
    const done = new Set<Gesture>()
    for (const bucket of this.contrib.values()) bucket.delete('gesture')
    this.gestures = this.gestures.filter((a) => {
      a.t += dt
      if (a.t >= a.action.dur) {
        done.add(a.gesture)
        return false
      }
      // Composed with posture and gait rather than replacing them, unlike a CSS
      // animation, which outranks the element's inline transform.
      this.set(a.target, 'gesture', sampleAction(a.action, a.t / a.action.dur))
      return true
    })
    this.dropOrphans()
    for (const g of done) if (!this.gestures.some((a) => a.gesture === g)) this.clearGesture(g)
    this.endGone('done')
  }

  private clearGesture(g: Gesture): void {
    if (this.interp.goal.gesture === g) this.commit({ gesture: null })
  }

  // ---------------------------------------------------------- face timing ---

  private nextBlinkGap(): number {
    const s = blinkStyle(this.frame.emotion)
    return s.minGap + this.rand() * (s.maxGap - s.minGap)
  }

  get paused(): boolean {
    return this.held
  }

  /** Freeze the model: `tick` does nothing until {@link resume}. */
  pause(): void {
    if (this.held || this.disposed) return
    this.held = true
    this.speech?.hold()
  }

  resume(): void {
    if (!this.held) return
    this.held = false
    this.speech?.release()
  }

  /** One blink, held as long as the current emotion's lids are heavy. */
  blink(): void {
    if (this.reduced || this.held) return
    this.shut = blinkStyle(this.frame.emotion).dur
  }

  private tickBlink(dt: number): void {
    if (this.shut > 0) this.shut = Math.max(0, this.shut - dt)
    if (this.pendingBlink !== null) {
      this.pendingBlink -= dt
      if (this.pendingBlink <= 0) {
        this.pendingBlink = null
        this.blink()
      }
    }
    // An attached pose source keeps the blink's time; see PoseSource.
    if (this.opts.blink && !this.source) {
      this.blinkIn -= dt
      if (this.blinkIn <= 0) {
        const s = blinkStyle(this.frame.emotion)
        this.blink()
        if (this.rand() < s.doubleChance) this.pendingBlink = s.dur + 0.09
        this.blinkIn = this.nextBlinkGap()
      }
    }
    // The SVG lid's 90ms transition, as an exponential approach.
    const target = this.shut > 0 ? 1 : 0
    this.lid += (target - this.lid) * (1 - Math.exp(-dt / 0.03))
    if (Math.abs(target - this.lid) < 1e-3) this.lid = target
  }

  /** As `ActorRig.speak`, advanced by {@link tick} (or read from `audio`). */
  speak(input: string | readonly VisemeCue[], options: number | SpeakOptions = {}): SpeechHandle {
    if (this.disposed) return unspoken()
    const [said, opts] = speakArgs(input, options)
    const track = new SpeechTrack(said, { mouths: this.spec.mouths, ...opts }, (viseme, mouthOpen) => this.apply({ viseme, mouthOpen }))
    const previous = this.speech
    this.speech = track
    previous?.end('interrupted')
    track.update(0)
    // Spoken into a paused character: the first shape shows, then it waits.
    if (this.held) track.hold()
    return track
  }

  // ---------------------------------------------------------------- pose ---

  private intentGaze(): { x: number; y: number } {
    const bias = resolveEmotion(this.frame.emotion, this.opts.emotions).gaze
    const k = this.frame.intensity
    return {
      x: clamp1(this.frame.gaze.x + (bias?.x ?? 0) * k),
      y: clamp1(this.frame.gaze.y + (bias?.y ?? 0) * k),
    }
  }

  private basePose(t: MotionTarget): Pose {
    const parts: Pose[] = []
    const bucket = this.contrib.get(t)
    if (bucket) for (const [src, p] of bucket) if (src !== 'motion') parts.push(p)
    return composePoses(parts)
  }

  private runEngine(dt: number, snap: boolean): void {
    const out = this.engine.tick(dt, {
      frame: this.frame,
      gaze: this.intentGaze(),
      has: this.has,
      pose: (t) => this.basePose(t),
    }, snap)
    for (const bucket of this.contrib.values()) bucket.delete('motion')
    for (const t of Object.keys(out.poses) as MotionTarget[]) this.set(t, 'motion', out.poses[t]!)
    this.out = out
    if (out.blink && this.opts.blink && !this.reduced) this.blink()
  }

  /** Reduced motion and `finish()`: no micro-motion, no gestures, springs at rest. */
  private settle(): void {
    this.easing.clear()
    for (const bucket of this.contrib.values()) {
      bucket.delete('micro')
      bucket.delete('gesture')
      bucket.delete('stop')
      bucket.delete('mood')
      bucket.delete('locoFallback')
    }
    if (this.reduced) {
      this.landTurn()
      this.gestures = []
      this.endGone('interrupted')
      this.shut = 0
      this.lid = 0
      this.saccade = { x: 0, y: 0 }
    }
    this.tickSource(0)
    this.runEngine(0, true)
    this.flush()
  }

  /** Compose every target's sources and write them, then the face. */
  private flush(): void {
    const turn = this.turn
    const look = this.out?.look ?? { x: 0, y: 0 }
    const yaw = this.out?.yaw ?? { body: 0, head: 0 }
    const writePose = (node: THREE.Object3D, base: THREE.Vector3, p: Pose, rx = 0, ry = 0): void => {
      node.position.set(base.x + (p.x ?? 0), base.y - (p.y ?? 0), base.z + (p.z ?? 0))
      node.rotation.set(rx + (p.rotX ?? 0) * D2R, ry + (p.rotY ?? 0) * D2R, -(p.rot ?? 0) * D2R, 'YXZ')
      const sx = p.sx ?? 1
      // Depth follows width: a squash that widens the body thickens it too,
      // which is what keeps the volume reading as constant from the side.
      node.scale.set(sx, p.sy ?? 1, sx)
    }
    for (const [t, joint] of this.built.joints) {
      const p = composePoses(this.contrib.get(t)?.values() ?? [])
      let rx = 0
      let ry = 0
      // The heading is where it looks on screen, so a mirrored tree turns the
      // other way round to get there.
      if (t === 'root') ry = (yaw.body * turn.body + this.headingDeg * Math.sign(this.built.object.scale.x)) * D2R
      if (t === 'head') {
        ry = ((yaw.head - yaw.body) * turn.body + look.x * turn.head) * D2R
        rx = look.y * turn.pitch * D2R
      }
      writePose(joint.node, joint.base, p, rx, ry)
    }
    const mood = this.built.mood
    writePose(mood.node, mood.base, composePoses(this.contrib.get('mood')?.values() ?? []))
    this.chest = 1
    this.fillChest()
    const shadow = this.built.shadow
    if (shadow) {
      const root = this.built.joints.get('root')!
      const body = this.built.joints.get('body')!
      shadow.position.x = root.node.position.x + body.node.position.x
      shadow.position.z = root.node.position.z + body.node.position.z
      // The shadow tightens as the body leaves the ground, whichever of the two
      // lifted it.
      const lift = Math.max(0, root.node.position.y - root.base.y + body.node.position.y - body.base.y)
      const k = Math.max(0.6, 1 - lift / 60)
      const r = this.spec.body3d?.shadow ?? 50
      shadow.scale.set(r * k, r * 0.45 * k, 1)
    }
    this.updateFace()
  }

  private updateFace(): void {
    const face = this.built.face
    if (!face) return
    this.updateFeatures()
    // The emotion's own mouth, lids and marks go over the features just posed.
    face.fx ??= new Expression3D(this.built, this.spec)
    face.fx.update(this.mouthFrame(), resolveEmotion(this.frame.emotion, this.opts.emotions), this.acted || (this.speech !== null && !this.speech.ended), this.lid > 0.5, this.source !== null)
  }

  /** an effect's open mouth is in force: one goes the way a spoken one does, and speech comes first */
  private get acted(): boolean {
    return this.acting !== null && (this.speech === null || this.speech.ended)
  }

  /** The frame as the mouth is to be drawn from it. */
  private mouthFrame(): ActorFrame {
    if (!this.acted) return this.frame
    const { mouth } = this.acting!
    return { ...this.frame, viseme: mouth < 0.45 ? 'u' : 'aa', mouthOpen: mouth }
  }

  private updateFeatures(): void {
    const face = this.built.face!
    const e = resolveEmotion(this.frame.emotion, this.opts.emotions)
    const k = Math.max(0, Math.min(1, this.frame.intensity))
    const squint = e.squint * k
    const s = eyeWidenScale(e.wide * k)
    const bias = e.gaze
    const gx = clamp1(this.frame.gaze.x + (bias?.x ?? 0) * this.frame.intensity + this.saccade.x)
    const gy = clamp1(this.frame.gaze.y + (bias?.y ?? 0) * this.frame.intensity + this.saccade.y)
    for (const eye of face.eyes) {
      eye.node.scale.set(s, s * (1 - 0.5 * squint), s)
      eye.iris.position.x = gx * eye.travel
      eye.iris.position.y = -gy * eye.travel
    }
    const lines = BROW_LINES[e.brow]
    const raise = this.frame.browRaise * 5
    face.brows.forEach((b, i) => {
      const [l, r] = lines[i] ?? [0, 0]
      // y down in art space: world y is the negated mean, the slope its negated rise.
      b.mesh.position.set(0, -(l + r) / 2 + raise, 0)
      b.mesh.rotation.set(0, 0, Math.PI / 2 - Math.atan2(r - l, 2 * b.half))
    })
    const drawn = this.mouthFrame()
    const named = VISEMES[drawn.viseme]
    // The model's own mouth has the five basic shapes.
    const v = named.as ? VISEMES[named.as] : named
    const o = Math.max(v.o, drawn.mouthOpen)
    const w = (v.w ?? 1) / (v.r ?? 1)
    const m = face.mouth
    if (m.beak) {
      // drawMouth's beak: `closed` shuts it, otherwise it opens 1.5 + 14·o.
      const open = v.closed ? 0 : 1.5 + o * 14
      m.smile.visible = m.press.visible = m.open.visible = m.tongue.visible = false
      // As the 2D lower lens, the corners stay and the bottom drops open / 2.
      const b = m.beak
      b.upper.scale.x = w
      b.lower.scale.set(w, 1 + open / (4 * b.half), 1)
      b.lower.position.y = b.rest - open / 4
      b.tongue.visible = !!v.tongue && o > 0.3
      b.tongue.position.y = -1 - open * 0.45
      b.tongue.scale.set(4 * w, Math.max(0.01, open * 0.28), 2)
      return
    }
    const closed = v.closed === true || o < 0.06
    m.smile.visible = closed && !v.closed
    m.press.visible = closed && !!v.closed
    m.smile.scale.x = m.press.scale.x = w
    m.open.visible = !closed
    if (!closed) {
      m.open.scale.set(m.half * w, 2 + o * 7, 1.2)
      m.tongue.visible = !!v.tongue && o > 0.3
      m.tongue.position.set(0, -0.4, 0.35)
      m.tongue.scale.set(0.5, 0.5, 0.6)
    }
  }

  /** Free the geometry and materials and detach the tree. */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.gestures = []
    this.ends.clear()
    this.speech?.stop()
    this.speech = null
    this.contrib.clear()
    this.easing.clear()
    this.postureNow = null
    this.built.dispose()
  }

  /** As `ActorRig.takeSpeech`: `dispose()` will not stop what is handed over. @internal */
  takeSpeech(): SpeechTrack | null {
    const speech = this.speech
    this.speech = null
    return speech
  }

  /**
   * Hand over the `onEnd`s still waiting, for a renderer that is being replaced
   * rather than destroyed.
   *
   * @internal
   */
  takePending(): ((how: GestureEnd) => void)[] {
    const pending = [...this.ends.values()]
    this.ends.clear()
    return pending
  }
}
