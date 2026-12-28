/** Pashmak's sculpt: the drawing's round head, small body and curling plume. */

import type { SculptLayer, SculptMesh, SculptPaint, SculptShape, Tone3D } from '../body3d.js'
import { both, chain, type V3 } from './sculpt-kit.js'

const FUR = '#cbd6e5', DEEP = '#bac6d8', WHITE = '#f8fbff', STRIPE = '#93a6be', PINK = '#f06aae'
const EDGE = '#8294ad'

// A pale, nearly neutral shadow and a white glint, so the fur stays light silver
// as drawn: neither cream in the shade nor sky blue in the light.
export const PASHMAK_TONE: Tone3D = { line: EDGE, eyeLine: '#4d5d73', shade: [0.8, 0.83, 0.88], turn: [0.9, 0.91, 0.94], rim: [0.95, 0.95, 0.98], glint: [0.1, 0.1, 0.1] }

const head: SculptMesh = {
  name: 'head', color: FUR, cell: 1.75,
  shapes: [
    { at: [100, 79, 0], r: [42, 39.5, 37] },
    // full cheeks, wider than the skull
    { at: [100, 93, 5], r: [41, 23, 30], k: 12 },
    // two points of fluff a side, swept down and out
    ...both({ from: [70, 90, 3], to: [51, 96.5, 2], r: [11, 2.8], flat: 0.6, k: 8 }),
    ...both({ from: [72, 99, 3], to: [58.5, 107, 2], r: [10, 2.8], flat: 0.6, k: 6 }),
    // the whisker pads and a small chin
    ...both({ at: [93, 100, 29], r: [13, 10.5, 11], k: 6 }),
    { at: [100, 108, 24], r: [13, 8.5, 11], k: 6 },
  ],
  paint: [
    { at: [100, 102, 34], r: [25, 15.5, 26], color: WHITE, soft: 1 },
    ...both({ at: [72.5, 92, 28], r: [8, 5, 16], color: '#fb6f92', opacity: 0.45, soft: 2.2 }),
    // the tabby marks: three on the brow, three down the back of the head
    { at: [100, 45, 26], r: [3.2, 13, 16], color: STRIPE },
    ...both({ at: [89, 47, 26], r: [2.6, 9, 16], rot: -20, color: STRIPE }),
    { at: [100, 55, -32], r: [4, 17, 18], color: STRIPE, soft: 1.5 },
    ...both({ at: [83, 60, -31], r: [3.5, 14, 18], rot: -22, color: STRIPE, soft: 1.5 }),
  ],
}

const nose: SculptMesh = {
  name: 'nose', color: '#ff6f9d', line: '#c2416c', gloss: 0.4, outline: 0.5, cell: 0.8,
  shapes: [{ at: [100, 91.5, 39], r: [6, 3.2, 3.8] }, { at: [100, 94.5, 38.8], r: [3, 3, 3], k: 3 }],
}

const whiskers: V3[][] = [[[81, 98, 40], [69, 95, 37], [52, 93, 27]], [[82, 102.5, 39], [70, 104, 34], [56, 108, 24]]]

/** A leaf of an ear with a pink hollow; `side` 1 is the left one. */
function ear(side: 1 | -1): SculptMesh {
  const x = (v: number): number => 100 + (v - 100) * side
  const paint: SculptPaint[] = [{ at: [x(72), 41, 4], r: [8.5, 17, 9], rot: -28 * side, color: PINK }]
  return {
    name: side === 1 ? 'earL' : 'earR', color: FUR, cell: 1.35, join: { to: 'head', at: [x(79), 52, -3], r: 14 },
    shapes: [
      { from: [x(79), 54, -4], to: [x(71), 39, -4], r: [18, 12.5], flat: 0.56 },
      { from: [x(71), 39, -4], to: [x(63.5), 24, -5], r: [12.5, 2.6], flat: 0.56, k: 5 },
      // the cup, shallow, so the pink lies in it
      { from: [x(73.5), 46, 9], to: [x(68), 34, 5], r: [8.5, 4], flat: 0.7, cut: true, k: 2.5 },
    ],
    paint,
  }
}

/** A short foreleg coming forward from the shoulder to a round white paw. */
function arm(side: 1 | -1): SculptMesh {
  const x = (v: number): number => 100 + (v - 100) * side
  const far = side === -1
  return {
    name: far ? 'farArm' : 'nearArm', color: far ? DEEP : FUR, cell: 1.3,
    join: { to: 'torso', at: [x(122), 128, 13], r: 17 },
    shapes: [
      { from: [x(120), 129, 12], to: [x(132), 144, 24], r: [8.2, 8] },
      { from: [x(132), 144, 24], to: [x(135), 154, 28], r: [8, 9], k: 3 },
      { at: [x(135.5), 157, 29], r: [11, 9.2, 10], k: 3 },
      // toes
      ...[-6, 0, 6].map((d): SculptShape => ({ at: [x(135.5 + d), 162.5, 34.5 - Math.abs(d) * 0.25], r: [3.5, 3.6, 3.8], k: 1.2 })),
    ],
    paint: [{ at: [x(136), 162, 31], r: [17, 12.5, 17], color: far ? '#e6edf7' : WHITE }],
  }
}

/** A haunch round the hip and a white foot: the walk turns it about the hip. */
function leg(side: 1 | -1): SculptMesh {
  const x = (v: number): number => 100 + (v - 100) * side
  const far = side === -1
  return {
    name: far ? 'farLeg' : 'nearLeg', color: far ? DEEP : FUR, cell: 1.3,
    join: { to: 'torso', at: [x(115), 160, 3], r: 17 },
    shapes: [
      { from: [x(114), 162, 2], to: [x(118), 176, 8], r: [11.5, 9] },
      { at: [x(118.5), 179.5, 13], r: [13.5, 8, 15], k: 4 },
      ...[-7, 0, 7].map((d): SculptShape => ({ at: [x(118.5 + d), 182, 25.5 - Math.abs(d) * 0.35], r: [3.9, 3.8, 4], k: 1.2 })),
    ],
    paint: [{ at: [x(118.5), 184, 15], r: [19, 11, 24], color: far ? '#e6edf7' : WHITE }],
  }
}

const torso: SculptMesh = {
  name: 'torso', color: FUR, cell: 1.75,
  shapes: [
    { at: [100, 151, 0], r: [40.5, 28, 32] },
    { at: [100, 128, 0], r: [28, 24, 26], k: 16 },
  ],
  // the chest ruff ending in points of fur, and bars across the back
  paint: [
    { at: [100, 138, 33], r: [20, 34, 30], color: WHITE, zig: 0.22 },
    ...[128, 143, 158].map((y): SculptPaint => ({ at: [100, y, -32], r: [17, 3.2, 20], color: STRIPE, soft: 1.5 })),
  ],
}

// Up and out behind the body, coming forward as it rises so that it still shows
// at 45 degrees. The point is a second chain with a small blend: a wide one
// would melt it into a stub.
const plume: SculptShape[] = [
  ...chain([
    [124, 162, -20, 11], [146, 167, -29, 10.5], [163, 161, -29, 10.5], [175, 150, -24, 10.5], [181, 136, -16, 10.3], [180, 122, -8, 9.2],
    [175, 111, -3, 7.8], [173.5, 104, -1, 6.6],
  ], 14),
  ...chain([[173.5, 104, -1, 6.6], [175.5, 95, -1, 5], [182, 90, -1, 3.7], [190, 91.5, -1, 2.5], [194, 99, -1, 1.2]], 2),
]

export const PASHMAK_SCULPT: Partial<Record<'head' | 'torso' | 'tail' | 'earL' | 'earR' | 'nearArm' | 'farArm' | 'nearLeg' | 'farLeg', SculptLayer>> = {
  // the face comes first: eyes, brows and mouth are draped on it
  head: { meshes: [head, nose], lines: [{ name: 'whisker', color: '#7e93af', r: 0.55, points: [...whiskers, ...whiskers.map((w) => w.map((p): V3 => [200 - p[0], p[1], p[2]]))] }] },
  torso: { meshes: [torso] },
  earL: { meshes: [ear(1)] },
  earR: { meshes: [ear(-1)] },
  nearArm: { meshes: [arm(1)] },
  farArm: { meshes: [arm(-1)] },
  nearLeg: { meshes: [leg(1)] },
  farLeg: { meshes: [leg(-1)] },
  tail: {
    meshes: [{
      name: 'tail', color: FUR, cell: 1.55, shapes: plume, join: { to: 'torso', at: [128, 162, -22], r: 16 },
      paint: [{ at: [182, 96, -1], r: [20, 19, 22], color: WHITE, zig: 0.3 }],
    }],
  },
}
