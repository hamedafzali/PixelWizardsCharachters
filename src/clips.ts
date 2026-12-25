/**
 * The performance clips: looping states, graded reactions and idle fidgets,
 * as data. `perform.ts` plays them; nothing here touches a DOM or three.js.
 *
 * Arms are authored as `up`: degrees the hand swings out and up (negative
 * brings it in across the body), the same number for both arms. `arm` says
 * what the 3D body does instead, where depth matters. `droop` is the ear or
 * antenna angle, positive down, mirrored per side.
 *
 * A loop's keys lie in [0, 1) and wrap; its key at 0 is also the pose held
 * under reduced motion, so it has to say what the state is on its own. A
 * one-shot starts and ends at rest.
 */

import type { Pose } from './timing.js'
import type { ArmKey } from './three/arms.js'
import { PENGUIN, ELEPHANT } from './characters/provisional.js'

export interface Key extends Pose {
  at: number
  up?: number
  arm?: ArmKey
  droop?: number
  /** ears or antennae both turned the same way, degrees */
  twist?: number
  /** 2D arm size, so a small hand reads; 1 is as drawn */
  grow?: number
  /** 2D extra width, for a wing that turns into a sliver when swung */
  wide?: number
  /** 2D: how far a raised arm is pulled back towards the body */
  tuck?: number
}

export type Channel =
  | 'body' | 'torso' | 'head' | 'nearArm' | 'farArm' | 'ears' | 'tail' | 'nearLeg' | 'farLeg'

export interface Clip {
  /** seconds: one cycle of a loop, or the whole of a one-shot */
  dur: number
  ch: Partial<Record<Channel, Key[]>>
  /** where in a one-shot to hold under reduced motion, 0..1 */
  still?: number
  /** 2D only: arms painted in front of the head while this clip raises them */
  front?: ('nearArm' | 'farArm')[]
  /** a loop with further to travel: stretches its state's fade in and out */
  fade?: number
}

export type StateName = 'listening' | 'thinking' | 'speaking' | 'waiting' | 'sleeping'
export type ReactionName = 'correct' | 'tryAgain'
export type ReactionSize = 'small' | 'medium' | 'big'

/** Which celebration a body can sell. */
export type CorrectStyle = 'hop' | 'clap' | 'boing' | 'hophop' | 'sway' | 'paddle' | 'flap' | 'unfold' | 'roll' | 'snap'
export type TryAgainStyle = 'tilt' | 'rock' | 'roll' | 'reboot'

export interface Personality {
  /** duration multiplier: above 1 is slower */
  tempo: number
  /** travel multiplier */
  energy: number
  /** share of an ear's upward perk this head can take before the ears cross; default 1 */
  perk?: number
  correct: CorrectStyle
  tryAgain: TryAgainStyle
  /** `'snap'` moves fast and holds, the way a machine does */
  ease?: 'snap'
}

/** The built-in characters. Anything else gets {@link DEFAULT_PERSONALITY}. */
export const PERSONALITIES: Record<string, Personality> = {
  roozi: { tempo: 1, energy: 1, correct: 'hop', tryAgain: 'tilt' },
  ava: { tempo: 1.05, energy: 0.85, correct: 'clap', tryAgain: 'tilt' },
  pashmak: { tempo: 0.95, energy: 1.1, correct: 'boing', tryAgain: 'rock' },
  laki: { tempo: 1.4, energy: 0.7, correct: 'paddle', tryAgain: 'rock' },
  tondpa: { tempo: 0.85, energy: 1.1, perk: 0, correct: 'hophop', tryAgain: 'tilt' },
  boomi: { tempo: 1.3, energy: 1, correct: 'flap', tryAgain: 'rock' },
  khersi: { tempo: 1.25, energy: 0.85, correct: 'sway', tryAgain: 'tilt' },
  simorgh: { tempo: 1.3, energy: 0.8, correct: 'unfold', tryAgain: 'tilt' },
  charkhi: { tempo: 0.9, energy: 1, correct: 'roll', tryAgain: 'roll' },
  robo: { tempo: 0.9, energy: 1, correct: 'snap', tryAgain: 'reboot', ease: 'snap' },
  kian: { tempo: 1, energy: 1.1, correct: 'hop', tryAgain: 'tilt' },
  nova: { tempo: 1.05, energy: 0.95, correct: 'clap', tryAgain: 'tilt' },
  dino: { tempo: 1, energy: 1.1, correct: 'boing', tryAgain: 'rock' },
  [PENGUIN.slug]: { tempo: 0.95, energy: 1, correct: 'flap', tryAgain: 'rock' },
  [ELEPHANT.slug]: { tempo: 1.2, energy: 0.85, correct: 'sway', tryAgain: 'tilt' },
}

export const DEFAULT_PERSONALITY: Personality = { tempo: 1, energy: 1, correct: 'hop', tryAgain: 'tilt' }

// ── small builders ──────────────────────────────────────────────────────────

/** `[at, value]` pairs for one property. */
const k = <P extends keyof Key>(prop: P, ...pairs: [number, Key[P]][]): Key[] =>
  pairs.map(([at, v]) => ({ at, [prop]: v }) as Key)

/** The same arm keys on both sides. */
const both = (keys: Key[]): { nearArm: Key[]; farArm: Key[] } => ({ nearArm: keys, farArm: keys })

const wag = (n: number, deg: number): Key[] =>
  Array.from({ length: n }, (_, i) => ({ at: (i + 1) / (n + 1), rot: i % 2 ? -deg : deg, rotY: i % 2 ? -deg * 2 : deg * 2 }))

// 3D arm shapes. `stubby` is for flippers, which cannot reach across.
const flipUp: ArmKey = { out: 135, lift: 16, slide: 32, stretch: 1.5 }
const high: ArmKey = { out: 132, fwd: -24, lift: 6, slide: 7, stretch: 1.4, stubby: flipUp }
const mid: ArmKey = { out: 80, fwd: 25, slide: 6, stretch: 1.15, stubby: { out: 90, lift: 7, slide: 30, stretch: 1.5 } }
const low: ArmKey = { out: 35, fwd: 25, stubby: { out: 45, slide: 22 } }
const ear: ArmKey = { out: 118, fwd: 8, lift: 6, slide: 8, stretch: 1.3, stubby: { out: 110, lift: 12, slide: 32, stretch: 1.5 } }
const chin: ArmKey = {
  reach: [6, 3, 23],
  stubby: { out: 5, fwd: 60, across: 55, slide: 34 },
  broad: { out: -40, fwd: 36, slide: 24, lift: 8 },
}
const clapOpen: ArmKey = {
  reach: [50, 8, 16],
  stubby: { out: 90, lift: 7, slide: 30, stretch: 1.5 },
  broad: { out: 30, fwd: 30, slide: 18 },
}
const clapShut: ArmKey = {
  reach: [5, -16, 20],
  stubby: { out: 5, fwd: 60, across: 55, slide: 34 },
  broad: { out: -48, fwd: 34, slide: 22 },
}

const clapHigh: ArmKey = { reach: [56, 44, 22], stubby: flipUp }

// ── looping states ──────────────────────────────────────────────────────────

export interface StateDef {
  loop: Clip
  /** played once over the fade in; starts and ends at rest */
  enter: Clip
  /** played once over the fade out */
  exit: Clip
  /** seconds to blend in and out */
  fadeIn: number
  fadeOut: number
}

export const STATES: Record<StateName, StateDef> = {
  // Leaning in, head over, ears up, a hand by the ear; a slow "mm-hm".
  listening: {
    fadeIn: 0.35,
    fadeOut: 0.3,
    enter: { dur: 0.45, ch: { body: k('y', [0.3, 2.5], [0.7, -2]) } },
    exit: { dur: 0.45, ch: { head: k('y', [0.45, 4]), body: k('y', [0.45, 1.5]) } },
    loop: {
      dur: 3.6,
      ch: {
        body: [
          { at: 0, sx: 1.025, sy: 1.025, y: 2, rot: 4 }, { at: 0.3, sx: 1.035, sy: 1.035, y: 2, rot: 4.5 },
          { at: 0.75, sx: 1.025, sy: 1.025, y: 2, rot: 4 },
        ],
        torso: k('rotX', [0, 8], [0.5, 10]),
        head: [
          { at: 0, rot: 11 }, { at: 0.45, rot: 11 }, { at: 0.55, rot: 9, y: 4.5, rotX: 10 },
          { at: 0.64, rot: 10, y: 0 }, { at: 0.73, rot: 9, y: 3, rotX: 7 }, { at: 0.83, rot: 11 },
        ],
        ears: k('droop', [0, -14], [0.55, -18], [0.64, -6], [0.83, -14]),
        nearArm: [{ at: 0, up: 122, arm: ear }],
        tail: k('rot', [0, -6], [0.5, 4]),
      },
    },
  },
  // Head the other way, eyes up, a hand to the chin, a tapping foot.
  thinking: {
    fadeIn: 0.45,
    fadeOut: 0.3,
    enter: { dur: 0.5, ch: { body: k('y', [0.4, 2]) } },
    // the "got it" lift
    exit: { dur: 0.5, ch: { body: [{ at: 0.25, y: 2.5, sy: 0.97 }, { at: 0.6, y: -5, sy: 1.03 }], ears: k('droop', [0.6, -18]) } },
    loop: {
      dur: 4.8,
      ch: {
        body: k('rot', [0, -3.5], [0.25, -4.5], [0.5, -2], [0.6, 3], [0.85, 3]),
        head: [
          { at: 0, rot: -11, y: -1, rotX: -4, rotY: -6 }, { at: 0.45, rot: -14, y: -2, rotX: -5, rotY: -5 },
          { at: 0.6, rot: 9, rotX: -4, rotY: -13 }, { at: 0.85, rot: 11, rotX: -5, rotY: -14 },
        ],
        nearArm: [{ at: 0, up: -48, arm: chin }],
        ears: k('droop', [0, 6], [0.5, 14], [0.62, -4]),
        nearLeg: [
          { at: 0.1 }, { at: 0.14, y: -4, rot: -6 }, { at: 0.18 }, { at: 0.22, y: -4, rot: -6 }, { at: 0.26 },
        ],
        tail: k('rot', [0, 10], [0.5, -6]),
      },
    },
  },
  // Beats: a nod and a hand on the stressed syllables, never metronomic.
  speaking: {
    fadeIn: 0.25,
    fadeOut: 0.35,
    enter: { dur: 0.35, ch: { body: k('y', [0.45, -5]) } },
    exit: { dur: 0.4, ch: { head: k('y', [0.45, 4]) } },
    loop: {
      dur: 2.6,
      front: ['nearArm', 'farArm'],
      ch: {
        body: [
          { at: 0, rot: -3 }, { at: 0.12, rot: -5, y: -7, sy: 1.05, sx: 0.97 }, { at: 0.24, rot: -2, y: 1, sy: 0.97 },
          { at: 0.46, rot: 4 }, { at: 0.56, rot: 5, y: -6, sy: 1.04 }, { at: 0.68, rot: 2, y: 1 }, { at: 0.86, y: -5 },
        ],
        head: [
          { at: 0, rot: 4 }, { at: 0.12, rot: 10, y: -3, rotY: -12, rotX: -6 }, { at: 0.24, rot: 4, y: 5, rotX: 12 },
          { at: 0.46, rot: -10, rotY: 14 }, { at: 0.56, rot: -7, y: 5, rotX: 12 }, { at: 0.78, rot: 5 },
          { at: 0.86, y: -3, rotX: -8 },
        ],
        nearArm: [
          { at: 0, up: 25, arm: low, grow: 1.1 }, { at: 0.12, up: 92, arm: mid, grow: 1.3 }, { at: 0.28, up: 70, arm: mid, grow: 1.25 },
          { at: 0.44, up: 14, arm: low }, { at: 0.8, up: 18, arm: low }, { at: 0.88, up: 60, arm: mid, grow: 1.2 },
        ],
        farArm: [
          { at: 0, up: 10, arm: low }, { at: 0.4, up: 14, arm: low }, { at: 0.55, up: 88, arm: mid, grow: 1.3 },
          { at: 0.68, up: 64, arm: mid, grow: 1.2 }, { at: 0.82, up: 8, arm: low },
        ],
        ears: k('droop', [0.12, -12], [0.3, 6], [0.56, -12], [0.75, 6]),
        tail: k('rot', [0, 10], [0.3, -14], [0.65, 14]),
      },
    },
  },
  // Looking one way, then the other, rocking on the heels.
  waiting: {
    fadeIn: 0.5,
    fadeOut: 0.3,
    enter: { dur: 0.4, ch: {} },
    exit: { dur: 0.35, ch: { body: k('y', [0.5, -5]) } },
    loop: {
      dur: 4,
      ch: {
        body: [{ at: 0, rot: -7, x: -6 }, { at: 0.25, rot: 0, y: -3 }, { at: 0.5, rot: 7, x: 6 }, { at: 0.75, rot: 0, y: -3 }],
        head: [
          { at: 0, rot: -13, x: -6, rotY: -16 }, { at: 0.3, rot: -13, x: -6, rotY: -16 },
          { at: 0.45, rot: 13, x: 6, rotY: 16 }, { at: 0.8, rot: 13, x: 6, rotY: 16 },
        ],
        ears: k('droop', [0, 10], [0.45, -14], [0.8, 10]),
        nearLeg: [{ at: 0.54 }, { at: 0.58, y: -10, rot: -12 }, { at: 0.62 }, { at: 0.66, y: -10, rot: -12 }, { at: 0.7 }, { at: 0.74, y: -10, rot: -12 }, { at: 0.78 }],
        tail: k('rot', [0, 18], [0.25, -18], [0.5, 18], [0.75, -18]),
      },
    },
  },
  // Sunk and breathing slowly, with one long sag and catch.
  sleeping: {
    fadeIn: 1.4,
    fadeOut: 0.3,
    enter: { dur: 1.2, ch: { body: k('sy', [0.4, 1.05]) } },
    // waking with a start
    exit: { dur: 0.6, ch: { body: [{ at: 0.3, y: -7, sy: 1.05 }, { at: 0.65, y: 1.5, sy: 0.97 }], ears: k('droop', [0.3, -20]) } },
    loop: {
      dur: 6,
      ch: {
        body: [{ at: 0, y: 2, sx: 1.02, sy: 0.96 }, { at: 0.4, y: 1, sy: 0.995 }, { at: 0.7, y: 2.5, sx: 1.025, sy: 0.95 }],
        head: [
          { at: 0, rot: 2, y: 5, rotX: 11 }, { at: 0.55, rot: 3, y: 6, rotX: 13 },
          { at: 0.72, rot: 6, y: 8, rotX: 17 }, { at: 0.78, rot: 0, y: 2, rotX: 5 },
        ],
        ears: k('droop', [0, 15], [0.72, 19], [0.78, 7]),
        ...both([{ at: 0, up: -10, arm: { out: 6, fwd: 14 } }]),
        tail: k('rot', [0, 16]),
      },
    },
  },
}

// ── reactions ───────────────────────────────────────────────────────────────

// Small: a nod and no more. The feet stay down and the arms stay put.
const smallCorrect: Clip = {
  dur: 0.8,
  still: 0.42,
  ch: {
    body: [{ at: 0.4, y: 3, sy: 0.97, sx: 1.02 }, { at: 0.7, y: -2 }],
    head: [{ at: 0.18, y: -3, rotX: -6 }, { at: 0.42, y: 9, rot: 7, rotX: 22 }, { at: 0.75, y: -1.5 }],
    ears: k('droop', [0.3, -16], [0.6, 6]),
    tail: wag(3, 14),
  },
}

/** Crouch, one hop, land. */
const hopBody = (h: number): Key[] => [
  { at: 0.16, y: 5, sx: 1.08, sy: 0.9 }, { at: 0.38, y: -h, sx: 0.95, sy: 1.08 }, { at: 0.55, y: -h * 0.85 },
  { at: 0.72, y: 4, sx: 1.08, sy: 0.9 }, { at: 0.86, y: -2.5, sy: 1.02 },
]

// Medium: one hop, both hands out to the sides at shoulder height.
const mediumCorrect: Clip = {
  dur: 1.2,
  still: 0.42,
  front: ['nearArm', 'farArm'],
  ch: {
    body: hopBody(19),
    head: [{ at: 0.38, rot: 9, rotX: -10 }, { at: 0.72, rot: 5, y: 4, rotX: 10 }],
    ...both([{ at: 0.14, up: -10, arm: low }, { at: 0.38, up: 82, arm: mid, grow: 1.25 }, { at: 0.66, up: 78, arm: mid, grow: 1.25 }, { at: 0.86, up: 10, arm: low }]),
    ears: k('droop', [0.38, -16], [0.72, 14], [0.86, -6]),
    tail: wag(5, 17),
  },
}

const doubleHop = (h: number): Key[] => [
  { at: 0.09, y: 5, sx: 1.08, sy: 0.89 }, { at: 0.22, y: -h, sx: 0.94, sy: 1.09 }, { at: 0.35, y: 3, sx: 1.08, sy: 0.9 },
  { at: 0.52, y: -h * 1.35, sx: 0.94, sy: 1.09 }, { at: 0.62, y: -h * 1.2 }, { at: 0.77, y: 4, sx: 1.09, sy: 0.89 },
  { at: 0.89, y: -3, sy: 1.03 },
]

const BIG: Record<CorrectStyle, Clip> = {
  hop: {
    dur: 1.8,
    still: 0.55,
    front: ['nearArm', 'farArm'],
    ch: {
      body: doubleHop(24),
      head: [{ at: 0.22, rot: -6, rotX: -10 }, { at: 0.52, rot: 8, rotX: -14 }, { at: 0.77, y: 3, rot: 3, rotX: 8 }],
      ...both([{ at: 0.09, up: -10, arm: low }, { at: 0.24, up: 100, arm: mid, grow: 1.3 }, { at: 0.36, up: 45, arm: mid }, { at: 0.52, up: 138, arm: high, grow: 1.45 }, { at: 0.76, up: 134, arm: high, grow: 1.45 }, { at: 0.9, up: 15, arm: low }]),
      ears: k('droop', [0.22, -14], [0.35, 16], [0.52, -18], [0.77, 18], [0.89, -6]),
      tail: wag(7, 18),
    },
  },
  // Hands big and in front of the body: three claps, then both arms up.
  clap: {
    dur: 1.9,
    still: 0.42,
    front: ['nearArm', 'farArm'],
    ch: {
      body: [{ at: 0.1, y: 3, sy: 0.94 }, ...[0.24, 0.44, 0.64].flatMap((t) => [{ at: t, y: -11, sy: 1.05, rot: t === 0.44 ? 5 : -5 }, { at: t + 0.1, y: 1, sy: 0.97 }])],
      head: [{ at: 0.24, rot: -10 }, { at: 0.44, rot: 10 }, { at: 0.64, rot: -10 }, { at: 0.84, rot: 0, y: 3, rotX: 8 }],
      ...both([
        { at: 0.14, up: 52, arm: clapOpen, grow: 1.4, tuck: -9, y: -4 }, { at: 0.24, up: -34, arm: clapShut, grow: 1.3, tuck: -5, y: -22 }, { at: 0.34, up: 52, arm: clapOpen, grow: 1.4, tuck: -9, y: -4 },
        { at: 0.44, up: -34, arm: clapShut, grow: 1.3, tuck: -5, y: -22 }, { at: 0.54, up: 52, arm: clapOpen, grow: 1.4, tuck: -9, y: -4 }, { at: 0.64, up: -34, arm: clapShut, grow: 1.3, tuck: -5, y: -22 },
        { at: 0.81, up: 116, arm: clapHigh, grow: 1.55, tuck: -15 }, { at: 0.85, up: 116, arm: clapHigh, grow: 1.55, tuck: -15 },
      ]),
      ears: k('droop', [0.24, -12], [0.64, -12]),
    },
  },
  boing: {
    dur: 1.8,
    still: 0.5,
    ch: {
      body: [
        { at: 0.1, y: 6, sx: 1.2, sy: 0.76 }, { at: 0.22, y: -18, sx: 0.88, sy: 1.16 }, { at: 0.34, y: 5, sx: 1.17, sy: 0.8 },
        { at: 0.5, y: -28, sx: 0.89, sy: 1.14, rot: 8 }, { at: 0.66, y: 5, sx: 1.18, sy: 0.79 },
        { at: 0.76, y: -12, sx: 0.93, sy: 1.08, rot: -6 }, { at: 0.87, y: 2, sx: 1.08, sy: 0.92 },
      ],
      head: [{ at: 0.22, rotX: -10 }, { at: 0.5, rotX: -12, rot: 6 }],
      ears: k('droop', [0.1, -10], [0.22, 26], [0.34, -20], [0.5, 28], [0.66, -20], [0.76, 16]),
      tail: wag(7, 18),
    },
  },
  hophop: {
    dur: 1.6,
    still: 0.52,
    ch: {
      body: doubleHop(19).map((p) => ({ ...p, rot: p.at > 0.1 && p.at < 0.3 ? -7 : p.at > 0.4 && p.at < 0.7 ? 7 : 0 })),
      head: [{ at: 0.22, rot: -10 }, { at: 0.52, rot: 10 }],
      ears: k('droop', [0.09, -18], [0.22, 24], [0.35, -20], [0.52, 30], [0.77, -20], [0.89, 8]),
      ...both([{ at: 0.22, up: 80, arm: mid }, { at: 0.52, up: 100, arm: high }]),
    },
  },
  sway: {
    dur: 2,
    still: 0.3,
    ch: {
      body: [
        { at: 0.1, y: 3, sx: 1.06, sy: 0.93 }, { at: 0.26, x: -11, y: -9, rot: -10 }, { at: 0.38, x: -6, y: 2, rot: -5, sx: 1.06, sy: 0.94 },
        { at: 0.54, x: 11, y: -9, rot: 10 }, { at: 0.66, x: 6, y: 2, rot: 5, sx: 1.06, sy: 0.94 }, { at: 0.82, y: -10, sx: 0.96, sy: 1.06 },
      ],
      head: [{ at: 0.26, rot: -12 }, { at: 0.54, rot: 12 }, { at: 0.82, rot: 0, rotX: -12 }],
      ears: k('droop', [0.26, -10], [0.38, 14], [0.54, -10], [0.66, 14]),
    },
  },
  paddle: {
    dur: 1.9,
    still: 0.4,
    ch: {
      body: [
        { at: 0.14, y: 3, sx: 1.05, sy: 0.93 }, { at: 0.34, y: -9, rot: -6, sy: 1.05 }, { at: 0.56, y: -9, rot: 6, sy: 1.05 },
        { at: 0.76, y: -7, rot: -4 }, { at: 0.9, y: 2, sy: 0.97 },
      ],
      head: [{ at: 0.34, rot: -5, rotX: -8 }, { at: 0.56, rot: 5, rotX: -8 }],
      nearArm: k('up', [0.34, 62], [0.56, 14], [0.76, 56]).map((p) => ({ ...p, arm: p.up! > 30 ? mid : low })),
      farArm: k('up', [0.34, 14], [0.56, 62], [0.76, 14]).map((p) => ({ ...p, arm: p.up! > 30 ? mid : low })),
    },
  },
  // Wings, not arms: it beats them and leaves the ground.
  flap: {
    dur: 1.9,
    still: 0.3,
    ch: {
      body: [
        { at: 0.1, y: 4, sx: 1.08, sy: 0.91 }, { at: 0.3, y: -22, sy: 1.04 }, { at: 0.42, y: -16 }, { at: 0.54, y: -28, rot: 5 },
        { at: 0.66, y: -20 }, { at: 0.86, y: 3, sx: 1.08, sy: 0.91 },
      ],
      ...both([
        { at: 0.1, up: -8, arm: { out: -10, fwd: 10 } }, { at: 0.24, up: 74, arm: { out: 130, fwd: -10, lift: 5, stretch: 1.15 } },
        { at: 0.36, up: 4, arm: { out: 45 } }, { at: 0.48, up: 80, arm: { out: 138, fwd: -10, lift: 6, stretch: 1.15 } },
        { at: 0.6, up: 4, arm: { out: 45 } }, { at: 0.72, up: 66, arm: { out: 122, fwd: -10, lift: 4 } },
      ]),
      ears: k('droop', [0.3, 14], [0.42, -16], [0.54, 16], [0.86, 14]),
      nearLeg: k('y', [0.3, -4], [0.66, -5]),
      farLeg: k('y', [0.3, -4], [0.66, -5]),
    },
  },
  // Slow and grand: rise, open both wings, hold, fold.
  unfold: {
    dur: 2.1,
    still: 0.55,
    ch: {
      body: [{ at: 0.18, y: 4, sx: 1.05, sy: 0.93 }, { at: 0.45, y: -13, sy: 1.06 }, { at: 0.72, y: -15, sy: 1.05 }, { at: 0.9, y: 2, sy: 0.98 }],
      head: [{ at: 0.18, y: 3, rotX: 8 }, { at: 0.5, y: -2, rot: 8, rotX: -14 }, { at: 0.72, rot: 8, rotX: -12 }],
      ...both([{ at: 0.18, up: -8, arm: low }, { at: 0.45, up: 68, arm: { out: 118, fwd: -15, lift: 5, stretch: 1.2 } }, { at: 0.72, up: 78, arm: { out: 126, fwd: -15, lift: 6, stretch: 1.25 } }]),
      tail: k('rot', [0.45, -18], [0.72, -22]),
    },
  },
  // Wheels: a run to each side, leaning into it, then a hop.
  roll: {
    dur: 2,
    still: 0.68,
    ch: {
      body: [
        { at: 0.08, x: 4, rot: -4 }, { at: 0.24, x: -18, rot: -12, rotY: -20 }, { at: 0.34, x: -20, rot: 6 },
        { at: 0.5, x: 18, rot: 12, rotY: 20 }, { at: 0.58, x: 12, y: 4, rot: -5, sx: 1.08, sy: 0.9 },
        { at: 0.7, y: -20, sx: 0.95, sy: 1.08 }, { at: 0.83, y: 3, sx: 1.08, sy: 0.9 }, { at: 0.92, y: -2 },
      ],
      ears: k('droop', [0.24, -22], [0.34, 24], [0.5, -22], [0.58, 24], [0.7, -20], [0.83, 22]),
    },
  },
  // Crisp: it moves in steps and holds each one.
  snap: {
    dur: 1.7,
    still: 0.55,
    ch: {
      body: [
        { at: 0.12, y: 4, sx: 1.05, sy: 0.92 }, { at: 0.2, y: -8 }, { at: 0.38, y: -8 }, { at: 0.46, y: -16, sy: 1.04 },
        { at: 0.74, y: -16 }, { at: 0.84, y: 3, sx: 1.05, sy: 0.93 },
      ],
      head: [{ at: 0.2, rot: -10 }, { at: 0.38, rot: -10 }, { at: 0.46, rot: 10 }, { at: 0.6, rot: 10 }, { at: 0.68, rot: -8 }, { at: 0.78, rot: -8 }],
      nearArm: [{ at: 0.2, up: 112, arm: high }, { at: 0.38, up: 112, arm: high }, { at: 0.46, up: 60, arm: mid }, { at: 0.6, up: 60, arm: mid }, { at: 0.68, up: 112, arm: high }, { at: 0.8, up: 112, arm: high }],
      farArm: [{ at: 0.2, up: 60, arm: mid }, { at: 0.38, up: 60, arm: mid }, { at: 0.46, up: 112, arm: high }, { at: 0.8, up: 112, arm: high }],
      ears: k('droop', [0.2, -20], [0.38, -20], [0.46, 12], [0.6, 12], [0.68, -20], [0.8, -20]),
    },
  },
}

// "Not yet" without a "no": no head shake, no frown, no slump that lasts. A
// curious tip, then straight back up with a nod of "go on".
const goOn: Key[] = [{ at: 0.6, y: -1.5 }, { at: 0.7, y: 5, rotX: 12 }, { at: 0.8, y: 0 }, { at: 0.88, y: 3, rotX: 7 }]

const TRY_AGAIN: Record<TryAgainStyle, Clip> = {
  tilt: {
    dur: 2,
    still: 0.62,
    front: ['nearArm'],
    ch: {
      body: [{ at: 0.2, rot: -4, sx: 1.02, sy: 1.02 }, { at: 0.42, rot: -4, sx: 1.02, sy: 1.02 }, { at: 0.6, y: -5, sy: 1.02 }, { at: 0.78, y: 0 }],
      head: [{ at: 0.2, rot: -13, rotY: 8 }, { at: 0.42, rot: -12, rotY: 8 }, ...goOn],
      ears: k('droop', [0.24, -6], [0.6, -16], [0.85, -8]),
      nearArm: [{ at: 0.45, up: 8, arm: low }, { at: 0.62, up: 86, arm: mid, grow: 1.35 }, { at: 0.72, up: 66, arm: mid, grow: 1.3 }, { at: 0.82, up: 86, arm: mid, grow: 1.35 }, { at: 0.92, up: 30, arm: low }],
      tail: [{ at: 0.3, rot: 12 }, ...wag(5, 12).filter((p) => p.at > 0.5)],
    },
  },
  // For a body with no neck to tip: rock over, come back, bob.
  rock: {
    dur: 1.9,
    still: 0.28,
    ch: {
      body: [
        { at: 0.2, rot: -9, x: -4 }, { at: 0.42, rot: -9, x: -4 }, { at: 0.6, y: -7, sy: 1.04 },
        { at: 0.7, y: 2, sy: 0.96, rotX: 8 }, { at: 0.8, y: -4 }, { at: 0.9, y: 1, rotX: 4 },
      ],
      head: [{ at: 0.2, rot: -7 }, { at: 0.42, rot: -7 }, ...goOn],
      ...both([{ at: 0.45, up: 0 }, { at: 0.62, up: 38, arm: mid }, { at: 0.82, up: 30, arm: low }]),
      ears: k('droop', [0.24, -4], [0.62, -16]),
    },
  },
  // Wheels: rolls back a little, has another run at it.
  roll: {
    dur: 1.9,
    still: 0.3,
    ch: {
      body: [
        { at: 0.22, x: -12, rot: -5, rotY: -18 }, { at: 0.42, x: -12, rot: -5, rotY: -18 }, { at: 0.52, x: -14, rot: -9 },
        { at: 0.68, x: 5, rot: 8 }, { at: 0.8, y: -8, sy: 1.04 }, { at: 0.9, y: 2, sy: 0.96 },
      ],
      ears: k('droop', [0.22, -6], [0.68, -24], [0.82, 8]),
    },
  },
  // Antennae dip, then pop back up, then a thumbs-forward.
  reboot: {
    dur: 1.8,
    still: 0.3,
    ch: {
      body: [{ at: 0.22, y: 3, sy: 0.95 }, { at: 0.44, y: 3, sy: 0.95 }, { at: 0.54, y: -7, sy: 1.04 }, { at: 0.68, y: 0 }],
      head: [{ at: 0.22, rot: -12 }, { at: 0.44, rot: -12 }, ...goOn],
      ears: k('droop', [0.22, -4], [0.54, -24], [0.66, -10], [0.82, -14]),
      nearArm: [{ at: 0.5, up: 6, arm: low }, { at: 0.62, up: 76, arm: mid }, { at: 0.86, up: 76, arm: mid }],
    },
  },
}

// ── signatures ──────────────────────────────────────────────────────────────

/**
 * Where a character acts in its own way. Roozi is all spring and tail, Robo
 * moves in steps and holds them, Boomi is slow and round and speaks with its
 * wings. Anything not listed here uses the shared clips.
 */
export type Signature = Partial<Record<StateName | ReactionSize | 'tryAgain', Clip>>

// Boomi's wing: swung alone it is a sliver, so it is widened as it rises.
// A raised wing swings off its shoulder, so it is tucked back against the body.
const wing = (at: number, up: number, arm: ArmKey, wide = 1.9): Key => ({ at, up, arm, wide, grow: 1.15, tuck: up * 0.09 })
// Robo's chin hand: well forward, or the big head swallows it.
const robotChin: ArmKey = { reach: [18, 26, 42] }
// Roozi's head is big and high: the paw has to come up and well forward, or out beside it.
const rooziChin: ArmKey = { reach: [10, 24, 36] }
const rooziEar: ArmKey = { out: 150, fwd: 20, lift: 8, slide: 12, stretch: 1.6 }
const robotSide: ArmKey = { out: 140, fwd: 18, lift: 8, slide: 14, stretch: 1.45 }
const robotFlex: ArmKey = { out: 95, fwd: 30, slide: 10, stretch: 1.3 }

const ROOZI: Signature = {
  // The open hand is the far one: the near one is lost against the tail.
  tryAgain: {
    dur: 2,
    still: 0.62,
    front: ['farArm'],
    ch: {
      body: [{ at: 0.2, rot: -4, sx: 1.02, sy: 1.02 }, { at: 0.42, rot: -4, sx: 1.02, sy: 1.02 }, { at: 0.6, y: -6, sy: 1.02 }, { at: 0.78 }],
      head: [{ at: 0.2, rot: -13, rotY: 8 }, { at: 0.42, rot: -12, rotY: 8 }, { at: 0.56, y: -2, rotX: -4 }, { at: 0.66, y: 6, rotX: 14 }, { at: 0.76, y: 0 }, { at: 0.86, y: 4, rotX: 9 }],
      ears: k('droop', [0.24, -6], [0.6, -16], [0.85, -8]),
      farArm: [{ at: 0.45, up: 8, arm: low }, { at: 0.62, up: 96, arm: mid, grow: 1.45 }, { at: 0.72, up: 74, arm: mid, grow: 1.4 }, { at: 0.82, up: 96, arm: mid, grow: 1.45 }, { at: 0.92, up: 30, arm: low }],
      tail: k('rot', [0.3, 12], [0.6, -10], [0.72, 10], [0.84, -8]),
    },
  },
  // Far ear, far hand: the tail is on the other side.
  listening: {
    fade: 1.45,
    dur: 3,
    front: ['farArm'],
    ch: {
      body: [{ at: 0, sx: 1.04, sy: 1.04, y: 3, rot: -6 }, { at: 0.5, sx: 1.05, sy: 1.05, y: 3, rot: -7 }],
      torso: k('rotX', [0, 8], [0.5, 10]),
      head: [{ at: 0, rot: -15 }, { at: 0.45, rot: -15 }, { at: 0.55, rot: -12, y: 6, rotX: 12 }, { at: 0.65, rot: -14, y: 0 }, { at: 0.75, rot: -12, y: 5, rotX: 9 }, { at: 0.85, rot: -15 }],
      farArm: [{ at: 0, up: 140, arm: rooziEar, grow: 1.5 }],
      ears: k('droop', [0, -20], [0.55, -24], [0.65, -8], [0.85, -20]),
      tail: k('rot', [0, -10], [0.25, 8], [0.5, -10], [0.75, 8]),
    },
  },
  thinking: {
    fade: 1.45,
    dur: 4.2,
    front: ['nearArm'],
    ch: {
      body: k('rot', [0, 3], [0.45, 3], [0.62, -3], [0.88, -3]),
      head: [{ at: 0, rot: 1, y: -2, rotX: -6 }, { at: 0.45, rot: 3, y: -3, rotX: -7 }, { at: 0.62, rot: -18, rotX: -5 }, { at: 0.88, rot: -20, rotX: -5 }],
      nearArm: [{ at: 0, up: -135, arm: rooziChin, grow: 1.5, y: 7 }],
      ears: [{ at: 0, droop: -14, twist: 14 }, { at: 0.45, droop: 10, twist: 14 }, { at: 0.62, droop: -14, twist: -14 }, { at: 0.88, droop: -14, twist: -14 }],
      nearLeg: [{ at: 0.08 }, { at: 0.12, y: -9, rot: -10 }, { at: 0.16 }, { at: 0.2, y: -9, rot: -10 }, { at: 0.24 }, { at: 0.28, y: -9, rot: -10 }, { at: 0.32 }],
      tail: k('rot', [0, 22], [0.45, 26], [0.62, -12]),
    },
  },
  // Quick and springy: it bounces on every beat.
  speaking: {
    fade: 1.45,
    dur: 2,
    front: ['nearArm', 'farArm'],
    ch: {
      body: [
        { at: 0, y: 2, sx: 1.04, sy: 0.95 }, { at: 0.14, y: -13, sx: 0.96, sy: 1.07, rot: -6 }, { at: 0.28, y: 2, sx: 1.05, sy: 0.94 },
        { at: 0.5, rot: 6 }, { at: 0.64, y: -13, sx: 0.96, sy: 1.07, rot: 6 }, { at: 0.78, y: 2, sx: 1.05, sy: 0.94 },
      ],
      head: [{ at: 0, rot: 3 }, { at: 0.14, rot: 14, rotY: -12 }, { at: 0.28, rot: 8, y: 6, rotX: 12 }, { at: 0.5, rot: -10 }, { at: 0.64, rot: -14, rotY: 12 }, { at: 0.78, rot: -8, y: 6, rotX: 12 }],
      nearArm: [{ at: 0, up: 20, arm: low }, { at: 0.14, up: 105, arm: mid, grow: 1.4 }, { at: 0.34, up: 75, arm: mid, grow: 1.3 }, { at: 0.55, up: 20, arm: low }],
      farArm: [{ at: 0.05, up: 20, arm: low }, { at: 0.5, up: 20, arm: low }, { at: 0.64, up: 105, arm: mid, grow: 1.4 }, { at: 0.84, up: 75, arm: mid, grow: 1.3 }],
      ears: k('droop', [0.14, -18], [0.28, 14], [0.64, -18], [0.78, 14]),
      tail: k('rot', [0, 14], [0.2, -22], [0.45, 20], [0.7, -22]),
    },
  },
  waiting: {
    fade: 1.45,
    dur: 3.6,
    ch: {
      body: [{ at: 0, rot: -7, x: -8 }, { at: 0.25, y: -5 }, { at: 0.5, rot: 7, x: 8 }, { at: 0.75, y: -5 }],
      head: [{ at: 0, rot: -15, x: -5, rotY: -16 }, { at: 0.3, rot: -15, x: -5, rotY: -16 }, { at: 0.45, rot: 15, x: 5, rotY: 16 }, { at: 0.8, rot: 15, x: 5, rotY: 16 }],
      ears: [{ at: 0, droop: 12, twist: -12 }, { at: 0.45, droop: -18, twist: 12 }, { at: 0.8, droop: 12, twist: 12 }],
      nearLeg: [{ at: 0.5 }, { at: 0.55, y: -12, rot: -16 }, { at: 0.6 }, { at: 0.65, y: -12, rot: -16 }, { at: 0.7 }, { at: 0.75, y: -12, rot: -16 }, { at: 0.8 }],
      tail: k('rot', [0, 26], [0.2, -26], [0.4, 26], [0.6, -26], [0.8, 26]),
    },
  },
}

// Robo holds its body upright and never squashes; the antennae do its feeling.
const ROBO: Signature = {
  // Antennae sweep like a receiver.
  listening: {
    fade: 1.45,
    dur: 2.4,
    front: ['farArm'],
    ch: {
      body: k('y', [0, 3], [0.5, 3]),
      head: [{ at: 0, rot: -16 }, { at: 0.5, rot: -16 }, { at: 0.6, rot: -16, y: 7, rotX: 12 }, { at: 0.72, rot: -16 }],
      farArm: [{ at: 0, up: 124, arm: robotSide, grow: 1.5 }],
      ears: [{ at: 0, droop: -20, twist: -24 }, { at: 0.25, droop: -20, twist: 0 }, { at: 0.5, droop: -20, twist: 24 }, { at: 0.75, droop: -20, twist: 0 }],
    },
  },
  // Computing: the head snaps side to side while the antennae wind.
  thinking: {
    fade: 1.45,
    dur: 3.6,
    front: ['nearArm'],
    ch: {
      head: [{ at: 0, rot: 13, rotX: -8 }, { at: 0.3, rot: 13, rotX: -8 }, { at: 0.4, rot: -13, rotX: -8 }, { at: 0.64, rot: -13, rotX: -8 }, { at: 0.74, rot: 0, y: -5 }, { at: 0.9, rot: 0, y: -5 }],
      nearArm: [{ at: 0, up: -138, arm: robotChin, grow: 1.35 }],
      ears: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((at, i) => ({ at, twist: i % 2 ? 34 : -34 })),
    },
  },
  // Semaphore: square arm shapes, one per beat.
  speaking: {
    fade: 1.45,
    dur: 2.2,
    front: ['nearArm', 'farArm'],
    ch: {
      body: [{ at: 0 }, { at: 0.2, y: -8 }, { at: 0.4 }, { at: 0.55, y: -8 }, { at: 0.75 }],
      head: [{ at: 0 }, { at: 0.2, rot: 12, rotY: -14 }, { at: 0.4, y: 5, rotX: 10 }, { at: 0.55, rot: -12, rotY: 14 }, { at: 0.75, y: 5, rotX: 10 }],
      nearArm: [{ at: 0, up: 10 }, { at: 0.2, up: 100, arm: robotFlex, grow: 1.35 }, { at: 0.4, up: 45, arm: mid, grow: 1.2 }, { at: 0.55, up: 10 }, { at: 0.75, up: 70, arm: mid, grow: 1.25 }],
      farArm: [{ at: 0, up: 10 }, { at: 0.2, up: 10 }, { at: 0.4, up: 45, arm: mid, grow: 1.2 }, { at: 0.55, up: 100, arm: robotFlex, grow: 1.35 }, { at: 0.75, up: 30, arm: low }],
      ears: k('droop', [0, 0], [0.2, -24], [0.4, 14], [0.55, -24], [0.75, 14]),
    },
  },
  // Scanning the room on its treads, a step at a time.
  waiting: {
    fade: 1.45,
    dur: 4,
    ch: {
      body: [{ at: 0, x: -14, rot: -6 }, { at: 0.18, x: -14, rot: -6 }, { at: 0.26 }, { at: 0.34, y: -9 }, { at: 0.42 }, { at: 0.5, x: 14, rot: 6 }, { at: 0.68, x: 14, rot: 6 }, { at: 0.76 }, { at: 0.84, y: -9 }, { at: 0.92 }],
      // Taps its claws together while it has nothing to do.
      ...both([{ at: 0.2 }, { at: 0.3, up: 58, arm: mid, grow: 1.25 }, { at: 0.36, up: 34, arm: low }, { at: 0.42, up: 58, arm: mid, grow: 1.25 }, { at: 0.52 }, { at: 0.7 }, { at: 0.8, up: 58, arm: mid, grow: 1.25 }, { at: 0.86, up: 34, arm: low }, { at: 0.92, up: 58, arm: mid, grow: 1.25 }, { at: 0.99 }]),
      head: [{ at: 0, rot: -12, x: -7, rotY: -25 }, { at: 0.18, rot: -12, x: -7, rotY: -25 }, { at: 0.26 }, { at: 0.42 }, { at: 0.5, rot: 12, x: 7, rotY: 25 }, { at: 0.68, rot: 12, x: 7, rotY: 25 }, { at: 0.76 }, { at: 0.92 }],
      ears: [{ at: 0, twist: -30 }, { at: 0.18, twist: -30 }, { at: 0.26, twist: 0, droop: 22 }, { at: 0.42, droop: 22 }, { at: 0.5, twist: 30 }, { at: 0.68, twist: 30 }, { at: 0.76, droop: -24 }, { at: 0.92, droop: -24 }],
    },
  },
  small: {
    dur: 0.8,
    still: 0.42,
    ch: {
      head: [{ at: 0.3, y: 10, rotX: 22 }, { at: 0.55, y: 10, rotX: 22 }, { at: 0.75 }],
      ears: k('droop', [0.3, -22], [0.55, -22], [0.78, 4]),
    },
  },
  // Arms square, like a weightlifter, held.
  medium: {
    dur: 1.3,
    still: 0.5,
    front: ['nearArm', 'farArm'],
    ch: {
      body: [{ at: 0.14, y: 4 }, { at: 0.3, y: -13 }, { at: 0.66, y: -13 }, { at: 0.8, y: 2 }],
      head: [{ at: 0.3, rot: 10 }, { at: 0.48, rot: -10 }, { at: 0.66, rot: -10 }],
      ...both([{ at: 0.3, up: 95, arm: robotFlex, grow: 1.35 }, { at: 0.7, up: 95, arm: robotFlex, grow: 1.35 }]),
      ears: k('droop', [0.3, -24], [0.48, 12], [0.66, -24]),
    },
  },
  // Lift off: arms straight up, antennae spinning, head ticking side to side.
  big: {
    dur: 2,
    still: 0.55,
    front: ['nearArm', 'farArm'],
    ch: {
      body: [{ at: 0.1, y: 5, sx: 1.05, sy: 0.93 }, { at: 0.2, y: -26 }, { at: 0.4, y: -26, rot: -10 }, { at: 0.52, y: -34, rot: 10 }, { at: 0.72, y: -34 }, { at: 0.84, y: 4, sx: 1.06, sy: 0.92 }],
      head: [{ at: 0.2, rot: -12 }, { at: 0.36, rot: -12 }, { at: 0.44, rot: 12 }, { at: 0.56, rot: 12 }, { at: 0.64, rot: -12 }, { at: 0.76, rot: -12 }],
      nearArm: [{ at: 0.24, up: 140, arm: high, grow: 1.55 }, { at: 0.36, up: 140, arm: high, grow: 1.55 }, { at: 0.48, up: 100, arm: robotFlex, grow: 1.4 }, { at: 0.6, up: 140, arm: high, grow: 1.55 }, { at: 0.76, up: 140, arm: high, grow: 1.55 }],
      farArm: [{ at: 0.24, up: 140, arm: high, grow: 1.55 }, { at: 0.36, up: 100, arm: robotFlex, grow: 1.4 }, { at: 0.48, up: 140, arm: high, grow: 1.55 }, { at: 0.76, up: 140, arm: high, grow: 1.55 }],
      ears: [0.14, 0.28, 0.42, 0.56, 0.7].map((at, i) => ({ at, twist: i % 2 ? 30 : -30 })),
    },
  },
}

const BOOMI: Signature = {
  // The whole bird cocks to one side, a wing cupped by its ear tuft.
  listening: {
    fade: 1.9,
    dur: 3.6,
    ch: {
      body: [{ at: 0, rot: 11, sx: 1.03, sy: 1.03, y: 2 }, { at: 0.5, rot: 11 }, { at: 0.6, rot: 9, y: 7, sy: 0.95, sx: 1.05 }, { at: 0.72, rot: 11 }],
      nearArm: [wing(0, 90, ear, 2.5)],
      ears: k('droop', [0, -18], [0.6, 4], [0.72, -18]),
    },
  },
  // Cocked the other way, wing tip under the beak.
  thinking: {
    fade: 1.45,
    dur: 4.6,
    ch: {
      body: k('rot', [0, -10], [0.45, -12], [0.62, -4], [0.85, -4]),
      // The 2D wing art is a thin hook that never reads as a hand, so it stays
      // by the side there. 3D takes `arm` and still brings the tip to the chin.
      nearArm: [{ at: 0, up: 0, arm: chin }],
      ears: [{ at: 0, droop: 6, twist: -10 }, { at: 0.45, droop: 16, twist: -16 }, { at: 0.62, droop: -18 }, { at: 0.85, droop: -18 }],
      nearLeg: [{ at: 0.1 }, { at: 0.15, y: -8 }, { at: 0.2 }, { at: 0.25, y: -8 }, { at: 0.3 }],
    },
  },
  // Puffs up on each phrase and opens both wings.
  speaking: {
    fade: 1.7,
    dur: 2.6,
    ch: {
      body: [{ at: 0 }, { at: 0.16, sx: 1.09, sy: 1.05, y: -5, rot: -5 }, { at: 0.34, sx: 0.97, sy: 0.98 }, { at: 0.6, sx: 1.09, sy: 1.05, y: -5, rot: 5 }, { at: 0.8, sx: 0.97, sy: 0.98 }],
      nearArm: [wing(0, 10, low, 1.2), wing(0.16, 62, mid, 2.4), wing(0.34, 24, low, 1.7), wing(0.6, 72, mid, 2.4), wing(0.8, 20, low, 1.3)],
      farArm: [wing(0.05, 10, low, 1.2), wing(0.16, 62, mid, 2.4), wing(0.34, 24, low, 1.7), wing(0.6, 72, mid, 2.4), wing(0.8, 20, low, 1.3)],
      ears: k('droop', [0.16, -16], [0.34, 8], [0.6, -16], [0.8, 8]),
    },
  },
  // A slow waddle from foot to foot, with a ruffle.
  waiting: {
    fade: 1.45,
    dur: 3.6,
    ch: {
      body: [
        { at: 0, rot: -15, x: -13 }, { at: 0.22, y: -9 }, { at: 0.38, rot: 15, x: 13 }, { at: 0.55, y: -9 }, { at: 0.66, rot: -15, x: -13 },
        { at: 0.76, sx: 1.12, sy: 0.96 }, { at: 0.82, sx: 0.96 }, { at: 0.88, sx: 1.1, sy: 0.97 },
      ],
      nearLeg: [{ at: 0.1 }, { at: 0.22, y: -15 }, { at: 0.34 }],
      farLeg: [{ at: 0.44 }, { at: 0.55, y: -15 }, { at: 0.66 }],
      nearArm: [wing(0.7, 0, low, 1), wing(0.76, 55, low, 1.7), wing(0.82, 15, low, 1.3), wing(0.88, 50, low, 1.6), wing(0.95, 0, low, 1)],
      farArm: [wing(0.7, 0, low, 1), wing(0.76, 55, low, 1.7), wing(0.82, 15, low, 1.3), wing(0.88, 50, low, 1.6), wing(0.95, 0, low, 1)],
    },
  },
  // No neck: a small bow from the whole body.
  small: {
    dur: 0.9,
    still: 0.42,
    ch: {
      body: [{ at: 0.42, y: 8, sy: 0.9, sx: 1.07, rot: 5 }, { at: 0.75, y: -2 }],
      ears: k('droop', [0.3, -20], [0.65, 8]),
    },
  },
  // Two happy wingbeats and a little lift.
  medium: {
    dur: 1.3,
    still: 0.3,
    ch: {
      body: [{ at: 0.12, y: 4, sy: 0.93, sx: 1.06 }, { at: 0.32, y: -13, sy: 1.04 }, { at: 0.52, y: -7 }, { at: 0.68, y: -13 }, { at: 0.86, y: 3, sy: 0.93, sx: 1.06 }],
      nearArm: [wing(0.3, 72, mid, 2.4), wing(0.48, 26, low, 1.75), wing(0.66, 72, mid, 2.4), wing(0.86, 10, low, 1.1)],
      farArm: [wing(0.3, 72, mid, 2.4), wing(0.48, 26, low, 1.75), wing(0.66, 72, mid, 2.4), wing(0.86, 10, low, 1.1)],
      ears: k('droop', [0.32, -16], [0.52, 8], [0.68, -16]),
    },
  },
}

/** A shared clip with the 2D arm keys reshaped; the 3D `arm` shapes stay. */
const rearm = (clip: Clip, shape: (key: Key) => Partial<Key>): Clip => {
  const ch = { ...clip.ch }
  for (const side of ['nearArm', 'farArm'] as const) {
    if (ch[side]) ch[side] = ch[side].map((key) => ({ ...key, ...shape(key) }))
  }
  return { ...clip, ch }
}

// Ava has a neck and a real shoulder. The shared clap slides the arms out from
// the body and draws them half as big again, which parts a sleeve from its
// shoulder; and the shared chin pose stops at the chest.
const seated = (clip: Clip): Clip => rearm(clip, (key) => ({ tuck: 0, grow: Math.min(key.grow ?? 1, 1.12), ...((key.up ?? 0) < -20 && { up: -47, y: -10 }), ...(key.up === 52 && { up: 30 }) }))
const AVA: Signature = {
  thinking: { ...rearm(STATES.thinking.loop, () => ({ up: -138, grow: 1.12 })), front: ['nearArm'] },
  medium: seated(mediumCorrect),
  big: seated(BIG.clap),
}

// Laki's arm slots are his back legs. Raised to talk with, one lies across his
// shell like a log, so they stay under him.
const LAKI: Signature = {
  speaking: { ...rearm(STATES.speaking.loop, (key) => ({ up: (key.up ?? 0) * 0.2, grow: 1 })), front: [] },
}

// Simorgh's wings are wide: raised like an arm they cover the beak, so they
// open out to the sides.
const clearOfFace = (key: Key): Partial<Key> => ((key.up ?? 0) > 30 ? { up: Math.min(45, key.up! * 0.55), grow: 1.15, tuck: -14 } : {})
const SIMORGH: Signature = {
  // In 3D a wing brought to the chin is a flat patch over the belly, so it
  // stays at the side; 2D keeps the shared pose.
  thinking: rearm(STATES.thinking.loop, () => ({ arm: { out: 55, fwd: 12 } })),
  medium: rearm(mediumCorrect, clearOfFace),
  tryAgain: rearm(TRY_AGAIN.tilt, clearOfFace),
}

// Boomi's biggest moment has to lift its wings higher than the medium one does.
BOOMI.big = rearm(BIG.flap, (key) => {
  const up = (key.up ?? 0) > 30 ? 110 : (key.up ?? 0) > 0 ? 45 : key.up ?? 0
  // The wind-up key stays narrow, or the wing would pop to full width.
  return { up, wide: up > 0 ? 2.3 : 1.2, grow: up > 0 ? 1.25 : 1.1, tuck: up * 0.09 }
})

// A child with a neck and a real shoulder. The shared clap slides the arms out
// from the body and draws them half as big again, which parts a sleeve from its
// shoulder, and lifts them over the mouth; and the shared chin pose stops at
// the chest.
const chinHand = (up: number, grow: number): Clip => ({
  ...rearm(STATES.thinking.loop, () => ({ up, grow })),
  front: ['nearArm'],
})
const KIAN: Signature = { thinking: chinHand(-138, 1.12) }
const NOVA: Signature = { thinking: chinHand(-142, 1), medium: seated(mediumCorrect), big: seated(BIG.clap) }

export const SIGNATURES: Record<string, Signature> = { kian: KIAN, nova: NOVA, ava: AVA, laki: LAKI, roozi: ROOZI, robo: ROBO, simorgh: SIMORGH, boomi: BOOMI }

export function reactionClip(name: ReactionName, size: ReactionSize, p: Personality, slug = ''): Clip {
  const own = SIGNATURES[slug]?.[name === 'tryAgain' ? name : size]
  if (own) return own
  if (name === 'tryAgain') return TRY_AGAIN[p.tryAgain]
  return size === 'small' ? smallCorrect : size === 'medium' ? mediumCorrect : BIG[p.correct]
}

/** A state's loop for this character: its own, or the shared one. */
export const stateLoop = (name: StateName, slug = ''): Clip => SIGNATURES[slug]?.[name] ?? STATES[name].loop

// ── idle variety ────────────────────────────────────────────────────────────

export interface Fidget {
  name: string
  clip: Clip
  /** where the eyes go while it plays; the performer mirrors it at random */
  gaze?: { x: number; y: number }
}

/** Level 1: small and frequent. Level 2: after a while, bigger. */
export const FIDGETS: Record<1 | 2, Fidget[]> = {
  1: [
    { name: 'glance', gaze: { x: 0.6, y: 0 }, clip: { dur: 1.6, ch: { head: [{ at: 0.25, rot: 5, x: 2, rotY: 3 }, { at: 0.72, rot: 5, x: 2, rotY: 3 }] } } },
    { name: 'shift', clip: { dur: 2, ch: { body: [{ at: 0.3, x: 3, rot: 3 }, { at: 0.7, x: 3, rot: 3 }], head: k('rot', [0.35, -4], [0.75, -4]) } } },
    { name: 'earFlick', clip: { dur: 0.8, ch: { ears: k('droop', [0.2, -20], [0.4, 10], [0.6, -14]), head: k('rot', [0.4, 3]) } } },
    { name: 'tailSwish', clip: { dur: 1.3, ch: { tail: wag(3, 16), body: k('rot', [0.5, -1.5]) } } },
    { name: 'bob', clip: { dur: 0.9, ch: { body: [{ at: 0.3, y: 2, sy: 0.97 }, { at: 0.6, y: -3, sy: 1.02 }] } } },
  ],
  2: [
    {
      name: 'lookAround',
      gaze: { x: -0.55, y: -0.2 },
      clip: {
        dur: 3, ch: {
          head: [{ at: 0.18, rot: -8, x: -3, rotY: -5 }, { at: 0.4, rot: -8, x: -3, rotY: -5 }, { at: 0.6, rot: 8, x: 3, rotY: 5 }, { at: 0.82, rot: 8, x: 3, rotY: 5 }],
          body: k('rot', [0.3, -3], [0.7, 3]),
        },
      },
    },
    {
      name: 'reach',
      clip: {
        dur: 2.4, ch: {
          body: [{ at: 0.35, sx: 0.95, sy: 1.08 }, { at: 0.65, sx: 0.94, sy: 1.09 }, { at: 0.85, sx: 1.03, sy: 0.97 }],
          head: k('rotX', [0.35, -12], [0.65, -14]),
          ...both([{ at: 0.35, up: 96, arm: high }, { at: 0.65, up: 104, arm: high }]),
          ears: k('droop', [0.4, 14], [0.65, 18]),
        },
      },
    },
    {
      name: 'littleDance',
      clip: {
        dur: 2, ch: {
          body: [{ at: 0.2, x: -5, y: -3, rot: -6 }, { at: 0.4, x: 5, y: -3, rot: 6 }, { at: 0.6, x: -5, y: -3, rot: -6 }, { at: 0.8, x: 5, y: -3, rot: 6 }],
          ...both([{ at: 0.2, up: 40, arm: mid }, { at: 0.4, up: 8, arm: low }, { at: 0.6, up: 40, arm: mid }, { at: 0.8, up: 8, arm: low }]),
          ears: k('droop', [0.25, 12], [0.45, -12], [0.65, 12]),
          tail: wag(5, 14),
        },
      },
    },
  ],
}
