/**
 * What a gesture looks like in 3D.
 *
 * The shared planner (`planGesture`) still decides *whether* a gesture plays as
 * its parts, its fallback or not at all; this table only changes what is played
 * once that is decided. Anything not listed here plays the 2D poses, which mean
 * the same thing in both renderers.
 *
 * Duration always comes from the 2D plan, so `onEnd` fires at the same moment
 * whichever renderer is drawing.
 */

import type { CharacterSpec, Gesture, LayerName } from '../types.js'
import type { Pose, TimedAction } from '../timing.js'
import type { MotionTarget } from '../motion.js'
import type { GesturePlan } from '../gestures.js'
import { armPose, armRig, boundArm, boundKey, type ArmKey } from './arms.js'

/** Timing overrides; anything omitted is inherited from the 2D action. */
export interface Timing3D {
  anticipation?: number
  settle?: number
  antTime?: number
  settleTime?: number
}

export type Part3DMotion =
  | (Timing3D & { on: Exclude<MotionTarget, 'nearArm' | 'farArm'>; poses: Pose[] })
  /** `arms` is both, mirrored by the solver */
  | (Timing3D & { on: 'nearArm' | 'farArm' | 'arms'; keys: ArmKey[] })

export interface Gesture3DDef {
  /** replaces the 2D parts; must cover exactly the same layers */
  parts?: Part3DMotion[]
  /** optional layers on top of the parts, added where the joint is free */
  extras?: Part3DMotion[]
  /** replaces the 2D fallback; the first entry is on `body` */
  fallback?: Part3DMotion[]
}

/**
 * Anticipation and settle strength for a part that must not squash. Not 0: that
 * would also remove the two time windows, and the part would drift out of step
 * with the ones it moves with. Squash on every nested joint multiplies.
 */
export const QUIET = 0.001

const quiet = { anticipation: QUIET, settle: QUIET }

// ── arm keys ────────────────────────────────────────────────────────────────
//
// `stubby` is what a flipper does instead: it cannot meet the other hand or
// cross the chest, so it swings wide and clear of the body.

const flipUp: ArmKey = { out: 135, lift: 16, slide: 32, stretch: 1.5 }
const flipMid: ArmKey = { out: 90, lift: 7, slide: 30, stretch: 1.5 }
const flipIn: ArmKey = { out: 5, fwd: 60, across: 55, slide: 34 }

// Palms together just below the shoulders, in front of the chest. Open is wide
// enough that the beat shows from across a room.
const clapOpen: ArmKey = { low: true, reach: [21, -5, 11], stubby: flipMid, broad: { out: 30, fwd: 30, slide: 18 } }
const clapShut: ArmKey = { meet: true, low: true, reach: [4.5, -7, 11], stubby: flipIn, broad: { out: -62, fwd: 34, slide: 22 } }

// The hand up beside the head, palm to the viewer, swinging over the shoulder:
// near vertical, so it reads apart from a level point and a forward high five.
const waveOut: ArmKey = { out: 142, fwd: -12, lift: 2, slide: 6, stretch: 1.25, stubby: flipMid }
const waveIn: ArmKey = { out: 164, fwd: -12, lift: 2, slide: 6, stretch: 1.25, stubby: flipUp }

// Forearms out and forward, shoulders up: "who knows?"
const shrugArms: ArmKey = { out: 40, fwd: 45, across: -40, lift: 12, slide: 4, stubby: { out: 95, lift: 14, slide: 30, stretch: 1.5 } }

// To its own side and level, swung round toward the viewer so it does not lie flat.
const pointArm: ArmKey = { out: 90, lift: 3, across: 38, slide: 5, stretch: 1.3, stubby: { out: 92, across: 25, lift: 9, slide: 34, stretch: 1.5 } }

// Raised beside the head, then pushed at the viewer's hand. A direction with
// only part of its swing forward, not a point straight ahead: a flat wing
// pitched all the way to the viewer turns edge-on and all but vanishes.
// The reach comes from the arm: a shoulder slid forward looks torn off at an angle.
const fiveUp: ArmKey = { out: 152, fwd: -18, lift: 10, slide: 2, stretch: 1.5 }
const fivePush: ArmKey = { out: 150, fwd: -36, lift: 11, slide: 3, stretch: 1.5 }

const hugOpen: ArmKey = { out: 96, fwd: 25, across: -15, stretch: 1.15, stubby: flipMid }
// Crossed, one above the other, so the two arms do not run through each other.
const hugFar: ArmKey = { meet: true, reach: [-15, 0, 7], stubby: flipIn, broad: { out: -76, fwd: 30, slide: 30, lift: -5, stretch: 1.15 } }
const hugNear: ArmKey = { meet: true, reach: [-15, -17, 11], stubby: flipIn, broad: { out: -72, fwd: 36, slide: 26, lift: -14, stretch: 1.15 } }

// A cheer's V, higher than a jump's arms and outside the hair.
const cheerUp = { out: 156, fwd: -14, lift: 12, slide: 4, stretch: 1.5 }
const cheerPump = { out: 140, fwd: -18, lift: 8, slide: 4, stretch: 1.45 }
const armsUp: ArmKey = { out: 130, fwd: -28, lift: 5, slide: 8, stretch: 1.35 }
const armsHigh: ArmKey = { out: 134, fwd: -20, lift: 7, slide: 6, stretch: 1.4 }
const armsPump: ArmKey = { out: 108, fwd: -30, slide: 6, stretch: 1.2 }
const armsFling: ArmKey = { out: 102, fwd: -12, lift: 3, slide: 4, stretch: 1.2 }
const armsLoose: ArmKey = { out: 55, fwd: 30 }

const danceHigh: ArmKey = { out: 130, fwd: -30, slide: 6, stretch: 1.25, stubby: flipUp }
const danceLow: ArmKey = { out: 45, fwd: 55, across: 15, stubby: { out: 20, slide: 20 } }

// Little fists on the tummy, shaken up and down. Any higher and a wing is a bar
// across the face.
const giggleA: ArmKey = { reach: [11, -9, 12], broad: { out: -53, fwd: 30, slide: 20 } }
const giggleB: ArmKey = { reach: [13, -17, 12], broad: { out: -38, fwd: 34, slide: 22 } }

// Peekaboo: hands up in front while ducked, thrown wide on the pop.
const peekHide: ArmKey = { reach: [20, -4, 13] }

// ── pose helpers ────────────────────────────────────────────────────────────

/** Pitch keys as poses, for a joint that only tips. */
const pitch = (...deg: number[]): Pose[] => deg.map((rotX) => ({ rotX }))

/** An optional layer that moves without squashing. */
const add = (on: Exclude<MotionTarget, 'nearArm' | 'farArm'>, poses: Pose[]): Part3DMotion => ({ on, poses, ...quiet })
const addArms = (on: 'nearArm' | 'farArm' | 'arms', keys: ArmKey[]): Part3DMotion => ({ on, keys, ...quiet })

/** Pitch the torso, and pitch the legs (its children) back so the feet stay put. */
const lean = (...deg: number[]): Part3DMotion[] => [
  add('torso', pitch(...deg)),
  add('nearLeg', pitch(...deg.map((d) => -d))),
  add('farLeg', pitch(...deg.map((d) => -d))),
]

/** The same for a turn of the torso. */
const twist = (...deg: number[]): Part3DMotion[] => [
  add('torso', deg.map((rotY) => ({ rotY }))),
  add('nearLeg', deg.map((rotY) => ({ rotY: -rotY }))),
  add('farLeg', deg.map((rotY) => ({ rotY: -rotY }))),
]

/** The tail dipped out of the way of a raised near arm. */
const tailAside = add('tail', [{ rot: 18 }, { rot: 20 }, { rot: 18 }, {}])

/**
 * Ears that trail a beat: still while the arms start, then flung out and left
 * to die down. `deg` is how far the first swing goes.
 */
const flick = (deg: number): Part3DMotion[] => {
  const swing = [0, 0, 1, -0.7, 0.45, -0.2, 0]
  return [
    add('earL', swing.map((k) => ({ rot: -deg * k }))),
    add('earR', swing.map((k) => ({ rot: deg * k }))),
  ]
}

/** A tail wagging for `beats` swings, then still. */
const wag = (beats: number): Part3DMotion =>
  add('tail', [...Array.from({ length: beats }, (_, i) => {
    const s = i % 2 ? -1 : 1
    return { rot: 13 * s, rotY: 30 * s }
  }), {}])

export const GESTURES_3D: Partial<Record<Gesture, Gesture3DDef>> = {
  wave: {
    parts: [{ on: 'nearArm', keys: [waveOut, waveIn, waveOut, waveIn, waveOut, 'rest'] }],
    extras: [
      ...flick(7),
      add('head', [{ rot: -8 }, { rot: -9 }, { rot: -8 }, { rot: -9 }, { rot: -7 }, {}]),
      tailAside,
    ],
    fallback: [
      { on: 'body', poses: [{ rot: -9, rotY: -20 }, { rot: 9, rotY: 20 }, { rot: -7, rotY: -15 }, {}] },
      wag(3),
    ],
  },

  clap: {
    parts: [{ on: 'arms', settle: QUIET, settleTime: 0.03, keys: [clapOpen, clapShut, clapOpen, clapShut, clapOpen, clapShut, clapShut, 'rest'] }],
    extras: [
      ...flick(10), wag(5),
      add('body', [{ y: -1 }, { y: 2 }, { y: -2 }, { y: 2 }, { y: -2 }, { y: 2 }, { y: 1 }, {}]),
      add('head', pitch(-4, 8, -4, 8, -4, 8, 5, 0)),
    ],
    fallback: [
      {
        on: 'body',
        poses: [{ y: -6, rotX: -5 }, { y: 1, rotX: 7, sx: 1.05, sy: 0.95 }, { y: -6, rotX: -5 }, { y: 1, rotX: 7, sx: 1.05, sy: 0.95 }, {}],
      },
    ],
  },

  shrug: {
    parts: [{ on: 'arms', settle: QUIET, settleTime: 0.1, keys: [shrugArms, shrugArms, shrugArms, shrugArms, shrugArms, 'rest'] }],
    extras: [add('head', [{ rot: 13, y: 3 }, { rot: 14, y: 3 }, { rot: 14, y: 3 }, { rot: 14, y: 3 }, { rot: 13, y: 3 }, {}])],
    fallback: [
      { on: 'body', poses: [{ y: -5, sx: 1.03, sy: 0.97, rot: 7 }, { y: -5, sx: 1.03, sy: 0.97, rot: 8 }, {}] },
    ],
  },

  point: {
    parts: [{ on: 'nearArm', settle: QUIET, settleTime: 0.1, keys: [pointArm, pointArm, pointArm, pointArm, pointArm, 'rest'] }],
    extras: [
      // Only a little turn: from 40° on the far side any more hides an eye.
      ...twist(2, 3, 3, 3, 2, 0),
      add('head', [{ rot: 7 }, { rot: 8 }, { rot: 8 }, { rot: 8 }, { rot: 7 }, {}]),
      tailAside,
    ],
    fallback: [
      { on: 'body', poses: [{ x: 6, rot: 9 }, { x: 7, rot: 10 }, { x: 6.5, rot: 9 }, {}] },
    ],
  },

  cheer: {
    parts: [{ on: 'arms', settle: QUIET, settleTime: 0.05, keys: [cheerUp, cheerPump, cheerUp, cheerPump, cheerUp, cheerUp, 'rest'] }],
    extras: [
      ...flick(9),
      add('body', [{ y: -11 }, { y: 0 }, { y: -12 }, { y: 0 }, { y: -8 }, {}]),
      add('head', pitch(-14, -8, -15, -8, -13, 0)),
      wag(5),
    ],
    fallback: [
      {
        on: 'body',
        poses: [
          { y: -9, rotX: -7, sx: 0.96, sy: 1.05, rotY: -16 }, { y: 0, sx: 1.04, sy: 0.95 },
          { y: -9, rotX: -7, sx: 0.96, sy: 1.05, rotY: 16 }, {},
        ],
      },
      add('head', pitch(-10, 0, -10, 0)),
      wag(3),
    ],
  },

  highfive: {
    parts: [{ on: 'nearArm', settle: QUIET, settleTime: 0.08, keys: [fiveUp, fiveUp, fivePush, fivePush, fivePush, fiveUp, 'rest'] }],
    extras: [
      ...flick(11),
      ...lean(-3, -4, 9, 9, 1, 0),
      add('body', [{}, {}, { z: 7 }, { z: 7 }, {}, {}]),
      tailAside,
      add('head', [{ rot: -5 }, { rot: -5 }, { rot: -3, rotX: -8 }, { rot: -3, rotX: -8 }, {}, {}]),
    ],
    fallback: [
      {
        on: 'body',
        poses: [{ y: -6, rot: 5, rotX: -6 }, { y: -6, rot: 5, rotX: -6 }, { y: -9, z: 12, rotX: 13, rot: 6 }, {}],
      },
    ],
  },

  hug: {
    parts: [
      { on: 'farArm', keys: [hugOpen, hugOpen, hugFar, hugFar, hugFar, hugFar, 'rest'] },
      { on: 'nearArm', keys: [hugOpen, hugOpen, hugNear, hugNear, hugNear, hugNear, 'rest'] },
    ],
    extras: [
      ...lean(-4, -5, 11, 12, 11, 12, 0),
      add('head', [{ rotX: -8 }, { rotX: -8 }, { rot: 13, rotX: 6 }, { rot: 14, rotX: 7 }, { rot: 12, rotX: 6 }, { rot: 14, rotX: 7 }, {}]),
      wag(6),
    ],
    fallback: [
      {
        on: 'body',
        poses: [
          { sx: 1.07, sy: 0.98, rotX: -5 }, { sx: 0.93, sy: 1.02, rot: -7, rotX: 9 }, { sx: 0.92, sy: 1.02, rot: 7, rotX: 9 },
          { sx: 0.93, sy: 1.02, rot: -5, rotX: 8 }, {},
        ],
      },
      wag(4),
    ],
  },

  stretch: {
    parts: [
      { on: 'arms', keys: [armsFling, armsUp, armsHigh, armsHigh, armsLoose, 'rest'] },
      {
        on: 'body',
        poses: [{ sx: 0.99, sy: 1.02 }, { sx: 0.96, sy: 1.06 }, { sx: 0.95, sy: 1.07 }, { sx: 0.96, sy: 1.06 }, { sx: 1.02, sy: 0.98 }, {}],
      },
    ],
    extras: [...lean(-4, -10, -13, -12, -2, 0), add('head', pitch(-8, -16, -19, -17, -4, 0))],
    fallback: [
      {
        on: 'body',
        poses: [
          { sx: 0.97, sy: 1.05, rotX: -5 }, { sx: 0.92, sy: 1.11, rotX: -10 }, { sx: 0.91, sy: 1.12, rotX: -11 },
          { sx: 0.92, sy: 1.11, rotX: -10 }, { sx: 1.03, sy: 0.97 }, {},
        ],
      },
    ],
  },

  dance: {
    parts: [
      {
        on: 'body',
        poses: [
          ...[-1, 1, -1, 1, -1, 1].map((s) => ({ x: 9 * s, y: -5, rot: 5 * s, rotY: 26 * s })),
          {},
        ],
      },
      { on: 'farArm', keys: [danceHigh, danceLow, danceHigh, danceLow, danceHigh, danceLow, 'rest'] },
      { on: 'nearArm', keys: [danceLow, danceHigh, danceLow, danceHigh, danceLow, danceHigh, 'rest'] },
    ],
    extras: [
      add('head', [...[-1, 1, -1, 1, -1, 1].map((s) => ({ rot: -9 * s, rotY: -14 * s })), {}]),
      add('farLeg', [{ y: -6 }, {}, { y: -6 }, {}, { y: -6 }, {}, {}]),
      add('nearLeg', [{}, { y: -6 }, {}, { y: -6 }, {}, { y: -6 }, {}]),
      wag(6),
    ],
    fallback: [
      {
        on: 'body',
        poses: [
          ...[-1, 1, -1, 1, -1, 1].map((s) => ({ x: 7 * s, y: -7, rot: 8 * s, rotY: 28 * s })),
          {},
        ],
      },
      wag(6),
    ],
  },

  // The body does in both renderers what it does in 2D; the arms sell it.
  jump: {
    extras: [addArms('arms', [armsHigh, armsUp, 'rest']), add('head', pitch(-12, -6, 0))],
  },

  bounce: {
    extras: [
      addArms('arms', [armsUp, armsLoose, armsPump, armsLoose, armsPump, 'rest']),
      add('head', pitch(-9, 7, -7, 6, -4, 0)),
    ],
  },

  spin: {
    extras: [addArms('arms', [armsFling, armsFling, armsFling, 'rest'])],
  },

  giggle: {
    extras: [
      addArms('arms', [giggleA, giggleB, giggleA, giggleB, giggleA, giggleB, giggleA, 'rest']),
      add('head', [
        { rotX: 12, rot: 6 }, { rotX: 5, rot: 6 }, { rotX: 13, rot: 3 }, { rotX: 5 },
        { rotX: 12, rot: -4 }, { rotX: 5, rot: -6 }, { rotX: 10, rot: -3 }, {},
      ]),
    ],
  },

  // A twist about the upright axis, which the drawing could only fake as a sway.
  wiggle: {
    parts: [{
      on: 'body',
      poses: [
        ...[-32, 32, -32, 32, -22, 16].map((rotY) => ({ rotY, rot: rotY / 11 })),
        {},
      ],
    }],
    extras: [
      addArms('arms', [armsLoose, armsLoose, armsLoose, armsLoose, armsLoose, armsLoose, 'rest']),
      add('head', [...[18, -18, 18, -18, 12, -8].map((rotY) => ({ rotY })), {}]),
      wag(6),
    ],
  },

  peek: {
    parts: [
      {
        on: 'body',
        poses: [
          { sx: 1.04, sy: 0.88, rot: -4, rotX: 8 }, { sx: 1.05, sy: 0.86, rot: -7, rotX: 9 },
          { sx: 1.05, sy: 0.86, rot: 7, rotX: 9 }, { sx: 1.04, sy: 0.87, rot: 5, rotX: 8 },
          { y: -10, sx: 0.96, sy: 1.08, rotX: -5, z: 6 }, {},
        ],
      },
      {
        // The head leads each side; chin kept up, since peeking means still looking.
        on: 'head',
        poses: [
          { rot: -6, rotX: -5 }, { rot: -10, rotX: -6 }, { rot: 10, rotX: -6 }, { rot: 7, rotX: -5 }, { rotX: -4 }, {},
        ],
      },
    ],
    extras: [addArms('arms', [peekHide, peekHide, peekHide, peekHide, armsFling, 'rest'])],
    // Laki, whose head cannot dip into the shell, still peeks with everything else.
    fallback: [
      {
        on: 'body',
        poses: [
          { sx: 1.04, sy: 0.88, rot: -4, rotX: 8 }, { sx: 1.05, sy: 0.86, rot: -7, rotX: 9 },
          { sx: 1.05, sy: 0.86, rot: 7, rotX: 9 }, { sx: 1.04, sy: 0.87, rot: 5, rotX: 8 },
          { y: -10, sx: 0.96, sy: 1.08, rotX: -5, z: 6 }, {},
        ],
      },
      addArms('arms', [peekHide, peekHide, peekHide, peekHide, armsFling, 'rest']),
    ],
  },

  stomp: {
    parts: [
      {
        on: 'nearLeg',
        poses: [{ y: -9, rotX: -55, z: 7 }, {}, { y: -9, rotX: -55, z: 7 }, {}, {}],
      },
      {
        on: 'body',
        poses: [
          { y: -3, rot: -5, rotX: -7 }, { y: 1, rot: 1, rotX: 9, sx: 1.05, sy: 0.94 },
          { y: -3, rot: -5, rotX: -7 }, { y: 1, rot: 1, rotX: 9, sx: 1.05, sy: 0.94 }, {},
        ],
      },
    ],
    extras: [
      addArms('arms', [{ out: 85, fwd: 15, lift: 4 }, { out: 30, fwd: 10 }, { out: 85, fwd: 15, lift: 4 }, { out: 30, fwd: 10 }, 'rest']),
      add('head', pitch(-6, 9, -6, 9, 0)),
    ],
    fallback: [
      {
        on: 'body',
        poses: [
          { y: -8, rot: -6, rotX: -8 }, { y: 1, rotX: 10, sx: 1.06, sy: 0.93 },
          { y: -8, rot: 6, rotX: -8 }, { y: 1, rotX: 10, sx: 1.06, sy: 0.93 }, {},
        ],
      },
    ],
  },

  nod: {
    parts: [{ on: 'head', poses: [{ rotX: -12 }, { rotX: 34, y: 4 }, { rotX: -8 }, { rotX: 28, y: 3 }, {}] }],
    fallback: [{ on: 'body', poses: pitch(-3, 10, -1, 7, 0) }],
  },

  shake: {
    parts: [{ on: 'head', poses: [-36, 36, -32, 26, 0].map((rotY) => ({ rotY })) }],
    fallback: [{ on: 'body', poses: [-24, 24, -18, 0].map((rotY) => ({ rotY })) }],
  },

  tilt: {
    parts: [{ on: 'head', poses: [{ rot: -16, rotY: 6 }, { rot: -19, rotY: 7 }, { rot: -18, rotY: 6 }, { rot: -19, rotY: 7 }, {}] }],
    fallback: [
      { on: 'body', poses: [{ rot: -9, rotY: 9 }, { rot: -11, rotY: 11 }, { rot: -10, rotY: 10 }, { rot: -11, rotY: 11 }, {}] },
    ],
  },

  nuzzle: {
    parts: [{
      on: 'head',
      poses: [{ rot: -5, rotY: 8 }, { rot: 16, rotY: -16, rotX: 9, y: 3 }, { rot: 13, rotY: -10, rotX: 7, y: 4 }, { rot: 16, rotY: -16, rotX: 9, y: 3 }, {}],
    }],
    extras: [wag(5)],
    fallback: [
      {
        on: 'body',
        poses: [{ rot: -4, rotY: 8 }, { rot: 10, rotY: -18, rotX: 7, y: 2 }, { rot: 8, rotY: -10, rotX: 5, y: 3 }, { rot: 10, rotY: -18, rotX: 7, y: 2 }, {}],
      },
      wag(4),
    ],
  },

  // Two breaths going back, then everything comes forward at once.
  sneeze: {
    parts: [{
      on: 'head',
      poses: [
        { rotX: -13, y: -1.5 }, { rotX: -7, y: -1 }, { rotX: -22, y: -3 }, { rotX: -26, y: -3 },
        { rotX: 28, y: 4, z: 5 }, { rotX: 7, y: 1 }, {},
      ],
    }],
    extras: [
      ...lean(-4, -2, -8, -10, 20, 5, 0),
      addArms('arms', ['rest', 'rest', { out: 30, fwd: 30 }, { out: 35, fwd: 40 }, { out: 65, fwd: -20 }, 'rest', 'rest']),
    ],
    fallback: [
      {
        on: 'body',
        poses: [
          { y: -1, rotX: -6 }, { rotX: -3 }, { y: -3, rotX: -10, sy: 1.05 }, { y: -3, rotX: -12, sy: 1.06 },
          { y: 2, rotX: 17, sx: 1.07, sy: 0.89 }, {},
        ],
      },
    ],
  },

  // The bow hinges at the waist, so it lives on the torso. `body` — the one 2D
  // layer — only dips, and legs (children of the torso) are pitched back by the
  // same amount so the feet stay planted.
  bow: {
    parts: [{ on: 'body', poses: [{ y: 1 }, { y: 2 }, { y: 2 }, { y: 1.5 }, {}] }],
    extras: [...lean(22, 30, 30, 27, 0), add('head', pitch(7, 10, 10, 9, 0))],
  },
}

export interface ResolvedPart {
  target: MotionTarget
  action: TimedAction
  /** true for a 3D-only addition, which yields to other gestures */
  extra: boolean
}

/**
 * How far out a raised arm is moved when the figure is turned, degrees: seen at
 * that angle, one held near the upright lies across the face.
 */
const TURNED_OUT = 34

/** A raised-arm key, and its stand-ins, held further from the head. */
const clearOfFace = (k: ArmKey): ArmKey => {
  if (k === 'rest') return k
  return {
    ...k,
    ...(!('reach' in k) && (k.out ?? 0) > 120 && { out: k.out! - TURNED_OUT }),
    ...(k.stubby && { stubby: clearOfFace(k.stubby) }),
    ...(k.broad && { broad: clearOfFace(k.broad) }),
  }
}

/** A cheer's arm on the side turned to the viewer, out and back of the face. */
function heldBack(part: ResolvedPart, spec: CharacterSpec): ResolvedPart {
  const rig = armRig(spec, part.target as 'nearArm' | 'farArm')
  const poses = [cheerUp, cheerPump, cheerUp, cheerPump, cheerUp, cheerUp, 'rest' as const]
    .map((k) => boundArm(rig, armPose(rig, boundKey(rig, k === 'rest' ? k : { ...k, out: k.out! - 50, fwd: -48 }))))
  return { ...part, action: { ...part.action, poses } }
}

/** The same part seen in a mirror: the other arm, and turns and leans reversed. */
function otherSide({ target, action, extra }: ResolvedPart, spec: CharacterSpec, def?: Gesture3DDef): ResolvedPart {
  const flip = (p: Pose): Pose => ({
    ...p,
    ...(p.x !== undefined && { x: -p.x }),
    ...(p.rot !== undefined && { rot: -p.rot }),
    ...(p.rotY !== undefined && { rotY: -p.rotY }),
  })
  if (target !== 'nearArm') return { target, extra, action: { ...action, poses: action.poses.map(flip) } }
  // Solved again from the keys, since the two arms are not drawn alike.
  const keyed = def?.parts?.find((m) => m.on === 'nearArm')
  const rig = armRig(spec, 'farArm')
  const poses = keyed && 'keys' in keyed ? keyed.keys.map((k) => boundArm(rig, armPose(rig, clearOfFace(k)))) : action.poses.map(flip)
  return { target: 'farArm', extra, action: { ...action, poses } }
}

/** `'lyr-head'` → `'head'`, `'rig-body'` → `'body'`, as the SVG rig reads gesture layers. */
export function gestureTarget(cls: string): MotionTarget | null {
  if (cls === 'rig-body') return 'body'
  if (cls === 'rig-root') return 'root'
  return cls.startsWith('lyr-') ? (cls.slice(4) as LayerName) : null
}

/**
 * The actions a planned gesture plays on a 3D model. `gaitLayers` are the layer
 * classes a running gait drives (`gaitDrivenLayers`).
 */
export function resolveGesture3D(
  g: Gesture,
  plan: GesturePlan,
  spec: CharacterSpec,
  has: (l: LayerName) => boolean,
  gaitLayers?: ReadonlySet<string>,
  /** the arm that the figure's turn brings between its face and the viewer */
  forward?: 'nearArm' | 'farArm',
): ResolvedPart[] {
  if (plan.mode === 'blocked') return []
  const flat = plan.parts.flatMap((p) => {
    // 2D extras have no place here: this table has its own.
    const target = p.optional ? null : gestureTarget(p.layer)
    return target ? [{ target, action: p.action }] : []
  })
  const first = flat[0]
  if (!first) return []
  const def = GESTURES_3D[g]
  const exists = (t: MotionTarget): boolean => t === 'root' || t === 'body' || has(t as LayerName)

  const expand = (motions: Part3DMotion[], extra: boolean): ResolvedPart[] =>
    motions.flatMap((m) => {
      const targets: MotionTarget[] = m.on === 'arms' ? ['farArm', 'nearArm'] : [m.on]
      return targets.filter(exists).map((target) => {
        const { dur: _, poses: __, ...timing } = (flat.find((p) => p.target === target) ?? first).action
        const { anticipation, settle, antTime, settleTime } = m
        const own = Object.fromEntries(
          Object.entries({ anticipation, settle, antTime, settleTime }).filter(([, v]) => v !== undefined),
        )
        let poses: Pose[]
        if ('keys' in m) {
          const rig = armRig(spec, target as 'nearArm' | 'farArm')
          poses = m.keys.map((k) => boundArm(rig, armPose(rig, boundKey(rig, k))))
        } else poses = m.poses
        return { target, extra, action: { ...timing, ...own, dur: first.action.dur, poses } }
      })
    })

  if (forward && plan.mode === 'parts') {
    const out = resolveGesture3D(g, plan, spec, has, gaitLayers)
    // Only a one-armed gesture changes sides, and never a trunk's (`armReach`).
    const oneArm = spec.armReach === undefined && has('farArm') && !gaitLayers?.has('lyr-farArm') &&
      flat.every((p) => p.target === 'nearArm')
    // A one-armed one stays on the arm at the back; in a cheer, with both
    // arms up, the forward one is held out and back.
    if (oneArm) return forward === 'nearArm' ? out.map((p) => otherSide(p, spec, def)) : out
    return g === 'cheer' ? out.map((p) => (p.target === forward ? heldBack(p, spec) : p)) : out
  }

  if (plan.mode === 'fallback') {
    // A character's own way of acting it out is the same in both renderers.
    if (spec.gestureArms?.[g]?.['rig-body']) {
      // All but the poses the sculpt needs different.
      const sculpted: Partial<Record<string, readonly Pose[]>> = spec.body3d?.gestureArms?.[g] ?? {}
      return flat.map((p) => {
        const poses = sculpted[`lyr-${p.target}`]
        return { ...p, extra: false, action: poses ? { ...p.action, poses: [...poses] } : p.action }
      })
    }
    const [main, ...rest] = def?.fallback ?? []
    if (!main) return flat.map((p) => ({ ...p, extra: false }))
    return [...expand([main], false), ...expand(rest, true)]
  }

  // An optional part the plan left out stays out here too.
  const main = def?.parts
    ? expand(def.parts, false).filter((m) => flat.some((p) => p.target === m.target))
    : flat.map((p) => ({ ...p, extra: false }))
  const extras = expand(def?.extras ?? [], true).filter(({ target }) => {
    if (main.some((p) => p.target === target)) return false
    if (gaitLayers?.has(`lyr-${target}`) && /(Arm|Leg)$/.test(target)) return false
    // A character that opted out of a nod or a cheer cannot move that part well.
    if (target === 'head') return !spec.gestureFallback?.includes('nod')
    if (target === 'nearArm' || target === 'farArm') return !spec.gestureFallback?.includes('cheer')
    return true
  })
  return [...main, ...extras]
}
