import type { ActPose,
  ActorFrame, CharacterSpec, Gesture, GestureEnd, PlayGestureOptions, EmotionOverrides, LayerName,
  PostureSpec, Heading } from './types.js'
import { HEADINGS } from './types.js'
import { defaultFrame } from './types.js'
import { renderArtSVG, drawMouth, mouthSize, namespaceIds, CARRIER_ORIGIN } from './render.js'
import { writeMarkup } from './csp.js'
import { resolveEmotion } from './emotions.js'
import { eyeWidenScale, eyeWidenTransform, eyeLidRy } from './draw.js'
import { easePosture, resolvePosture, posturePoses } from './posture.js'
import { lookTarget } from './rest.js'
import { ensureAction, appendStyle, styleLive, styleRootOf, composePoses, poseToTransform, fadePose, reportAll, STOP_EASE, type Pose, type StyleRoot, type TimedAction } from './timing.js'
import { sampleAction } from './sample.js'
import { IdleMicroMotion, blinkStyle, type MicroConfig } from './micro.js'
import { FrameInterpolator, type InterpolationProfile } from './interpolate.js'
import {
  LocomotionDriver, LOCO_TARGETS, FOLLOW_TARGETS, WEIGHTED_WALK, LOCO_FALLBACK_POSES, drivesGait, wrapPhase, samplePhase,
  type GaitName, type LocoTarget,
} from './locomotion.js'
import { GESTURES, planGesture, type GesturePart, type GesturePlan } from './gestures.js'
import { VISEMES } from './visemes.js'
import { SpeechTrack, scheduleSpeech, speakArgs, unspoken, type VisemeCue, type SpeakOptions, type SpeechHandle } from './speech.js'
import { sanitizeFrame, validSize, isKnownGesture, type OnInvalidFrame } from './validate.js'
import { knownCharacter } from './registry.js'
import type { PoseSource } from './perform.js'
import type { EffectAnchors } from './effects.js'
import { MotionEngine, resolveMotion, type MotionOverrides, type MotionSettings, type MotionTarget } from './motion.js'

/**
 * CSS the rig needs.
 *
 * Transforms are split across three nested carriers so they compose instead of
 * fighting over one `transform` property:
 *
 *   `.rig-root` — locomotion, pivoting at the ground contact
 *   `.rig-body` — gestures and squash/stretch, same ground pivot
 *   `.rig-mood` — emotion idle motion, pivoting at the body centre
 *
 * All pivots are in the 200×200 art space. (They used to sit on the `<svg>`
 * element itself, where `transform-origin:100px 150px` was measured against the
 * rendered pixel box — wrong at every `size` but 200.)
 *
 * Injected once per document. Respects `prefers-reduced-motion`.
 *
 * `overflow:visible`: tall characters have next to no room above them, so a
 * jump, a stretch or a hop goes past the box. It is drawn there rather than cut
 * off, as the three.js canvas, which is wider than its box, already does.
 */
export const RIG_CSS = `
.ca-svg{display:block;overflow:visible}
.ca-svg .rig-root{transform-origin:${CARRIER_ORIGIN.root};will-change:transform}
.ca-svg .rig-body{transform-origin:${CARRIER_ORIGIN.body};will-change:transform}
.ca-svg .rig-mood{transform-origin:100px 150px;will-change:transform}
.ca-svg .iris{transition:transform .18s cubic-bezier(.3,.7,.3,1)}
.ca-svg .browsG{transition:transform .16s ease}
.ca-svg .blinkLid{transition:transform .09s ease;transform:scaleY(0)}
.ca-svg .blinkLid.shut{transform:scaleY(1)}
.ca-svg .blinkLine{opacity:0;transition:opacity .09s}
.ca-svg .blinkLine.shut{opacity:1}
/* torso + head are rewritten every frame by the micro-motion loop, so a
   transition on them would smear rather than ease. The remaining posture-only
   layers still ease here. */
/* .ca-spring marks a layer the motion engine's secondary springs own: it is
   rewritten every tick, so it is excluded for the same reason. */
.ca-svg .lyr-earL:not(.ca-spring),.ca-svg .lyr-earR:not(.ca-spring),.ca-svg .lyr-tail:not(.ca-spring){transition:transform .35s cubic-bezier(.3,.7,.3,1)}
/* The arm layers are NOT in that transition list: phase-driven locomotion
   rewrites them every frame, and a 0.35s transition would smear the swing into
   mush — the same reason torso and head are excluded above. */
/* Only unlayered fliers animate wings in CSS — none currently in the roster
   (Simorgh converted in v1.3.0), but the rules stay for whichever character is
   next added unlayered. Converted characters (boomi, simorgh) are driven by
   the phase table in locomotion.ts, get no limb rules here, and must never
   carry .wingL/.wingR — nested under a driven layer, the CSS animation would
   outrank the inline transform and win outright. The two conventions are kept
   apart by canDrive(), and by a test in rig-cache. */
.ca-svg.loco-fly .wingL{transform-origin:50px 110px;animation:caWingL .4s ease-in-out infinite}
.ca-svg.loco-fly .wingR{transform-origin:150px 110px;animation:caWingR .4s ease-in-out infinite}
@keyframes caBreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.02)}}
@keyframes caFloaty{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes caWiggle{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes caSway{0%,100%{transform:rotate(-2deg) translateY(0)}50%{transform:rotate(2deg) translateY(-2px)}}
@keyframes caNod{0%,100%{transform:translateY(0)}40%{transform:translateY(-4px)}70%{transform:translateY(1px)}}
@keyframes caDroop{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(3px) rotate(-1deg)}}
@keyframes caPop{0%{transform:scale(1)}30%{transform:scale(1.12)}60%{transform:scale(.97)}100%{transform:scale(1)}}
@keyframes caWalk{0%,100%{transform:translateY(0) rotate(-2deg)}25%{transform:translateY(-4px)}50%{transform:translateY(0) rotate(2deg)}75%{transform:translateY(-4px)}}
@keyframes caFly{0%,100%{transform:translateY(-3px)}50%{transform:translateY(3px)}}
@keyframes caWingL{0%,100%{transform:rotate(0)}50%{transform:rotate(-24deg)}}
@keyframes caWingR{0%,100%{transform:rotate(0)}50%{transform:rotate(24deg)}}
/* .ca-reduced is the manual twin of the media query below: render() sets it
   whenever this.reduced is true, whether that came from the OS or from
   RigOptions.reducedMotion. Same rule body as the media query on purpose —
   one policy, two triggers, so a forced override behaves exactly like the OS
   setting for every CSS-driven animation and transition, not just the ones a
   JS check happens to gate. */
.ca-svg.ca-reduced,.ca-svg.ca-reduced *{animation:none!important;transition:none!important}
@media (prefers-reduced-motion:reduce){.ca-svg,.ca-svg *{animation:none!important;transition:none!important}}
`

const MOOD_ANIM: Record<string, { name: string; dur: number; once?: boolean }> = {
  neutral: { name: 'caBreathe', dur: 4 },
  happy: { name: 'caFloaty', dur: 3 },
  excited: { name: 'caWiggle', dur: 0.5 },
  thinking: { name: 'caSway', dur: 4 },
  encouraging: { name: 'caNod', dur: 1.6 },
  sad: { name: 'caDroop', dur: 4.5 },
  surprised: { name: 'caPop', dur: 0.4, once: true },
  sleepy: { name: 'caDroop', dur: 6 },
  love: { name: 'caFloaty', dur: 2.4 },
  // `confused` tilts and drifts — caSway, faster than thinking's, so the head reads as
  // searching rather than musing. `proud` holds itself still and only breathes,
  // slower and deeper than neutral. `shy` sways very slightly, like sad's
  // droop but shallower; both use existing keyframes because a new @keyframes
  // per emotion is how the mood layer stops being legible at a glance.
  confused: { name: 'caSway', dur: 2.2 },
  proud: { name: 'caBreathe', dur: 5 },
  shy: { name: 'caDroop', dur: 5.2 },
}

const LOCO_ANIM: Record<string, { name: string; dur: number } | null> = {
  idle: null,
  walk: { name: 'caWalk', dur: 0.5 },
  fly: { name: 'caFly', dur: 1.6 },
  // No CSS keyframes: `root`/`torso` are always structurally present (see
  // `drivenGait`'s `has`), so a character that declares `roll` is always
  // phase-driven and never reaches the CSS-fallback branch this table backs.
  roll: null,
}

/**
 * The art cache key. A full re-render happens only when this changes.
 *
 * `intensity` is deliberately **absent**: it drives squint and widen, and those
 * are now live rig hooks (`.eyeG` scale and `.lidLo` ry) rather than baked
 * geometry. Including it meant an interpolated intensity sweep re-rendered the
 * whole SVG several times on the way. Exported so that invariant is directly
 * testable.
 */
export function artKeyOf(f: ActorFrame): string {
  return `${f.character}|${f.emotion}|${f.facing}`
}

/** {@link RIG_CSS}'s `<style>` per root — per document and per shadow root, not once per page. */
const rigCSS = new WeakMap<StyleRoot, HTMLStyleElement>()
function ensureCSS(root: StyleRoot): void {
  // Still in place? A removed <style> (HMR, a head reset) is injected again.
  const had = rigCSS.get(root)
  if (had && styleLive(root, had)) return
  rigCSS.set(root, appendStyle(root, RIG_CSS, 'data-pixel-wizards-charachters'))
}

export interface RigOptions {
  size?: number
  /** disable the random blink loop */
  blink?: boolean
  /** per-emotion tuning — overrides any channel of any emotion preset */
  emotions?: EmotionOverrides
  /**
   * Called with the *rendered* frame, once per animation tick.
   *
   * **Per-tick firing is the permanent contract, not an artifact of easing.**
   * The rendered frame genuinely changes every tick of a transition, and a
   * callback that skipped ticks would be lying about what is on screen; the
   * honest rate is the frame rate. Consumers that mirror the frame somewhere
   * cheap (a debug readout, a store write) want exactly this.
   *
   * It is therefore *not* the hook for expensive side effects — network calls,
   * analytics, persistence, React `setState`. At 60fps a 300ms transition fires
   * it ~18 times. Use {@link RigOptions.onSettled} for those: it fires once,
   * when the rig arrives. Read {@link ActorRig.goal} for what was last asked
   * for and {@link ActorRig.settling} for whether it has got there yet.
   */
  onFrame?: (frame: ActorFrame) => void
  /**
   * Called once with the final frame when every channel has arrived — the
   * debounced companion to {@link RigOptions.onFrame}, for work too expensive
   * to do per tick.
   *
   * Fires on the tick the last channel lands, and on `finish()` / reduced
   * motion / an unmounted rig, where arrival is immediate. An `apply()` that
   * changes nothing does not fire it: there was no transition to settle.
   */
  onSettled?: (frame: ActorFrame) => void
  /**
   * A gesture was refused rather than played. Only `semantic` refusals reach
   * here — a character that merely lacks the limb plays its whole-body
   * fallback, which is a performance, not a failure. A driver that asks for a
   * jump mid-flight gets nothing, and this is how it finds out.
   */
  onGestureBlocked?: (gesture: Gesture, reason: 'semantic') => void
  /**
   * A frame named an emotion, viseme or gesture that does not exist. The rig
   * kept what it was already doing (see `src/validate.ts`) instead of throwing;
   * this is how a driver finds out it is sending a name the library cannot use.
   *
   * Fires once per bad channel, per `apply()`. Throwing from inside restores
   * the old fail-fast behaviour, which is a reasonable thing for a test suite
   * to do.
   */
  onInvalidFrame?: OnInvalidFrame
  /** idle micro-motion tuning; `{ amount: 0 }` disables it */
  micro?: MicroConfig
  /** per-channel easing overrides; see {@link DEFAULT_PROFILE} */
  interpolation?: InterpolationProfile
  /**
   * Override `prefers-reduced-motion` instead of reading it from the OS.
   *
   * `'auto'` (the default) is the OS media query, exactly as before. `true`/
   * `false` force the rig into or out of reduced motion regardless of it — for
   * a consuming app's own accessibility setting, or for a test/demo that wants
   * to show reduced motion without depending on the environment's OS state.
   *
   * Read in {@link ActorRig.mount}: changing this option on an already-mounted
   * rig has no effect. Under `'auto'` the rig keeps following the OS setting
   * after mount. See the README's accessibility section for what "reduced"
   * means per feature.
   */
  reducedMotion?: boolean | 'auto'
  /**
   * Motion-engine overrides for this rig, layered over the character's own
   * `CharacterSpec.motion` and `DEFAULT_MOTION`. `false` on any driver turns it
   * off; `{ secondary: false, attention: false, body: false, depth: false }`
   * restores the pre-engine rig exactly. Change it live with
   * {@link ActorRig.setMotion}.
   */
  motion?: MotionOverrides
}

let rigSeq = 0

/** One `playGesture` call still in flight. */
interface PlayingGesture {
  onEnd: PlayGestureOptions['onEnd']
  /** whose layers it moves; a character switch leaves them behind */
  slug: string
  start: number
  parts: { layer: string; el: SVGElement; name: string; action: TimedAction; add?: boolean }[]
}

/** A CSS gesture in flight, kept so the motion engine can see it. */
interface CssGesture {
  target: MotionTarget
  action: TimedAction
  start: number
}

/** `'lyr-head'` → `'head'`, `'rig-body'` → `'body'`. */
function gestureTarget(cls: string): MotionTarget | null {
  if (cls === 'rig-body') return 'body'
  if (cls === 'rig-root') return 'root'
  return cls.startsWith('lyr-') ? (cls.slice(4) as LayerName) : null
}

/** Where a composed transform can be written. */
type TransformTarget = LayerName | 'root' | 'body'

/**
 * `prefers-reduced-motion` is enforced in CSS for keyframe animations, but the
 * micro-motion loop is JS and would sail straight past it.
 */
function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_QUERY).matches
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'

/**
 * Follow the OS setting after mount. Up to 1.6.0 it was read once, so turning
 * reduced motion on mid-session changed nothing until a remount (PW-15). The
 * CSS half already followed the media query live; this is for the JS half.
 * Returns the unsubscribe, or `null` where there is no `matchMedia`.
 */
export function watchReducedMotion(onChange: (reduced: boolean) => void): (() => void) | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  const mq = window.matchMedia(REDUCED_QUERY)
  const listener = (e: { matches: boolean }): void => onChange(e.matches)
  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', listener)
    return () => mq.removeEventListener('change', listener)
  }
  // Safari before 14 has only the older pair.
  mq.addListener(listener)
  return () => mq.removeListener(listener)
}

/** A character's own fire anchor, `<g class="fxAnchor" data-fx="fire">` in its art. */
function fireAnchor(el: Element | null, at: (x: number, y: number) => { x: number; y: number }) {
  return el ? at(Number(el.getAttribute('data-x')), Number(el.getAttribute('data-y'))) : undefined
}

/**
 * A live character puppet bound to a DOM element. Render once, then feed it
 * {@link ActorFrame}s (from an AI, a timeline, or UI controls) and it mutates
 * in place — gaze, brows, mouth, blink, posture, body motion and gestures —
 * only doing a full re-render when the art itself changes.
 */
export class ActorRig {
  private headingGoal: Heading = 'front'
  spec: CharacterSpec
  frame: ActorFrame
  private opts: RigOptions
  private host: HTMLElement | null = null
  private svg: SVGSVGElement | null = null
  private mouthG: SVGElement | null = null
  /**
   * The mouth anchor from the last full render, and the markup last written
   * into `mouthG`. The anchor used to come from a fresh `spec.render()` — the
   * whole art string — on every tick (PW-06); it belongs to the drawn art, so
   * it is read again only when the art is.
   */
  private mouth: ReturnType<CharacterSpec['render']>['mouth'] | null = null
  private mouthMarkup: string | null = null
  private acting: ActPose | null = null
  private irises: SVGElement[] = []
  private browsG: SVGElement | null = null
  private lids: SVGElement[] = []
  private lidsLo: SVGElement[] = []
  private eyeGs: SVGElement[] = []
  private root: SVGElement | null = null
  private mood: SVGElement | null = null
  private layers: Partial<Record<LayerName, SVGElement>> = {}
  private blinkTimer: ReturnType<typeof setTimeout> | null = null
  private speech: SpeechTrack | null = null
  /** true between the first and the last shape of a sentence */
  private get speaking(): boolean {
    return this.speech !== null && !this.speech.ended
  }
  /** one-shot timers (gesture end, blink reopen, double blink); see {@link later} */
  private timers = new Map<ReturnType<typeof setTimeout>, { fn: () => void; due: number }>()
  /** when {@link pause} was called; null while running */
  private heldAt: number | null = null
  private heldTimers: { fn: () => void; left: number }[] = []
  private heldAnimations: Animation[] = []
  private lines: SVGElement[] = []
  private sourceShut = false
  private lastArtKey = ''
  /** per target, per source — composed into one transform each tick */
  private contrib = new Map<TransformTarget, Map<string, Pose>>()
  /** the current idle-saccade offset, in gaze units; see {@link updateGaze} */
  private saccade = { x: 0, y: 0 }
  private micro: IdleMicroMotion
  private interp: FrameInterpolator
  private loco = new LocomotionDriver()
  /** whether onSettled has already fired for the current goal */
  private settledFired = true
  /** the gesture currently playing, so a re-sync doesn't restart it */
  private lastGesture: Gesture | null = null
  /**
   * The gesture the driver last sent, as opposed to what the channel holds.
   * The channel clears itself when a gesture ends; a driver that keeps the
   * gesture in its own frame sends it again, and comparing against the
   * cleared channel replayed it on every apply (PW-05).
   */
  private sentGesture: Gesture | null = null
  /** the run in flight per gesture, so a restart can tell its timer apart */
  private playing = new Map<Gesture, PlayingGesture>()
  /** which gesture run each animated element belongs to */
  private owners = new WeakMap<SVGElement, PlayingGesture>()
  /** Arms painted in front for now, and the mark of where each came from. */
  private lifted = new WeakMap<SVGElement, Comment>()
  /** set by destroy(), cleared by mount(): nothing runs in between */
  private destroyed = false
  /** bumped per animation loop, so a stopped one cannot re-arm itself */
  private loop = 0
  private raf: number | null = null
  private postureNow: Required<PostureSpec> | null = null
  private lastTick = 0
  private reduced = false
  /** stops following the OS reduced-motion setting; see {@link watchReducedMotion} */
  private unwatchReduced: (() => void) | null = null
  /** a pinned gait phase, or null to let the cycle run; see {@link pinGaitPhase} */
  private pinnedPhase: number | null = null
  private motionOverrides: MotionOverrides | undefined
  private engine: MotionEngine
  /** an outside performance layer; see {@link setPoseSource} */
  private source: PoseSource | null = null
  /** CSS gestures in flight — invisible to JS otherwise; see {@link basePose} */
  private cssGestures: CssGesture[] = []
  /** stopped gestures on their way to rest, by target; `t` is ms so far */
  private easing = new Map<TransformTarget, { from: Pose; t: number }>()
  /** the CSS loco fallback on `.rig-root`, and when it started */
  private rootLoco: { loco: 'walk' | 'fly'; dur: number; start: number } | null = null
  private rootAnim = ''
  /** gestures currently held by {@link scrubGesture} */
  private scrubbing = new Set<Gesture>()
  /** how far the face is slid across its parent by depth, art units */
  private faceX = 0
  private grads: { el: Element; base: number; orig: string | null }[] = []
  private lastShade = 0
  private readonly uid = `r${++rigSeq}`

  constructor(spec: CharacterSpec, opts: RigOptions = {}) {
    this.spec = spec
    this.opts = { blink: true, ...opts, size: validSize(opts.size, 160) }
    this.frame = defaultFrame(spec.slug)
    this.micro = new IdleMicroMotion(opts.micro)
    this.interp = new FrameInterpolator(this.frame, opts.interpolation)
    this.engine = new MotionEngine(resolveMotion(spec.motion, opts.motion))
  }

  /** The motion-engine settings in effect, after every override level. */
  get motion(): MotionSettings {
    return this.engine.settings
  }

  /**
   * Retune the motion engine live, layered over the character's and the
   * options' settings. `undefined` drops the live level. Spring state carries
   * over, so a change of stiffness mid-wobble does not jump.
   */
  setMotion(overrides?: MotionOverrides): void {
    this.motionOverrides = overrides
    this.engine.settings = resolveMotion(this.spec.motion, this.opts.motion, overrides)
    this.markSpringLayers()
    this.settleMotionIfStill()
  }

  /** Compose another layer of poses on this rig's clock; see `Performer`. */
  setPoseSource(source: PoseSource | null): void {
    this.source = source
    if (this.mood) this.updateMotion()
    if (!source) {
      this.showShut(false)
      this.showFront(undefined)
    }
    for (const bucket of this.contrib.values()) if (bucket.has('perform')) bucket.set('perform', {})
    if (source) this.refreshPose()
    else {
      if (this.postureNow) this.writePosture(this.targetPosture())
      this.flushTransforms()
    }
  }

  /** Ask the pose source again without advancing time, and write the result. */
  refreshPose(): void {
    this.tickSource(0)
    this.flushTransforms()
  }

  private tickSource(dt: number): void {
    if (!this.source || !this.svg) return
    if (dt > 0 && this.postureNow) this.writePosture(easePosture(this.postureNow, this.targetPosture(), dt))
    const source = this.source
    const poses = source.tick(dt, {
      busy: this.speaking || this.playing.size > 0,
      spec: this.spec,
      has: (l) => !!this.layers[l],
      reduced: this.reduced,
      frame: this.frame,
      blink: this.opts.blink === true && !this.reduced,
    })
    // A callback during the tick may have taken the source away.
    if (this.source !== source) return
    this.showShut(!!source.eyesShut)
    this.showFront(source.front)
    // Emptied, not deleted, so a target the source has let go of is rewritten.
    for (const bucket of this.contrib.values()) if (bucket.has('perform')) bucket.set('perform', {})
    for (const t of Object.keys(poses) as MotionTarget[]) this.setContribution(t, 'perform', poses[t]!)
  }

  private showShut(shut: boolean): void {
    // Art redrawn mid-blink comes back with open lids, so look at them.
    const open = this.lids[0] && !this.lids[0].classList.contains('shut')
    if (shut !== this.sourceShut || (shut && open)) {
      this.sourceShut = shut
      this.setLids(shut)
    }
  }

  /**
   * Paint an arm in front of its later siblings (the head), and put it back.
   * A marker holds its place; a redraw of the art takes both away together.
   */
  private showFront(front: ReadonlySet<LayerName> | undefined): void {
    for (const name of ['nearArm', 'farArm'] as const) {
      const el = this.layers[name]
      const parent = el?.parentNode
      if (!el || !parent) continue
      const marker = Array.from(parent.childNodes).find((n) => n.nodeType === 8 && n.nodeValue === name)
      if (front?.has(name)) {
        if (!marker) {
          parent.insertBefore(el.ownerDocument.createComment(name), el)
          parent.appendChild(el)
        }
      } else if (marker) {
        parent.insertBefore(el, marker)
        marker.remove()
      }
    }
  }

  /** The frame as last requested, before easing. */
  get goal(): ActorFrame {
    return this.interp.goal
  }

  /** True while any channel is still travelling toward the goal. */
  get settling(): boolean {
    return this.interp.settling
  }

  /** Land every channel on its goal immediately — scene cuts, tests. */
  finish(): void {
    this.interp.finish()
    this.frame = this.interp.current
    this.syncFrame()
    if (this.source && this.svg) this.writePosture(this.targetPosture())
    // "Arrive now" includes the springs, or a finish() mid-wobble would still
    // be wobbling.
    this.tickSource(0)
    // a stride still fading out is over
    if (this.drivenGait() === null) this.tickLocomotion(1)
    this.tickMotion(0, true)
    this.flushTransforms()
  }

  /** Mount into a host element and start the idle + blink loops. */
  mount(host: HTMLElement): this {
    // A second mount moves the rig: nothing of the first one stays behind.
    const ended = this.host ? this.detach() : []
    this.destroyed = false
    this.host = host
    const rm = this.opts.reducedMotion ?? 'auto'
    this.reduced = rm === 'auto' ? prefersReducedMotion() : rm
    // Contributions staged before there were layers to route them to are
    // wrong: a posture applied before mount went to `.rig-body`, the no-torso
    // fallback, and stayed there.
    this.contrib.clear()
    this.postureNow = null
    this.render()
    this.tickSource(0)
    // The art is bare; a frame applied before mount lands on it now, not at
    // the next change.
    this.paint()
    // A callback from the frame's gesture may have destroyed it.
    if (this.destroyed) return this
    if (this.opts.blink && !this.reduced) this.scheduleBlink()
    if (!this.reduced) this.startLoop()
    if (rm === 'auto') this.unwatchReduced = watchReducedMotion((on) => this.setReduced(on))
    for (const run of ended) if (!this.destroyed) run.onEnd?.('interrupted')
    return this
  }

  /**
   * The OS setting changed while mounted. Turning reduced motion on lands
   * everything and stops the loop and blinks, leaving the rig as it would be
   * had it been mounted that way; turning it off starts them again.
   */
  private setReduced(on: boolean): void {
    if (on === this.reduced || !this.host) return
    this.reduced = on
    this.svg?.classList.toggle('ca-reduced', on)
    if (on) {
      if (this.blinkTimer) clearTimeout(this.blinkTimer)
      this.blinkTimer = null
      if (this.raf !== null) cancelAnimationFrame(this.raf)
      this.raf = null
      // What the loop wrote and nothing else will clear: a reduced-motion
      // mount never runs micro-motion or the gait driver at all.
      for (const bucket of this.contrib.values()) {
        bucket.delete('micro')
        bucket.delete('loco')
      }
      this.saccade = { x: 0, y: 0 }
      this.finish()
    } else {
      if (this.opts.blink) this.scheduleBlink()
      this.startLoop()
    }
  }

  /**
   * One animation loop for every procedural channel. Idle micro-motion writes
   * its contribution, then every dirty target is recomposed and written once —
   * so breathing and posture stack instead of overwriting each other.
   */
  private startLoop(): void {
    if (this.raf !== null || typeof requestAnimationFrame !== 'function') return
    this.lastTick = performance.now()
    const loop = ++this.loop
    const step = (now: number): void => {
      // Paused: keep the frame armed so later applies still wait their turn.
      if (this.heldAt !== null) {
        this.lastTick = now
        if (loop === this.loop && this.raf !== null) this.raf = requestAnimationFrame(step)
        return
      }
      const dtMs = Math.min(now - this.lastTick, 100)
      this.lastTick = now
      try {
      // Checked *before* ticking so the tick that lands the last channel still
      // gets rendered; afterwards `settling` is false and the frame work is
      // skipped entirely rather than recomputed forever on a static pose.
      if (this.interp.settling) {
        this.frame = this.interp.tick(dtMs)
        this.syncFrame()
        // A callback may have destroyed it: the pose source is not asked again.
        if (this.destroyed) return
      }
      // Locomotion and micro-motion run regardless — a settled character still
      // walks and breathes. Both share this one clock, which is the point:
      // under CSS they were separate animations that drifted out of step.
      this.tickLocomotion(dtMs / 1000)
      const m = this.micro.tick(dtMs / 1000, this.frame)
      this.setContribution('torso', 'micro', m.torso)
      this.setContribution('head', 'micro', m.head)
      // Saccades are not a transform target, so they are written here rather
      // than composed: the iris carries a `transform` of its own that gaze owns
      // outright. Held on the instance so `updateGaze` — which also runs from
      // `syncFrame`, off this loop — sees the same value.
      this.saccade = m.gaze
      this.tickSource(dtMs / 1000)
      this.tickEase(dtMs)
      this.tickMotion(dtMs / 1000)
      this.updateGaze()
      this.flushTransforms()
      } finally {
        // A callback that throws must not stop the clock, and one that
        // destroyed or remounted the rig must not restart it.
        if (loop === this.loop && this.raf !== null) this.raf = requestAnimationFrame(step)
      }
    }
    this.raf = requestAnimationFrame(step)
  }

  /**
   * Record one source's contribution to a target. Falls back from `torso` to
   * `body` so characters not yet converted to layers still breathe.
   */
  private setContribution(target: TransformTarget, source: string, pose: Pose): void {
    const key = target === 'torso' && !this.layers.torso ? 'body' : target
    let bucket = this.contrib.get(key)
    if (!bucket) {
      bucket = new Map()
      this.contrib.set(key, bucket)
    }
    bucket.set(source, pose)
  }

  private targetEl(t: TransformTarget): SVGElement | null {
    if (t === 'root') return this.root
    if (t === 'body') return this.svg?.querySelector<SVGElement>('.rig-body') ?? null
    return this.layers[t] ?? null
  }

  /** Compose every target's sources and write the result. */
  private flushTransforms(): void {
    for (const [target, sources] of this.contrib) {
      const el = this.targetEl(target)
      if (el) el.style.transform = poseToTransform(composePoses(sources.values()))
    }
  }

  /**
   * Swap to a different character (keeps the current frame's behaviour).
   * `apply({ character: slug })` does the same for a built-in character; this
   * is the way to switch to a custom spec.
   */
  setCharacter(spec: CharacterSpec): void {
    this.spec = spec
    this.engine.settings = resolveMotion(spec.motion, this.opts.motion, this.motionOverrides)
    this.apply({ character: spec.slug })
  }

  /**
   * Run the motion engine and stage its output as each target's `motion`
   * contribution. Does not flush; the caller does.
   *
   * `snap` — or any state where motion must hold still or cannot be seen:
   * reduced motion, no loop, a pinned gait, a held scrub — lands every spring
   * on its target, so a frozen frame shows the at-rest pose and never a wobble
   * caught mid-swing.
   */
  private tickMotion(dt: number, snap = false): void {
    if (!this.svg) return
    const still = snap || this.reduced || this.raf === null ||
      this.pinnedPhase !== null || this.scrubbing.size > 0
    const now = this.lastTick
    this.cssGestures = this.cssGestures.filter((g) => now - g.start <= g.action.dur * 1000)
    const out = this.engine.tick(dt, {
      frame: this.frame,
      gaze: this.intentGaze(),
      has: (l) => !!this.layers[l],
      pose: (t) => this.basePose(t),
    }, still)
    for (const bucket of this.contrib.values()) bucket.delete('motion')
    for (const t of Object.keys(out.poses) as MotionTarget[]) {
      this.setContribution(t, 'motion', out.poses[t]!)
    }
    if (out.faceX !== this.faceX) {
      this.faceX = out.faceX
      this.updateEyes()
      this.updateBrow()
      this.updateFace()
    }
    this.updateShade(out.shade)
    if (out.blink && this.opts.blink && !this.reduced) this.blink()
  }

  /** {@link tickMotion} at rest, when nothing else will tick it. */
  private settleMotionIfStill(): void {
    if (this.reduced || this.raf === null) {
      this.tickMotion(0, true)
      this.flushTransforms()
    }
  }

  /**
   * A target's pose from every source except the motion engine — what the
   * springs chase. CSS gestures and the CSS gait fallback do not pass through
   * the contribution table, so they are sampled from the same data that built
   * their keyframes; without that a soft ear would sit rigid through a jump.
   */
  private basePose(t: MotionTarget): Pose {
    const key = t === 'torso' && !this.layers.torso ? 'body' : t
    const parts: Pose[] = []
    const bucket = this.contrib.get(key)
    if (bucket) for (const [src, p] of bucket) if (src !== 'motion') parts.push(p)
    const now = this.lastTick
    for (const g of this.cssGestures) {
      if (g.target !== t) continue
      const u = (now - g.start) / (g.action.dur * 1000)
      if (u >= 0 && u <= 1) parts.push(sampleAction(g.action, u))
    }
    if (t === 'root' && this.rootLoco) {
      const r = this.rootLoco
      parts.push(samplePhase(LOCO_FALLBACK_POSES[r.loco], wrapPhase((now - r.start) / 1000 / r.dur)))
    }
    return composePoses(parts)
  }

  /** Where the eyes are told to look: frame gaze plus emotion bias, no saccade. */
  private intentGaze(): { x: number; y: number } {
    return lookTarget(this.frame, this.opts.emotions)
  }

  /** Tag the layers the secondary springs own, so their CSS transition is off. */
  private markSpringLayers(): void {
    const live = !this.reduced && typeof requestAnimationFrame === 'function'
    const soft = new Set(live ? this.engine.softLayers((l) => !!this.layers[l]) : [])
    for (const [n, el] of Object.entries(this.layers) as [LayerName, SVGElement][]) {
      el.classList.toggle('ca-spring', soft.has(n))
    }
  }

  /** The mouth rides the face slide; see {@link tickMotion}. */
  private updateFace(): void {
    if (this.mouthG) this.mouthG.style.transform = this.faceX ? `translate(${this.faceX.toFixed(3)}px,0px)` : ''
    for (const line of this.lines) line.style.transform = this.faceX ? `translate(${this.faceX.toFixed(3)}px,0px)` : ''
    for (const lid of this.lids) {
      const cx = Number(lid.getAttribute('data-cx')) + this.faceX
      const cy = lid.getAttribute('cy')
      lid.setAttribute('cx', cx.toFixed(3))
      lid.style.transformOrigin = `${cx.toFixed(3)}px ${cy}px`
    }
  }

  /**
   * Slide each radial gradient's highlight against the turn: as the body yaws
   * toward the light it catches it on the far side. The authored `cx` is the
   * yaw-0 value and is restored verbatim at 0.
   */
  private updateShade(yaw: number): void {
    const d = this.engine.settings.depth
    const amt = d ? d.shade : 0
    const v = Math.round(yaw * amt * 100) / 100
    if (v === this.lastShade) return
    this.lastShade = v
    for (const g of this.grads) {
      if (v === 0) {
        if (g.orig === null) g.el.removeAttribute('cx')
        else g.el.setAttribute('cx', g.orig)
      } else {
        g.el.setAttribute('cx', `${(g.base - v).toFixed(2)}%`)
      }
    }
  }

  /**
   * Retune the emotion presets live. Overrides don't change the art key, so we
   * force a full re-render (the squint/widen/brow are baked into the art), then
   * re-apply the live channels. Used by editor UIs for instant preview.
   */
  /** Which way {@link turnTo} last pointed it. */
  get heading(): Heading {
    return this.headingGoal
  }

  /**
   * There is no side drawing, so the picture does not change: this is here so
   * that one command list drives both renderers. `ActorFrame.facing` still
   * mirrors the drawing.
   */
  turnTo(heading: Heading): void {
    if (!HEADINGS.includes(heading)) {
      this.opts.onInvalidFrame?.({ channel: 'heading', value: heading, kept: this.headingGoal })
      return
    }
    this.headingGoal = heading
  }

  setEmotions(emotions?: EmotionOverrides): void {
    this.opts.emotions = emotions
    this.lastArtKey = ''
    this.syncFrame()
  }

  /** Full render — only when the drawn art changes. Re-caches rig hooks. */
  private render(): void {
    if (!this.host) return
    this.mouth = this.mouthMarkup = null
    // Before the markup: it decides how that markup's styles can be applied.
    ensureCSS(styleRootOf(this.host))
    writeMarkup(this.host, namespaceIds(
      renderArtSVG(this.spec, this.frame, this.opts.size, this.opts.emotions), this.uid))
    this.svg = this.host.querySelector('svg')
    if (!this.svg) return
    // Again on every render: a host mounted while detached and attached into a
    // shadow root later only gets the rules there from here.
    ensureCSS(styleRootOf(this.svg))
    this.svg.classList.add('ca-svg')
    this.svg.classList.toggle('ca-reduced', this.reduced)
    this.mouthG = this.svg.querySelector('.mouthG')
    this.irises = Array.from(this.svg.querySelectorAll('.iris'))
    this.lidsLo = Array.from(this.svg.querySelectorAll('.lidLo'))
    this.eyeGs = Array.from(this.svg.querySelectorAll('.eyeG'))
    this.browsG = this.svg.querySelector('.browsG')
    this.root = this.svg.querySelector('.rig-root')
    this.mood = this.svg.querySelector('.rig-mood')
    this.layers = {}
    for (const n of ['shadow', 'accBack', 'tail', 'farArm', 'farLeg', 'torso',
      'nearLeg', 'nearArm', 'earL', 'earR', 'head', 'torsoFront', 'accFront'] as LayerName[]) {
      const el = this.svg.querySelector<SVGElement>(`.lyr-${n}`)
      if (el) this.layers[n] = el
    }
    // Shading: only percentage (or default 50%) centres can be slid; a
    // userSpaceOnUse gradient in absolute units is left exactly as authored.
    this.grads = []
    for (const el of Array.from(this.svg.querySelectorAll('defs radialGradient'))) {
      const orig = el.getAttribute('cx')
      const m = orig === null ? ['', '50'] : /^(-?[\d.]+)%$/.exec(orig)
      if (m) this.grads.push({ el, base: Number(m[1]), orig })
    }
    this.lastShade = 0
    this.faceX = 0
    this.rootAnim = ''
    this.rootLoco = null
    this.injectLids()
    this.markSpringLayers()
    this.replayGestures()
    this.lastArtKey = this.artKey(this.frame)
  }

  /**
   * A full redraw replaces the layers a gesture is animating. Carry each one
   * over to the new elements, at the point in its timeline it had reached.
   */
  private replayGestures(): void {
    const svg = this.svg!
    for (const [g, run] of this.playing) {
      if (run.slug === this.spec.slug) {
        const plan = this.planFor(g)
        if (plan && plan.mode !== 'blocked') this.placeArms(g, plan)
      }
      for (const part of run.parts) {
        if (this.owners.get(part.el) !== run) continue
        // The old element is gone either way; another character's is not taken.
        this.owners.delete(part.el)
        if (run.slug !== this.spec.slug) continue
        const el = svg.querySelector<SVGElement>(`.${part.layer}`)
        if (!el) continue
        part.el = el
        this.owners.set(el, run)
        el.style.animation = ensureAction(styleRootOf(svg), part.name, part.action)
        el.style.animationComposition = part.add ? 'add' : ''
        el.style.animationDelay = `${-((this.heldAt ?? performance.now()) - run.start) / 1000}s`
      }
    }
  }

  /**
   * Blink lids over each eye, positioned from the spec's eye anchors.
   *
   * **Parented to whatever the eyes themselves are drawn into**, so the lids
   * inherit exactly the transforms the eyes do. Anything else desynchronises
   * them the moment something moves:
   *
   *   - Appended to the `<svg>` root, they landed on the wrong eyes when facing
   *     left, because the facing flip mirrors `.rig-flip` and not the root.
   *   - Appended to `.rig-flip`, they sat *outside* all three transform
   *     carriers — `.rig-root` (locomotion), `.rig-body` (gesture and squash)
   *     and `.rig-mood` (emotion idle). For a character with a head layer that
   *     was invisible, since the head layer was used instead. For the two
   *     characters with no head layer (Boomi, Simorgh) it meant a blink during a
   *     walk, a gesture or any non-neutral posture closed the lid over empty
   *     art-space while the eyes had moved away.
   *
   * Reading the parent off `.eyeG` is correct by construction for both cases:
   * a head layer if there is one, the torso or the mood group if there is not.
   * Appending puts the lid after the eye art, which is the paint order an
   * overlay needs.
   */
  private injectLids(): void {
    if (!this.svg) return
    const eyeParent = this.eyeGs[0]?.parentNode as SVGElement | null | undefined
    const parent = eyeParent ?? this.layers.head ?? this.svg.querySelector<SVGElement>('.rig-flip') ?? this.svg
    const ns = 'http://www.w3.org/2000/svg'
    const { x, y, r } = this.spec.eyes
    this.lines = []
    this.lids = x.map((cx, i) => {
      const el = document.createElementNS(ns, 'ellipse')
      el.setAttribute('class', 'blinkLid')
      el.setAttribute('cx', String(cx))
      el.setAttribute('data-cx', String(cx))
      el.setAttribute('cy', String(y))
      el.setAttribute('rx', String(r * 1.3))
      el.setAttribute('ry', String(r * 1.5))
      el.setAttribute('fill', this.spec.lidColor)
      el.style.transformOrigin = `${cx}px ${y}px`
      // An eye the emotion already draws closed has nothing to blink.
      if (this.eyeGs[i]?.hasAttribute('data-shut')) el.setAttribute('display', 'none')
      parent.appendChild(el)
      // The closed eye itself, the same curve the drawn-shut eyes and 3D use.
      const line = document.createElementNS(ns, 'path')
      line.setAttribute('class', 'blinkLine')
      line.setAttribute('d', `M${cx - r * 1.05} ${y - r * 0.25} Q ${cx} ${y + r * 1.25} ${cx + r * 1.05} ${y - r * 0.25}`)
      line.setAttribute('stroke', '#2a1a12')
      line.setAttribute('stroke-width', String(r * 0.36))
      line.setAttribute('stroke-linecap', 'round')
      line.setAttribute('fill', 'none')
      if (this.eyeGs[i]?.hasAttribute('data-shut')) line.setAttribute('display', 'none')
      parent.appendChild(line)
      this.lines.push(line as unknown as SVGElement)
      return el as unknown as SVGElement
    })
  }

  private artKey(f: ActorFrame): string {
    return artKeyOf(f)
  }

  /**
   * Live squint / widen, driven straight from the current intensity.
   *
   * Both used to be baked into the drawn eye geometry, which forced
   * `intensity` into the art cache key — so smoothly interpolating it would
   * have triggered a full `innerHTML` re-render at every quantisation step.
   *
   * Now the art is drawn at the unscaled radius and *both* channels are live:
   * widen is a scale on the `.eyeG` wrapper (so sclera, iris, catchlights and
   * lid grow together and cannot drift apart), squint is the lower lid's `ry`.
   * Baking widen while tracking the lid live would have left the eye stuck at
   * whatever intensity happened to be current at the last re-render.
   */
  private updateEyes(): void {
    const e = resolveEmotion(this.frame.emotion, this.opts.emotions)
    const k = Math.max(0, Math.min(1, this.frame.intensity))
    const squint = e.squint * k
    const wide = e.wide * k
    const s = eyeWidenScale(wide)
    for (const g of this.eyeGs) {
      const cx = Number(g.getAttribute('data-cx'))
      const cy = Number(g.getAttribute('data-cy'))
      if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue
      // The face slide goes outside the widen, so the eye scales about its own
      // centre wherever it has slid to. Omitted at 0 to keep the plain form.
      const slide = this.faceX ? `translate(${this.faceX.toFixed(3)} 0) ` : ''
      g.setAttribute('transform', slide + eyeWidenTransform(cx, cy, s))
    }
    for (const lid of this.lidsLo) {
      const r = Number(lid.getAttribute('data-lr'))
      if (!Number.isFinite(r) || r <= 0) continue
      lid.setAttribute('ry', eyeLidRy(r, squint, wide).toFixed(3))
    }
  }

  /**
   * Request a frame. This sets the *goal*; the loop eases toward it, so the DOM
   * does not necessarily match `frame` when this returns.
   *
   * Channels with no delay and no duration (viseme, emotion, facing) still land
   * synchronously inside `target()`, so lip-sync stays tight and a caller can
   * read the result immediately. With no loop running — reduced motion, or no
   * `requestAnimationFrame` at all — everything lands at once instead of
   * silently never arriving.
   */
  apply(frame: Partial<ActorFrame>): void {
    if (this.destroyed) return
    // Before anything else: a name the library does not have would otherwise
    // reach a lookup deep in render() and throw there, losing the whole
    // performance to one bad word.
    // One report may destroy this; the other channels have nothing to say then.
    let clean = sanitizeFrame(frame, this.frame, (issue) => {
      if (!this.destroyed) this.opts.onInvalidFrame?.(issue)
    })
    // A frame that names another character switches to it (PW-01) — a driver
    // that serialises frames has no other way to ask. An unknown name keeps
    // the current character, like every other channel.
    if (clean.character !== undefined && clean.character !== this.spec.slug) {
      const spec = knownCharacter(clean.character)
      if (spec) this.setCharacter(spec)
      else {
        if (!this.destroyed) this.opts.onInvalidFrame?.({ channel: 'character', value: clean.character, kept: this.spec.slug })
        clean = { ...clean, character: this.spec.slug }
      }
    }
    // A gesture starts when the driver's value changes, not each time it
    // arrives (PW-05): `{ gesture: 'wave' }` kept in every frame waves once.
    // To repeat one, send `null` in between or call playGesture().
    if (clean.gesture !== undefined) {
      if (clean.gesture === this.sentGesture) {
        const { gesture: _, ...rest } = clean
        clean = rest
      } else this.sentGesture = clean.gesture
    }
    this.commit(clean)
  }

  /** Target a sanitized frame. The rig's own channel writes come in here, not through {@link apply}. */
  private commit(clean: Partial<ActorFrame>): void {
    this.interp.target(clean)
    if (this.interp.settling) this.settledFired = false
    if (this.reduced || this.raf === null) this.interp.finish()
    else if (this.heldAt !== null) this.interp.land('mouthOpen')
    this.frame = this.interp.current
    this.syncFrame()
  }

  /** Push the current (already eased) frame into the DOM. */
  private syncFrame(): void {
    if (this.destroyed) return
    this.paint()
    if (this.destroyed) return
    this.opts.onFrame?.(this.frame)
    if (this.destroyed) return
    // Armed by apply(), so arrival fires exactly once per transition — and an
    // apply() that changes nothing never arms it at all.
    if (!this.interp.settling && !this.settledFired) {
      this.settledFired = true
      this.opts.onSettled?.(this.frame)
    }
  }

  /** Write every live channel of the current frame onto the art. */
  private paint(): void {
    const key = this.artKey(this.frame)
    if (key !== this.lastArtKey) this.render()
    this.updateMouth()
    this.updateGaze()
    this.updateBrow()
    this.updateEyes()
    this.updatePosture()
    this.updateMotion()
    this.settleMotionIfStill()
    if (this.heldAt !== null) this.holdAnimations()
  }

  /**
   * Lay an effect's pose over the drawing; `null` takes it off. See `effect()`.
   *
   * @internal
   */
  act(pose: ActPose | null): void {
    this.acting = pose
    if (this.destroyed) return
    // `scale` sits beside `transform`, so the mood's own movement is untouched.
    if (this.mood) this.mood.style.scale = pose?.inhale ? `1 ${(1 + 0.035 * pose.inhale).toFixed(4)}` : ''
    this.updateMouth()
  }

  private updateMouth(): void {
    if (!this.mouthG) return
    this.mouth ??= this.spec.render({
      emotion: resolveEmotion(this.frame.emotion, this.opts.emotions),
      intensity: this.frame.intensity,
    }).mouth
    // An effect's open mouth goes the way a spoken one does; speech comes first.
    const act = this.speaking ? null : this.acting
    const shape = act ? (act.mouth < 0.45 ? 'u' : 'aa') : this.frame.viseme
    const markup = drawMouth(this.mouth, VISEMES[shape], act ? act.mouth : this.frame.mouthOpen, {
      mouth: resolveEmotion(this.frame.emotion, this.opts.emotions).mouth,
      intensity: this.frame.intensity,
      speaking: this.speaking || !!act,
      size: mouthSize(this.spec),
      full: this.spec.mouths === 'full',
      lip: this.spec.lipColor,
    })
    // Most ticks move nothing in the mouth; rewriting it anyway reparsed it.
    if (markup === this.mouthMarkup) return
    this.mouthMarkup = markup
    this.mouthG.innerHTML = markup
  }

  /**
   * Where the eyes point, from three sources that stack:
   *
   *   1. the frame's `gaze` — what the driver asked for, and always dominant;
   *   2. the emotion's own `gaze`, scaled by intensity — `shy` looks away
   *      without being told to, so a driver that never touches gaze still gets
   *      eyes that mean something;
   *   3. the idle saccade — the eyes are never perfectly still, even fixated.
   *
   * Clamped to ±1 because past that the iris leaves the sclera and the eye
   * reads as pointing at nothing. The clamp is on the *sum*, so an emphatic
   * driver gaze quietly absorbs the emotion bias rather than fighting it.
   */
  private updateGaze(): void {
    const { r } = this.spec.eyes
    const g = lookTarget(this.frame, this.opts.emotions, this.saccade)
    const dx = g.x * r * 0.5
    const dy = g.y * r * 0.5
    for (const iris of this.irises) iris.style.transform = `translate(${dx}px,${dy}px)`
  }

  private updateBrow(): void {
    if (!this.browsG) return
    const y = -this.frame.browRaise * 5
    // translateY stays its own function whatever the slide, so the vertical
    // channel keeps one spelling for anything that reads it back.
    const slide = this.faceX ? `translateX(${this.faceX.toFixed(3)}px) ` : ''
    this.browsG.style.transform = `${slide}translateY(${y}px)`
  }

  /**
   * The silhouette half of an emotion: spine curve, shoulder sink, head tilt,
   * ear droop, tail carriage, arm hang. Static transforms on the layer groups —
   * this is a held pose, not an animation, so it eases via the CSS transition
   * and costs nothing per frame.
   *
   * A walk cycle animates the limb layers, and a running animation outranks
   * these inline transforms; during `walk` the arms and legs belong to the
   * cycle, while spine/head/ears/tail keep posing. That is the intended split.
   */
  private targetPosture(): Required<PostureSpec> {
    return resolvePosture(this.frame.emotion, this.frame.intensity, this.spec.posture)
  }

  private writePosture(p: Required<PostureSpec>): void {
    this.postureNow = p
    const poses = posturePoses(p)
    for (const l of Object.keys(poses) as LayerName[]) this.setContribution(l as TransformTarget, 'posture', poses[l]!)
  }

  private updatePosture(): void {
    // Under a performer with the clock running, `tickSource` eases it in.
    if (this.source && this.raf !== null && !this.reduced && this.postureNow) return
    this.writePosture(this.targetPosture())
    // Write immediately: when the loop is off (reduced motion, SSR-ish hosts)
    // posture is still a held pose that must land.
    this.flushTransforms()
  }

  private updateMotion(): void {
    if (!this.svg) return
    const speed = Math.max(0.3, this.frame.speed)
    const mood = MOOD_ANIM[this.frame.emotion]
    if (this.mood) {
      // A performer brings its own body motion, and a CSS animation that changes
      // with the emotion restarts mid-swing: the whole character would jump.
      this.mood.style.animation = mood && !this.source
        ? `${mood.name} ${(mood.dur / speed).toFixed(2)}s ease-in-out ${mood.once ? '1' : 'infinite'}`
        : ''
    }
    const loco = LOCO_ANIM[this.frame.locomotion]
    if (this.root) {
      // The CSS body animation is the *fallback*. A phase-driven character gets
      // its bob from the gait table instead; leaving this on would double it,
      // and a running animation would outrank the driver's inline transform.
      const css = loco && this.drivenGait() === null
      const animation = css ? `${loco.name} ${(loco.dur / speed).toFixed(2)}s linear infinite` : ''
      // Compared against what was last *assigned*, not read back: the style
      // object may normalise the shorthand and would restart the clock.
      if (animation !== this.rootAnim) {
        this.rootAnim = animation
        const l = this.frame.locomotion
        this.rootLoco = css && (l === 'walk' || l === 'fly')
          ? { loco: l, dur: loco.dur / speed, start: this.lastTick }
          : null
      }
      this.root.style.animation = animation
    }
    // The classes stay on for every character: they are the state marker
    // consumers style against, and the hook the unlayered wing rules need.
    this.svg.classList.toggle('loco-fly', this.frame.locomotion === 'fly')
    this.svg.classList.toggle('loco-walk', this.frame.locomotion === 'walk')
    this.svg.classList.toggle('loco-roll', this.frame.locomotion === 'roll')
    // syncFrame runs every tick of a transition, so only a *change* of gesture
    // starts one — otherwise the animation would restart 60 times a second.
    const g = this.frame.gesture
    if (g && g !== this.lastGesture) this.playGesture(g)
    this.lastGesture = g
  }

  /**
   * Which gait the phase driver is handling this frame, or null if the
   * character has no limb layers for it (fallback) or is idle.
   *
   * Exposed on the instance rather than inlined so the fallback decision has
   * exactly one definition — the render path and the CSS gate must never
   * disagree about it.
   */
  private drivenGait(): GaitName | null {
    const l = this.frame.locomotion
    if (l !== 'walk' && l !== 'fly' && l !== 'roll') return null
    // Structural capability *and* declared eligibility — see `drivesGait`.
    const has = (t: LocoTarget) => t === 'root' || t === 'torso' || !!this.layers[t]
    return drivesGait(l, has, this.spec.gaits) ? l : null
  }

  /**
   * Hold the gait cycle at one phase, or `null` to let it run again.
   *
   * This is a review tool: a walk cycle is eight frames of decision that go by
   * in half a second, and "is the far leg passing through at the right moment"
   * cannot be answered at speed. It exists on the rig rather than in the studio
   * because there is exactly one correct way to freeze a gait and it depends on
   * how the character is driven — a phase-driven character has its pose written
   * inline every tick, while a fallback character is running a CSS animation on
   * `.rig-root`, and pausing one does nothing for the other. Both are handled
   * here so nothing downstream has to know which case it is looking at.
   *
   * Returns how the freeze was achieved, which the caller may want to show:
   * `'phase'`, `'css'`, or `'none'` when the character is not moving at all.
   *
   * The CSS-fallback branch has two implementations. Normally `animation-delay`
   * seeks into the timeline and `animation-play-state:paused` holds it there.
   * Under reduced motion that hold is invisible: `RIG_CSS`'s
   * `animation:none!important` cannot tell a paused animation from a running
   * one, so it kills both, and a reviewer scrubbing a reduced-motion browser
   * would see nothing rather than the requested frame. There, `LOCO_FALLBACK_POSES`
   * is sampled instead and the pose is written straight to `.rig-root`'s
   * `transform` — the one path `!important` cannot veto.
   */
  pinGaitPhase(phase: number | null): 'phase' | 'css' | 'none' {
    this.pinnedPhase = phase === null ? null : wrapPhase(phase)
    const driven = this.drivenGait()
    if (this.root) {
      if (driven === null && phase !== null && this.frame.locomotion !== 'idle') {
        const loco = this.frame.locomotion
        if (this.reduced && (loco === 'walk' || loco === 'fly')) {
          this.root.style.animationDelay = ''
          this.root.style.animationPlayState = ''
          this.root.style.transform = poseToTransform(samplePhase(LOCO_FALLBACK_POSES[loco], this.pinnedPhase as number))
          return 'css'
        }
        // The CSS-fallback case. `animation-delay` is negative on purpose: it
        // starts the animation that far into its own timeline, which — paused —
        // is exactly "show me this frame".
        const dur = this.rootAnimationDuration()
        this.root.style.transform = ''
        this.root.style.animationDelay = `${-phase * dur}s`
        this.root.style.animationPlayState = 'paused'
        return 'css'
      }
      this.root.style.animationDelay = ''
      this.root.style.animationPlayState = ''
      this.root.style.transform = ''
    }
    if (phase !== null && driven !== null) {
      // Publish immediately: a paused rig may not tick again, and a scrub that
      // only takes effect on the next frame reads as a broken control.
      this.loco.pin(this.pinnedPhase as number)
      this.writeGait()
      this.tickMotion(0, true)
      this.flushTransforms()
      return 'phase'
    }
    return driven === null && this.frame.locomotion === 'idle' ? 'none' : 'phase'
  }

  /** The duration the CSS body-gait rule runs for, read off the rule the rig set. */
  private rootAnimationDuration(): number {
    const m = /\s([\d.]+)s/.exec(this.root?.style.animation ?? '')
    return m?.[1] ? Number(m[1]) : 1
  }

  /** Advance the gait cycle and publish one pose per driven layer. */
  private tickLocomotion(dt: number): void {
    const gait = this.drivenGait()
    this.loco.advance(dt, gait, Math.max(0.3, this.frame.speed), this.gaitTable(gait))
    // A pinned phase overrides whatever the advance produced. Advancing first
    // and then overwriting — rather than skipping the advance — keeps the
    // driver's own state consistent, so releasing the pin resumes from where
    // the scrub left off instead of snapping back.
    if (this.pinnedPhase !== null && gait !== null) this.loco.pin(this.pinnedPhase)
    // Written every tick including idle, where the driver returns identity:
    // that is what clears the last stride's pose when the character stops.
    this.writeGait()
  }

  /** Publish the driver's pose on every layer a gait may move. */
  private writeGait(): void {
    for (const t of LOCO_TARGETS) {
      if (t !== 'root' && t !== 'torso' && !this.layers[t]) continue
      this.setContribution(t, 'loco', this.loco.pose(t))
    }
    if (!this.spec.walkStyle) return
    for (const t of FOLLOW_TARGETS) if (this.layers[t]) this.setContribution(t, 'loco', this.loco.pose(t))
  }

  private gaitTable(gait: GaitName | null) {
    return gait === 'walk' && this.spec.walkStyle === 'weighted' ? WEIGHTED_WALK : undefined
  }

  /**
   * Play a one-shot gesture.
   *
   * The plan — which layers move, or whether the whole body stands in, or
   * whether the gesture is refused outright — is decided by {@link planGesture}
   * from this character's layers and this frame's locomotion. The rig only
   * carries it out.
   *
   * Multi-part gestures (a clap is two arms) start in the same tick and share
   * one timeout, so they cannot drift apart by a frame.
   *
   * Under reduced motion the channel resolves at once instead of holding for
   * the action's nominal duration. `RIG_CSS` already prevents the CSS
   * animation this method starts from ever being seen, so waiting out `dur`
   * would only be an invisible hold — the same reason `apply()` snaps every
   * other channel there rather than leaving it to travel unseen.
   */
  playGesture(g: Gesture, opts: PlayGestureOptions = {}): void {
    // A destroyed rig calls nothing: a chain of gestures ends here.
    if (this.destroyed) return
    const onEnd = opts?.onEnd
    if (!this.svg) return onEnd?.('skipped')
    const svg = this.svg
    const plan = this.planFor(g)
    // onInvalidFrame may have destroyed it, as may any callback below.
    if (this.destroyed) return
    if (plan === null) return onEnd?.('skipped')
    if (plan.mode === 'blocked') {
      // Refused, not deferred — but the channel must still clear, or the frame
      // holds a gesture that will never play and the next apply() of the same
      // gesture would be a no-op change.
      this.clearGesture(g)
      if (this.destroyed) return
      this.opts.onGestureBlocked?.(g, plan.reason)
      if (this.destroyed) return
      return onEnd?.('blocked')
    }
    if (this.reduced) {
      this.clearGesture(g)
      if (this.destroyed) return
      return onEnd?.('skipped')
    }

    const suffix = plan.mode === 'fallback' ? '_fb' : ''
    const run: PlayingGesture = { onEnd, slug: this.spec.slug, start: this.heldAt ?? performance.now(), parts: [] }
    let dur = 0
    this.placeArms(g, plan)
    for (const part of plan.parts) {
      const el = svg.querySelector<SVGElement>(`.${part.layer}`)
      // An extra never takes a layer from a gesture that is using it.
      if (!el || (part.optional && this.owners.has(el))) continue
      const name = `caG_${g}_${part.layer}${suffix}${this.ownArms(g)}`
      const animation = ensureAction(styleRootOf(svg), name, part.action)
      // Restart even if the same gesture is still playing.
      el.style.animation = 'none'
      void el.getBoundingClientRect()
      el.style.animation = animation
      // Set either way: the shorthand leaves this one alone.
      el.style.animationComposition = part.add ? 'add' : ''
      run.parts.push({ layer: part.layer, el, name, action: part.action, add: part.add })
      this.owners.set(el, run)
      dur = Math.max(dur, part.action.dur)
      const target = gestureTarget(part.layer)
      if (target) {
        this.dropEase(target)
        this.cssGestures = this.cssGestures.filter((c) => c.target !== target)
        this.cssGestures.push({ target, action: part.action, start: this.heldAt ?? this.lastTick })
      }
    }
    if (!run.parts.length) {
      this.clearGesture(g)
      if (this.destroyed) return
      return onEnd?.('skipped')
    }

    const prev = this.playing.get(g)
    this.playing.set(g, run)
    this.later(() => {
      // Restarted since: the newer run owns these layers and the clear. This
      // timer used to strip the restarted animation partway through.
      if (this.playing.get(g) !== run) return
      this.playing.delete(g)
      let mine = false
      // By ownership, not by comparing `style.animation`: browsers rewrite the
      // shorthand they are given, so it never reads back as assigned.
      for (const { el } of run.parts) {
        if (this.owners.get(el) !== run) continue
        this.owners.delete(el)
        el.style.animation = ''
        mine = true
        this.lowerArm(el)
      }
      this.clearGesture(g)
      if (this.destroyed) return
      // Every part taken over by another gesture means this one was cut off.
      onEnd?.(mine ? 'done' : 'interrupted')
    }, dur * 1000)
    if (this.heldAt !== null) this.holdAnimations()
    // Last, with this run fully booked: it may throw or call back in.
    prev?.onEnd?.('interrupted')
  }

  /**
   * End every gesture now playing, one started through `frame.gesture` too:
   * each `onEnd` is told `'interrupted'`, the gesture channel clears and the
   * parts ease to rest in about 0.2 s. At once when paused or under reduced
   * motion. Does nothing when no gesture is playing.
   */
  stopGesture(): void {
    if (this.destroyed) return
    const runs = [...this.playing.values()]
    const held = this.heldAt !== null
    // A paused character goes to rest at once, a stop already easing included.
    const settle = held && this.easing.size > 0
    if (held) this.dropEase()
    if (runs.length) {
      const now = this.heldAt ?? performance.now()
      const poses = new Map<TransformTarget, Pose>()
      const stopped = new Set<Element>()
      for (const run of runs) {
        for (const part of run.parts) {
          if (this.owners.get(part.el) !== run) continue
          this.owners.delete(part.el)
          // Where the drawing really is: a CSS animation starts a frame after it is set.
          const shown = part.el.getAnimations?.().find((a) => (a as CSSAnimation).animationName === part.name)?.currentTime
          part.el.style.animation = ''
          part.el.style.animationDelay = ''
          stopped.add(part.el)
          const target = gestureTarget(part.layer)
          if (!target) continue
          this.cssGestures = this.cssGestures.filter((c) => c.target !== target)
          const u = (typeof shown === 'number' ? shown : now - run.start) / (part.action.dur * 1000)
          const pose = sampleAction(part.action, Math.max(0, Math.min(1, u)))
          // An added part sits on top of the rest of the pose, which easeFrom takes off again.
          poses.set(target, part.add ? composePoses([pose, ...(this.contrib.get(target)?.values() ?? [])]) : pose)
        }
      }
      // Playing one of these again on resume() would bring it back.
      this.heldAnimations = this.heldAnimations.filter((a) => !stopped.has((a.effect as KeyframeEffect | null)?.target!))
      this.playing.clear()
      if (!held && !this.reduced && this.raf !== null) this.easeFrom(poses)
    }
    if ((runs.length || settle) && (held || this.reduced || this.raf === null)) this.tickMotion(0, true)
    if (runs.length || settle) this.flushTransforms()
    try {
      if (this.interp.goal.gesture !== null) this.commit({ gesture: null })
    } finally {
      // Told even if the app's `onFrame` threw.
      reportAll(runs.flatMap((run) => run.onEnd ?? []), 'interrupted', () => this.destroyed)
    }
  }

  /**
   * Carry each target on from where its gesture left it. The animation replaced
   * the target's own transform, so what is eased out is the difference.
   */
  private easeFrom(poses: Map<TransformTarget, Pose>): void {
    for (const [target, pose] of poses) {
      const key = target === 'torso' && !this.layers.torso ? 'body' : target
      this.dropEase(key)
      const base = composePoses(this.contrib.get(key)?.values() ?? [])
      const from: Pose = {
        x: (pose.x ?? 0) - base.x!, y: (pose.y ?? 0) - base.y!, z: (pose.z ?? 0) - base.z!,
        rot: (pose.rot ?? 0) - base.rot!, rotX: (pose.rotX ?? 0) - base.rotX!, rotY: (pose.rotY ?? 0) - base.rotY!,
        sx: (pose.sx ?? 1) / (base.sx || 1), sy: (pose.sy ?? 1) / (base.sy || 1),
      }
      this.easing.set(key, { from, t: 0 })
      this.setContribution(key, 'stop', from)
    }
  }

  private tickEase(dtMs: number): void {
    for (const [target, e] of this.easing) {
      e.t += dtMs
      const k = e.t / STOP_EASE
      if (k >= 1) this.dropEase(target)
      else this.setContribution(target, 'stop', fadePose(e.from, 1 - k * k * (3 - 2 * k)))
    }
  }

  /** Forget what is easing on `target`, or on every target. */
  private dropEase(target?: TransformTarget): void {
    for (const t of target ? [target] : [...this.easing.keys()]) {
      this.easing.delete(t)
      this.contrib.get(t)?.delete('stop')
    }
  }

  /**
   * Paint the arms in front of the body for a gesture whose hands meet there,
   * and put them back for any other. Call before the animations are set:
   * moving an element restarts whatever is running on it.
   */
  private placeArms(g: Gesture, plan: GesturePlan): void {
    if (plan.mode === 'blocked') return
    for (const part of plan.parts) {
      if (part.layer !== 'lyr-farArm' && part.layer !== 'lyr-nearArm') continue
      const el = this.svg!.querySelector<SVGElement>(`.${part.layer}`)
      if (!el) continue
      const arm = part.layer === 'lyr-farArm' ? 'farArm' : 'nearArm'
      const lift = plan.mode === 'parts' && !!GESTURES[g].meet && !this.spec.stacking?.front?.includes(arm)
      if (lift) this.liftArm(el)
      else this.lowerArm(el)
    }
  }

  private liftArm(el: SVGElement): void {
    const torso = el.closest('.lyr-torso')
    if (!torso || this.lifted.has(el)) return
    const mark = el.ownerDocument.createComment('arm')
    el.before(mark)
    torso.append(el)
    this.lifted.set(el, mark)
  }

  private lowerArm(el: SVGElement): void {
    this.lifted.get(el)?.replaceWith(el)
    this.lifted.delete(el)
  }

  /** A name suffix for keyframes that are this character's alone. */
  private ownArms(g: Gesture): string {
    const own = this.spec.gestureArms?.[g] || this.spec.armReach !== undefined
    return own ? `_${this.spec.slug}` : ''
  }

  /**
   * How this gesture would play right now — which layers, or why not.
   *
   * Shared by {@link playGesture} and {@link scrubGesture} so the two can never
   * disagree about routing. A studio that resolved the plan itself would be a
   * fourth copy of that decision, and the whole point of scrubbing is to watch
   * the thing that actually ships.
   */
  planFor(g: Gesture): GesturePlan | null {
    const svg = this.svg
    if (!svg) return null
    // `playGesture('dab')` reaches here without passing through `apply()`, so
    // the same courtesy has to be extended here: no plan rather than a throw.
    if (!isKnownGesture(g)) {
      this.opts.onInvalidFrame?.({ channel: 'gesture', value: g, kept: null })
      return null
    }
    return planGesture(
      g,
      this.frame.locomotion,
      this.drivenGait(),
      (layer) => !!svg.querySelector(`.${layer}`),
      this.spec.gestureFallback,
      this.spec,
    )
  }

  /**
   * Hold a gesture at a fraction of its timeline instead of playing it.
   *
   * `t` is 0..1 across the **whole** action, so `t = 0.1` lands inside the
   * derived anticipation and `t = 0.9` inside the settle — the beats that
   * appear in no `poses` array and that nobody had ever actually looked at
   * before this existed. `null` releases the hold.
   *
   * The mechanism is deliberately the real animation, paused: the same
   * `@keyframes` rule {@link playGesture} starts, with a negative
   * `animation-delay` to seek and `animation-play-state: paused` to hold. It
   * would have been easier to compute the pose with `sampleAction` and write it
   * inline — and it would have been a different thing. `sampleAction` is an
   * interpolator written in TypeScript; this is the browser's, which is the one
   * the user sees. Where they disagree (a keyframe list whose transform
   * functions do not match, so CSS falls back to matrix interpolation) the
   * browser is right by definition. `test/sample.test.mjs` binds the two so the
   * batch tooling can keep using the sampler with a known limit.
   *
   * Under reduced motion, the browser is not an option: `RIG_CSS`'s
   * `animation:none!important` cannot distinguish this paused hold from a
   * running animation and kills both, so a reviewer on a reduced-motion
   * browser would see nothing at all. There — and only there — this falls
   * back to `sampleAction`, writing the pose straight to the element's
   * `transform`, accepting the small fidelity gap documented on
   * {@link sampleAction} in exchange for the hold actually being visible.
   */
  scrubGesture(g: Gesture, t: number | null): GesturePlan | null {
    const svg = this.svg
    if (!svg) return null
    const plan = this.planFor(g)
    if (plan === null || plan.mode === 'blocked') return plan
    if (t === null) this.scrubbing.delete(g)
    else this.scrubbing.add(g)

    const suffix = plan.mode === 'fallback' ? '_fb' : ''
    if (t !== null) this.placeArms(g, plan)
    for (const part of plan.parts) {
      const el = svg.querySelector<SVGElement>(`.${part.layer}`)
      if (!el) continue
      // A scrub takes the element from whatever was playing on it.
      this.owners.delete(el)
      if (t === null) {
        el.style.animation = ''
        el.style.animationDelay = ''
        el.style.animationPlayState = ''
        el.style.transform = ''
        this.lowerArm(el)
        continue
      }
      const clamped = Math.max(0, Math.min(1, t))
      if (this.reduced) {
        el.style.animation = ''
        el.style.animationDelay = ''
        el.style.animationPlayState = ''
        const pose = sampleAction(part.action, clamped)
        const target = gestureTarget(part.layer)
        const under = part.add && target ? [...(this.contrib.get(target)?.values() ?? [])] : []
        el.style.transform = poseToTransform(composePoses([pose, ...under]))
        continue
      }
      const name = `caG_${g}_${part.layer}${suffix}${this.ownArms(g)}`
      // An added part plays on top of the transform that is there.
      // The held transform stays under it, as under a playing gesture.
      const target = gestureTarget(part.layer)
      el.style.transform = poseToTransform(composePoses([...((target && this.contrib.get(target)?.values()) || [])]))
      el.style.animation = ensureAction(styleRootOf(svg), name, part.action)
      el.style.animationComposition = part.add ? 'add' : ''
      el.style.animationDelay = `${-clamped * part.action.dur}s`
      el.style.animationPlayState = 'paused'
    }
    // A held frame shows the springs at rest, not frozen mid-swing. Staged
    // only: a flush here would overwrite the sampled pose written above.
    this.tickMotion(0, true)
    return plan
  }

  /**
   * Release the gesture channel — through the interpolator, which owns it.
   * Writing `this.frame` directly would be undone by the next tick.
   */
  private clearGesture(g: Gesture): void {
    if (this.interp.goal.gesture === g) this.commit({ gesture: null })
  }

  /**
   * Speak: a Persian or English string, or timed {@link VisemeCue}s from a
   * speech service (see `cuesFromWords` and the other adapters). Pass `audio`
   * to follow an `<audio>` element or an AudioContext; without it the wall
   * clock is used, `perViseme` ms per letter. See `textToVisemes` for how text
   * becomes shapes. A second call interrupts the first. After `destroy()`
   * nothing is spoken: the handle reports `stopped`.
   */
  speak(input: string | readonly VisemeCue[], options: number | SpeakOptions = {}): SpeechHandle {
    if (this.destroyed) return unspoken()
    const [said, opts] = speakArgs(input, options)
    const track = new SpeechTrack(said, { mouths: this.spec.mouths, ...opts }, (viseme, mouthOpen) => this.apply({ viseme, mouthOpen }))
    // In place before the old one ends: its `onEnd` may destroy the rig or
    // speak again, and either must be able to end this one.
    const previous = this.speech
    this.speech = track
    previous?.end('interrupted')
    if (!track.ended) {
      scheduleSpeech(track)
      // Spoken into a paused character: the first shape shows, then it waits.
      if (this.heldAt !== null) track.hold()
    }
    return track
  }

  /**
   * Autonomous blinking — rate and lid weight come from the emotion, and a
   * fraction of blinks come in pairs. Both are cheap and both read as alive.
   */
  private scheduleBlink(): void {
    if (this.blinkTimer) clearTimeout(this.blinkTimer)
    this.blinkTimer = null
    if (this.heldAt !== null) return
    const s = blinkStyle(this.frame.emotion)
    const delay = (s.minGap + Math.random() * (s.maxGap - s.minGap)) * 1000
    this.blinkTimer = setTimeout(() => {
      // An attached pose source keeps the blink's time; see PoseSource.
      if (!this.source) {
        this.blink()
        if (Math.random() < s.doubleChance) {
          this.later(() => this.blink(), s.dur * 1000 + 90)
        }
      }
      this.scheduleBlink()
    }, delay)
  }

  /** One blink, held for as long as the current emotion's lids are heavy. */
  blink(): void {
    if (this.heldAt !== null) return
    const dur = blinkStyle(this.frame.emotion).dur * 1000
    this.setLids(true)
    this.later(() => this.setLids(this.sourceShut), dur)
  }

  private setLids(shut: boolean): void {
    for (const l of [...this.lids, ...this.lines]) l.classList.toggle('shut', shut)
  }

  /**
   * Hand over the `onEnd`s still waiting, for a renderer that is being replaced
   * rather than destroyed.
   *
   * @internal
   */
  takePending(): ((how: GestureEnd) => void)[] {
    const pending = [...this.playing.values()].flatMap((run) => run.onEnd ?? [])
    this.playing.clear()
    return pending
  }

  /**
   * A one-shot timer that `destroy()` cancels. Up to 1.6.0 these three ran on
   * after it (PW-11): harmless to the DOM, but each one kept a destroyed rig
   * alive until it fired.
   */
  private later(fn: () => void, ms: number): void {
    if (this.destroyed) return
    if (this.heldAt !== null) {
      this.heldTimers.push({ fn, left: ms })
      return
    }
    const id = window.setTimeout(() => {
      this.timers.delete(id)
      fn()
    }, ms)
    this.timers.set(id, { fn, due: performance.now() + ms })
  }

  /** Whether {@link pause} is in effect. */
  get paused(): boolean {
    return this.heldAt !== null
  }

  /** Where the face is on screen, for `…/effects`. `null` when not mounted. */
  effectAnchors(): EffectAnchors | null {
    const { host, svg, mouthG, mouth } = this
    if (!host || !svg || !mouth) return null
    const rect = svg.getBoundingClientRect()
    // From the mouth's own space into the art box, through every transform on it.
    const base = svg.getScreenCTM?.()
    const own = base && (mouthG as SVGGraphicsElement | null)?.getScreenCTM?.()
    const m = own ? base!.inverse().multiply(own) : null
    const at = (x: number, y: number) => (m ? { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f } : { x, y })
    const { x: [left, right], y: eyeY, r } = this.spec.eyes
    const facing = this.frame.facing === 'left' ? -1 : 1
    return {
      host,
      box: { left: rect.left, top: rect.top, size: rect.width },
      mouth: at(mouth.cx, mouth.cy),
      fire: fireAnchor(svg.querySelector('.fxAnchor[data-fx="fire"]'), at),
      eyes: [at(left, eyeY), at(right, eyeY)],
      crown: at(mouth.cx, this.spec.crown ?? eyeY - r * 3.6),
      side: (facing * ((this.frame.yaw ?? 0) < -0.15 ? -1 : 1)) as -1 | 1,
      away: false,
      hidden: false,
      reducedMotion: this.reduced,
      act: (pose) => this.act(pose),
      muteMark: (mark, on) => {
        const el = svg.querySelector<SVGElement>('.faceFx')
        const same = resolveEmotion(this.frame.emotion, this.opts.emotions).mark === mark
        if (el) el.style.display = on && same ? 'none' : ''
      },
    }
  }

  /**
   * Freeze the character exactly as it looks: the loop, blinks, gestures,
   * speech and every CSS animation and transition.
   */
  pause(): void {
    if (this.heldAt !== null || this.destroyed) return
    const now = performance.now()
    this.heldAt = now
    if (this.blinkTimer) clearTimeout(this.blinkTimer)
    this.blinkTimer = null
    this.speech?.hold()
    for (const [id, t] of this.timers) {
      window.clearTimeout(id)
      this.heldTimers.push({ fn: t.fn, left: Math.max(0, t.due - now) })
    }
    this.timers.clear()
    this.holdAnimations()
  }

  /** Pause whatever CSS is running now; also for art drawn while already paused. */
  private holdAnimations(): void {
    for (const a of this.svg?.getAnimations?.({ subtree: true }) ?? []) {
      if (a.playState !== 'running') continue
      a.pause()
      this.heldAnimations.push(a)
    }
  }

  /** Carry on from where {@link pause} froze it. */
  resume(): void {
    if (this.heldAt === null || this.destroyed) return
    const now = performance.now()
    const gap = now - this.heldAt
    this.heldAt = null
    // Everything timed from a start moves along with the gap.
    for (const g of this.cssGestures) g.start += gap
    for (const run of this.playing.values()) run.start += gap
    if (this.rootLoco) this.rootLoco.start += gap
    this.lastTick = now
    for (const a of this.heldAnimations) a.play()
    this.heldAnimations = []
    for (const t of this.heldTimers.splice(0)) this.later(t.fn, t.left)
    this.speech?.release()
    if (this.host && this.opts.blink && !this.reduced) this.scheduleBlink()
  }

  /**
   * Hand over speech still running, for a renderer that is being replaced:
   * `destroy()` will not stop it, and whoever takes it ends it.
   *
   * @internal
   */
  takeSpeech(): SpeechTrack | null {
    const speech = this.speech
    this.speech = null
    return speech
  }

  /** Stop timers and detach. Gestures still in flight never report. */
  destroy(): void {
    this.destroyed = true
    const speech = this.speech
    this.speech = null
    const speaking = speech && !speech.ended
    // Also on a track that is just ending, which then reports 'stopped'.
    speech?.stop()
    // Nothing is drawn any more, but a later mount must not show an open mouth.
    if (speaking) this.commit({ viseme: 'rest', mouthOpen: 0 })
    this.heldAt = null
    // The effect that set it finds the actor gone and cannot take it off.
    this.acting = null
    this.detach()
    this.lastGesture = this.sentGesture = null
  }

  /** Let go of the host: every timer but speech's, the loop and the DOM. Returns the gestures cut off. */
  private detach(): PlayingGesture[] {
    this.unwatchReduced?.()
    this.unwatchReduced = null
    if (this.blinkTimer) clearTimeout(this.blinkTimer)
    this.blinkTimer = null
    for (const id of this.timers.keys()) window.clearTimeout(id)
    this.timers.clear()
    // Held work belongs to the drawing that is going away.
    this.heldTimers = []
    this.heldAnimations = []
    if (this.raf !== null) cancelAnimationFrame(this.raf)
    this.raf = null
    this.contrib.clear()
    this.postureNow = null
    this.cssGestures = []
    this.easing.clear()
    this.scrubbing.clear()
    this.grads = []
    const ended = [...this.playing.values()]
    this.playing.clear()
    this.owners = new WeakMap()
    if (this.host) this.host.innerHTML = ''
    this.host = this.svg = this.mouthG = this.browsG = null
    this.root = this.mood = null
    this.irises = []
    this.lids = []
    this.lines = []
    this.lidsLo = []
    this.eyeGs = []
    this.layers = {}
    this.lastArtKey = ''
    this.rootAnim = ''
    return ended
  }
}
