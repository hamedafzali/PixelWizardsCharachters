import type { Pose } from './timing.js'

/**
 * Phase-driven locomotion.
 *
 * A gait is a **phase table**: one cycle, 0..1, with a keyed pose per driven
 * layer. The rig's existing tick loop advances the phase and samples every
 * track, and the result goes through `setContribution` like any other pose
 * source — so locomotion *composes* with posture and gesture instead of
 * overwriting them.
 *
 * This replaces four CSS `@keyframes` rules per gait. The CSS could not do it:
 * a running animation outranks an inline transform, so the moment a character
 * walked, posture stopped reaching the limbs entirely (sad arms sprang back to
 * neutral mid-stride). It also could not share a clock — the limb cycle and the
 * body bob were separate animations that drifted apart, so the feet stopped
 * landing on the bob.
 *
 * Characters that have no limb layers keep the old CSS path; see
 * {@link canDrive}.
 */

export type GaitName = 'walk' | 'fly' | 'roll'

/** Layers a gait may drive. A subset of the rig's transform targets. */
export type LocoTarget = 'root' | 'torso' | 'farArm' | 'nearArm' | 'farLeg' | 'nearLeg'

/** `LocoTarget`'s own members, as a value — for iterating every possible target rather than hand-listing them again. */
export const LOCO_TARGETS: readonly LocoTarget[] = ['root', 'torso', 'farArm', 'nearArm', 'farLeg', 'nearLeg']

/** One keyed pose in a cycle. `at` is a phase in [0, 1). */
export interface PhaseKey {
  at: number
  pose: Pose
}

/** Layers a gait may trail behind the stride. They never block a gesture. */
export type FollowTarget = 'head' | 'earL' | 'earR' | 'tail'

export const FOLLOW_TARGETS: readonly FollowTarget[] = ['head', 'earL', 'earR', 'tail']

/** One gait's phase tables: which layers it needs, and the keyed pose per layer it drives. */
export interface Gait {
  /** cycles per second at `speed: 1` */
  rate: number
  /**
   * Layers without which this gait cannot be phase-driven at all. A character
   * missing any of them falls back to the CSS body animation — the roster is
   * mid-conversion and a walk still has to read.
   */
  requires: readonly LocoTarget[]
  tracks: Partial<Record<LocoTarget, readonly PhaseKey[]>>
  /** follow-through on layers the gait does not own */
  follow?: Partial<Record<FollowTarget, readonly PhaseKey[]>>
  /** seconds to ease into the cycle and, after it, back to rest; 0 or absent switches at once */
  blend?: number
  /** keys close enough to need no easing between them; easing would pulse the speed at each one */
  linear?: boolean
}

const IDENTITY: Pose = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 }

/**
 * The named points of a walk cycle, as the choreography spec calls them.
 *
 * One cycle is a full stride — two steps — so each name occurs twice, half a
 * cycle apart: the second occurrence is the same event on the other leg. Tests
 * and future gaits reference these rather than magic numbers.
 */
export const WALK_PHASES = {
  /** heel down, leg reaching forward */
  contact: 0,
  /** weight accepted, leg loading */
  down: 0.125,
  /** leg vertical under the body, other leg swinging past */
  pass: 0.25,
  /** toe off, leg extended behind */
  up: 0.375,
} as const

/** The named points of one wingbeat. */
export const FLY_PHASES = {
  /** top of the stroke, wing raised */
  top: 0,
  /** bottom of the power stroke */
  bottom: 0.4,
  /** mid-recovery, wing folded in to cut drag */
  fold: 0.7,
} as const

/** How far the wing folds in on the recovery stroke. */
export const WING_FOLD_SX = 0.82

/**
 * The named points of one roll bounce.
 *
 * This is **not** spinning wheels — Charkhi's wheels are static art baked into
 * its `torso` layer (see `charkhi` in `characters/index.ts`), not their own
 * rig layer, so there is nothing here for a rotating-wheel track to drive.
 * Giving it one would mean splitting the wheels out into real layers and
 * re-deriving the paint order that currently sits `torso`'s highlight/shadow
 * gradients over them — a real, separate piece of work, not a locomotion
 * table. See `CHANGELOG.md` for this gait's entry and the deferral.
 *
 * What this drives instead is the chassis: a body that bobs on its
 * suspension as it rolls, the same `root`/`torso` transform-only mechanism
 * `walk`/`fly` already use for the body-mechanic half of their gaits, just
 * bouncier and faster — Charkhi fronts loading/progress screens, where a snappy
 * cadence reads as "still working" better than a plodding one would.
 */
export const ROLL_PHASES = {
  /** suspension loaded, chassis settled and tipped slightly back */
  compress: 0,
  /** suspension kicks the body up, nosing slightly forward */
  rebound: 0.5,
} as const

/** The built-in gaits, one `Gait` per `GaitName`. */
export const GAITS: Record<GaitName, Gait> = {
  /**
   * Bipedal walk, contralateral: the near arm swings opposite the near leg.
   *
   * One cycle is a full stride (two steps), which is why the body bob has two
   * peaks — it rises at each pass and sits lowest at each contact, so the feet
   * land on the low point rather than floating through it.
   *
   * `farLeg` is `nearLeg` offset by exactly half a cycle. It is written out
   * rather than derived so the table stays readable as a table.
   */
  walk: {
    rate: 2,
    // without it a limb jumps a fifth of its swing on the first and last frame
    blend: 0.2,
    requires: ['farLeg', 'nearLeg'],
    tracks: {
      nearLeg: [
        { at: 0, pose: { rot: 20 } },        // contact
        { at: 0.125, pose: { rot: 12 } },    // down
        { at: 0.25, pose: { rot: 0 } },      // pass
        { at: 0.375, pose: { rot: -12 } },   // up
        { at: 0.5, pose: { rot: -20 } },     // contact, other foot
        { at: 0.625, pose: { rot: -12 } },
        { at: 0.75, pose: { rot: 0 } },
        { at: 0.875, pose: { rot: 12 } },
      ],
      farLeg: [
        { at: 0, pose: { rot: -20 } },
        { at: 0.125, pose: { rot: -12 } },
        { at: 0.25, pose: { rot: 0 } },
        { at: 0.375, pose: { rot: 12 } },
        { at: 0.5, pose: { rot: 20 } },
        { at: 0.625, pose: { rot: 12 } },
        { at: 0.75, pose: { rot: 0 } },
        { at: 0.875, pose: { rot: -12 } },
      ],
      nearArm: [
        { at: 0, pose: { rot: -14 } },
        { at: 0.125, pose: { rot: -8 } },
        { at: 0.25, pose: { rot: 0 } },
        { at: 0.375, pose: { rot: 8 } },
        { at: 0.5, pose: { rot: 14 } },
        { at: 0.625, pose: { rot: 8 } },
        { at: 0.75, pose: { rot: 0 } },
        { at: 0.875, pose: { rot: -8 } },
      ],
      farArm: [
        { at: 0, pose: { rot: 14 } },
        { at: 0.125, pose: { rot: 8 } },
        { at: 0.25, pose: { rot: 0 } },
        { at: 0.375, pose: { rot: -8 } },
        { at: 0.5, pose: { rot: -14 } },
        { at: 0.625, pose: { rot: -8 } },
        { at: 0.75, pose: { rot: 0 } },
        { at: 0.875, pose: { rot: 8 } },
      ],
      // Two rises per stride, one per step. Negative y is up.
      root: [
        { at: 0, pose: { y: 0, rot: -2 } },
        { at: 0.125, pose: { y: -2, rot: -1 } },
        { at: 0.25, pose: { y: -4, rot: 0 } },
        { at: 0.375, pose: { y: -2, rot: 1 } },
        { at: 0.5, pose: { y: 0, rot: 2 } },
        { at: 0.625, pose: { y: -2, rot: 1 } },
        { at: 0.75, pose: { y: -4, rot: 0 } },
        { at: 0.875, pose: { y: -2, rot: -1 } },
      ],
    },
  },
  /**
   * Wingbeat. The keys are deliberately *unevenly* spaced: the downstroke is
   * the power stroke and takes the first 40% of the cycle, the recovery the
   * remaining 60%. Evenly spaced keys give a metronome flap that reads as
   * mechanical.
   *
   * The wing also **folds** on the way back up — `sx` narrows to
   * {@link WING_FOLD_SX} at mid-recovery and is back to 1 by the top. A wing
   * that returns at full span pushes the bird back down and the beat reads as
   * rowing. It is flat at 1 across the whole downstroke, because that is the
   * stroke that has to have area.
   */
  fly: {
    rate: 2.5,
    requires: ['farArm', 'nearArm'],
    tracks: {
      farArm: [
        { at: 0, pose: { rot: -26, sx: 1 } },                 // top
        { at: 0.4, pose: { rot: 16, sx: 1 } },                // bottom
        { at: 0.7, pose: { rot: -6, sx: WING_FOLD_SX } },     // fold
      ],
      nearArm: [
        { at: 0, pose: { rot: 26, sx: 1 } },
        { at: 0.4, pose: { rot: -16, sx: 1 } },
        { at: 0.7, pose: { rot: 6, sx: WING_FOLD_SX } },
      ],
      // Lift trails the downstroke: the body rises as the wings push, and sinks
      // back through the recovery.
      root: [
        { at: 0, pose: { y: 2 } },
        { at: 0.4, pose: { y: -4 } },
        { at: 0.7, pose: { y: -1 } },
      ],
      torso: [
        { at: 0, pose: { rot: 1.5 } },
        { at: 0.4, pose: { rot: -1.5 } },
        { at: 0.7, pose: { rot: 0 } },
      ],
    },
  },
  /**
   * Chassis bob on the suspension — see {@link ROLL_PHASES} for why this is
   * not a wheel-spin track. `root` only is `requires`: `root` and `torso` are
   * always structurally present (`rig.ts`'s `has()` returns true for both
   * unconditionally), so this never falls back to the CSS path once a
   * character declares it — unlike `walk`/`fly`, which need per-character limb
   * layers that may not exist.
   *
   * Faster and shallower than the walk bob: two keys instead of walk's eight,
   * a snappier `rate`, and `torso` counter-rotating a couple degrees against
   * `root` so the body reads as one rigid chassis rocking on springs rather
   * than two independently wobbling halves.
   */
  roll: {
    rate: 3,
    requires: ['root'],
    tracks: {
      root: [
        { at: ROLL_PHASES.compress, pose: { y: 0, rot: -3 } },
        { at: ROLL_PHASES.rebound, pose: { y: -5, rot: 3 } },
      ],
      torso: [
        { at: ROLL_PHASES.compress, pose: { rot: 2 } },
        { at: ROLL_PHASES.rebound, pose: { rot: -2 } },
      ],
    },
  },
}

const TAU = Math.PI * 2
const dense = (f: (p: number) => Pose): PhaseKey[] =>
  Array.from({ length: 32 }, (_, i) => ({ at: i / 32, pose: f(i / 32) }))

// The weighted walk, seen from the front. The near foot is down for the first
// half of the cycle and the far foot for the second.
const sway = (p: number): Pose => ({
  x: 3.6 * Math.sin(TAU * p),
  y: -0.2 + 2.4 * Math.cos(2 * TAU * (p - 0.09)),
  rot: 1.6 * Math.sin(TAU * p),
})
const twist = (p: number): number => -2.4 * Math.sin(TAU * p)

/** How far in front of and behind the hip a foot comes down, in 3D. */
export const WALK_REACH = 13

/**
 * `side` is +1 for the near leg; its hip is 18 units from the middle. `splay`
 * is how far a lifted foot swings out to the side, which only a flat drawing
 * needs: in 3D the step goes fore and aft.
 */
const leg = (side: 1 | -1, splay: number) => (p: number): Pose => {
  const q = wrapPhase(side === 1 ? p : p + 0.5)
  const u = Math.max(0, q - 0.5) * 2
  const lift = Math.sin(Math.PI * u)
  const body = sway(p)
  const lean = (body.rot ?? 0) + twist(p)
  return {
    // Whatever the body does, a planted foot takes back out.
    x: -(body.x ?? 0),
    y: -10 * lift - (body.y ?? 0) - side * 18 * Math.sin((lean * Math.PI) / 180),
    rot: side * splay * lift - lean,
    // 3D only: the planted foot travels back at one speed, the free one returns.
    z: WALK_REACH * (q < 0.5 ? 1 - 4 * q : -1 + 2 * u * u * (3 - 2 * u)),
    rotX: 14 * Math.sin(2 * Math.PI * u),
  }
}

/** An arm comes forward, up and in, with the opposite leg. `sweep` is its swing across the drawing. */
const arm = (side: 1 | -1, sweep: number) => (p: number): Pose => {
  const f = -side * Math.cos(TAU * p)
  const fore = Math.max(0, f)
  return { y: -2.5 * fore, rot: side * (3 + sweep * f), sy: 1 - 0.07 * fore, rotX: -26 * f }
}

/**
 * `walk` for a character with `walkStyle: 'weighted'`: feet that lift and stay
 * put when planted, weight over the standing foot, shoulders turning against
 * the hips, and a head, ears and tail that arrive late.
 */
export const WEIGHTED_WALK: Gait = {
  rate: 1.35,
  blend: 0.24,
  linear: true,
  requires: ['farLeg', 'nearLeg'],
  tracks: {
    root: dense(sway),
    torso: dense((p) => ({ rot: twist(p) })),
    nearLeg: dense(leg(1, 5)),
    farLeg: dense(leg(-1, 5)),
    nearArm: dense(arm(1, 11)),
    farArm: dense(arm(-1, 11)),
  },
  follow: {
    head: dense((p) => ({ y: 1.2 * Math.cos(2 * TAU * (p - 0.18)), rot: 1.8 * Math.sin(TAU * p - 0.6) })),
    earL: dense((p) => ({ rot: -4 * Math.cos(2 * TAU * (p - 0.23)) })),
    earR: dense((p) => ({ rot: 4 * Math.cos(2 * TAU * (p - 0.23)) })),
    tail: dense((p) => ({ rot: 9 * Math.sin(TAU * p - 1.3) })),
  },
}

/**
 * How high the swinging foot of the plain walk comes off the ground in 3D. Seen
 * from the front a step fore and aft is all foreshortening, so the lift is what
 * shows it there.
 */
const STEP_LIFT = 6

/** The plain walk's screen-plane swing, turned fore and aft. A negative `rotX` is forward. */
const foreAft = (keys: readonly PhaseKey[]): PhaseKey[] =>
  keys.map(({ at, pose }) => ({ at, pose: { rotX: -(pose.rot ?? 0) } }))

/** The same for a leg, which also lifts while it comes forward. */
const step = (keys: readonly PhaseKey[]): PhaseKey[] =>
  foreAft(keys).map(({ at, pose }, i) => {
    const next = keys[(i + 1) % keys.length]!.pose.rot ?? 0
    const prev = keys[(i + keys.length - 1) % keys.length]!.pose.rot ?? 0
    const lift = next > prev ? STEP_LIFT * Math.cos(((keys[i]!.pose.rot ?? 0) / 20) * (Math.PI / 2)) : 0
    return { at, pose: { ...pose, y: lift > 0.01 ? -lift : 0 } }
  })

/**
 * `walk` as the 3D renderer plays it. A flat drawing swings its limbs in the
 * screen's plane; on a body with depth that splays and crosses the legs seen
 * from the front and gives no stride from the side.
 */
export const WALK_3D: Gait = {
  ...GAITS.walk,
  tracks: {
    ...GAITS.walk.tracks,
    nearLeg: step(GAITS.walk.tracks.nearLeg!),
    farLeg: step(GAITS.walk.tracks.farLeg!),
    nearArm: foreAft(GAITS.walk.tracks.nearArm!),
    farArm: foreAft(GAITS.walk.tracks.farArm!),
  },
}

/** `WEIGHTED_WALK` in 3D: it already steps fore and aft, so only the screen-plane swing goes. */
export const WEIGHTED_WALK_3D: Gait = {
  ...WEIGHTED_WALK,
  tracks: {
    ...WEIGHTED_WALK.tracks,
    nearLeg: dense(leg(1, 0)),
    farLeg: dense(leg(-1, 0)),
    nearArm: dense(arm(1, 0)),
    farArm: dense(arm(-1, 0)),
  },
}

/** The slowest a gait is played, whatever `ActorFrame.speed` asks for. */
const MIN_SPEED = 0.3

/**
 * How fast a weighted walk covers ground at `speed: 1`, in actor sizes per
 * second: a planted foot travels back `2 × WALK_REACH` of the 200 art units in
 * each half cycle.
 */
export const WALK_GROUND_SPEED = (4 * WALK_REACH * WEIGHTED_WALK.rate) / 200

/**
 * How many CSS pixels a second to move an actor of `size` pixels, walking at
 * `ActorFrame.speed`, so that its planted foot stays put on your ground. For
 * characters with `walkStyle: 'weighted'`; other walks plant no foot.
 */
export function walkGroundSpeed(size: number, speed = 1): number {
  return WALK_GROUND_SPEED * size * Math.max(MIN_SPEED, speed)
}

/** `pose` at a fraction `k` of itself. */
function scalePose(pose: Pose, k: number): Pose {
  if (k >= 1) return pose
  return {
    x: (pose.x ?? 0) * k,
    y: (pose.y ?? 0) * k,
    rot: (pose.rot ?? 0) * k,
    sx: 1 + ((pose.sx ?? 1) - 1) * k,
    sy: 1 + ((pose.sy ?? 1) - 1) * k,
    z: (pose.z ?? 0) * k,
    rotX: (pose.rotX ?? 0) * k,
  }
}

/** Smoothstep — the ease-in-out the old `@keyframes` had, kept so gaits read the same. */
const smooth = (t: number): number => t * t * (3 - 2 * t)

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/**
 * Sample a track at `phase`, wrapping from the last key back to the first.
 *
 * Wraparound is the whole reason this is not a plain lerp: the segment from the
 * last key to the end of the cycle is continuous with the segment starting at
 * key 0, so a two-key table at 0 and 0.5 is a smooth triangle, not a sawtooth
 * that snaps at 1.0.
 */
export function samplePhase(keys: readonly PhaseKey[], phase: number, linear = false): Pose {
  const first = keys[0]
  if (!first) return { ...IDENTITY }
  if (keys.length === 1) return { ...IDENTITY, ...first.pose }

  const p = wrapPhase(phase)
  let i = keys.length - 1
  for (let k = 0; k < keys.length; k++) {
    const key = keys[k]
    if (key && key.at <= p) i = k
  }
  // The key after the last one is the first key, one cycle later.
  const next = (i + 1) % keys.length
  const a = keys[i] ?? first
  const b = keys[next] ?? first
  const span = (next === 0 ? b.at + 1 : b.at) - a.at
  const u = span <= 0 ? 0 : (p - a.at) / span
  const t = linear ? u : smooth(u)

  const out: Pose = {
    x: lerp(a.pose.x ?? 0, b.pose.x ?? 0, t),
    y: lerp(a.pose.y ?? 0, b.pose.y ?? 0, t),
    rot: lerp(a.pose.rot ?? 0, b.pose.rot ?? 0, t),
    sx: lerp(a.pose.sx ?? 1, b.pose.sx ?? 1, t),
    sy: lerp(a.pose.sy ?? 1, b.pose.sy ?? 1, t),
  }
  // 3D only, and left off where no key asks for them.
  if (a.pose.z !== undefined || b.pose.z !== undefined) out.z = lerp(a.pose.z ?? 0, b.pose.z ?? 0, t)
  if (a.pose.rotX !== undefined || b.pose.rotX !== undefined) out.rotX = lerp(a.pose.rotX ?? 0, b.pose.rotX ?? 0, t)
  return out
}

/**
 * Fold any real number into [0, 1).
 *
 * `%` alone is not enough: it keeps the sign, so a negative phase (a rewound
 * timeline, a clock that jumped backwards) would index off the front of the
 * table. Non-finite input collapses to 0 rather than poisoning every transform
 * on the character for the rest of the session.
 */
export function wrapPhase(phase: number): number {
  if (!Number.isFinite(phase)) return 0
  const p = phase % 1
  return p < 0 ? p + 1 : p
}

/**
 * Does the character have the layers this gait needs?
 *
 * Purely structural — it asks what exists, never what is intended. Use
 * {@link drivesGait} to decide whether to actually drive a character.
 */
export function canDrive(gait: GaitName, has: (t: LocoTarget) => boolean): boolean {
  return GAITS[gait].requires.every(has)
}

/**
 * Should this character be phase-driven through this gait?
 *
 * Structural capability **and** declared eligibility. The two are separate
 * because geometry cannot tell a wing from a flipper: Laki's back flippers map
 * onto the arm slots — correctly, that is what its walk swings — which makes it
 * structurally able to fly. It is not eligible, so it never does.
 *
 * `declared` omitted or empty means no gait is driven and everything takes the
 * CSS fallback, so a character opts in once rather than inheriting a gait by
 * growing a layer.
 */
export function drivesGait(
  gait: GaitName,
  has: (t: LocoTarget) => boolean,
  declared: readonly GaitName[] | undefined,
): boolean {
  return !!declared?.includes(gait) && canDrive(gait, has)
}

/**
 * Holds the cycle phase across ticks and turns it into per-layer poses.
 *
 * Stateful on purpose: the phase must survive speed changes (a character
 * speeding up mid-stride keeps its footing rather than snapping to the top of
 * the cycle) but reset on a *gait* change, so a wingbeat always starts at the
 * top of the stroke. A table with a `blend` also eases in and out.
 */
export class LocomotionDriver {
  phase = 0
  gait: GaitName | null = null
  private table: Gait | null = null
  /** how much of the table's pose shows, 0..1 */
  private amount = 1

  /**
   * Advance the cycle. `dt` is seconds; `gait` null means idle, which parks the
   * phase at 0 so the next departure starts cleanly. `table` replaces the
   * built-in one for `gait`.
   */
  advance(dt: number, gait: GaitName | null, speed: number, table?: Gait): void {
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0
    // Stopping: keep the cycle going while it fades, so a foot in the air lands.
    const blend = this.table?.blend
    if (gait === null && this.gait !== null && blend) {
      this.amount -= step / blend
      if (this.amount > 0) {
        this.phase = wrapPhase(this.phase + step * this.table!.rate * Math.max(0, speed))
        return
      }
    }
    const next = gait === null ? null : table ?? GAITS[gait]
    if (gait !== this.gait) {
      // Caught while fading out, the same gait carries on from where it is.
      this.gait = gait
      this.table = next
      this.phase = 0
      this.amount = next?.blend ? 0 : 1
      return
    }
    if (gait === null) return
    this.table = next
    if (next!.blend) this.amount = Math.min(1, this.amount + step / next!.blend)
    this.phase = wrapPhase(this.phase + step * next!.rate * Math.max(0, speed))
  }

  /** Jump to `phase` at full strength, for a held review frame. */
  pin(phase: number): void {
    this.phase = phase
    this.amount = 1
  }

  /** The pose this target should contribute right now — identity when idle. */
  pose(target: LocoTarget | FollowTarget): Pose {
    const keys = this.table?.tracks[target as LocoTarget] ?? this.table?.follow?.[target as FollowTarget]
    if (this.gait === null || !keys) return { ...IDENTITY }
    const k = this.amount * this.amount * (3 - 2 * this.amount)
    return scalePose(samplePhase(keys, this.phase, this.table!.linear), k)
  }
}

/**
 * The rig's `caWalk`/`caFly` CSS body animations, as data instead of CSS text.
 *
 * Used where the CSS animation cannot be: the SVG rig's reduced-motion
 * `pinGaitPhase` branch, and the three.js renderer, which has no stylesheet.
 * In the SVG rig's case: the
 * usual hold pauses the real animation, but under reduced motion the
 * stylesheet's `animation:none!important` cannot tell a paused animation from
 * a running one and kills the hold along with it (see `RIG_CSS`'s `.ca-reduced`
 * rule). Sampling this table with `samplePhase` and writing the pose directly
 * is the one path that rule cannot veto.
 *
 * Read off the `@keyframes` percentages directly: `caWalk`'s `rotate` is only
 * ever authored at 0%/50%/100%, so its value at 25%/75% here is what CSS's
 * missing-property interpolation would already produce there. `samplePhase`
 * eases each segment with a smoothstep rather than `caWalk`'s own `linear`
 * timing function, so this is the intent of the fallback body-mechanic, not a
 * pixel-identical replay of it — the same honest limitation `sampleAction`
 * already documents for gestures.
 */
export const LOCO_FALLBACK_POSES: Record<'walk' | 'fly', readonly PhaseKey[]> = {
  walk: [
    { at: 0, pose: { y: 0, rot: -2 } },
    { at: 0.25, pose: { y: -4, rot: 0 } },
    { at: 0.5, pose: { y: 0, rot: 2 } },
    { at: 0.75, pose: { y: -4, rot: 0 } },
  ],
  fly: [
    { at: 0, pose: { y: -3 } },
    { at: 0.5, pose: { y: 3 } },
  ],
}

/** One cycle of each fallback body animation, seconds at `speed: 1` — the `caWalk`/`caFly` durations. */
export const LOCO_FALLBACK_DUR: Record<'walk' | 'fly', number> = { walk: 0.5, fly: 1.6 }
