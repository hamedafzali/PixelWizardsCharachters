/*
 * Tondpa in the round: one silver white fur all over, as drawn, a lighter belly, long ears that are hollow
 * and pink in front and round behind, the near one folded at the tip, a lumpy
 * cotton tail on one side, two short front paws and two long hind feet.
 */

import type { SculptLayer, SculptMesh, SculptPaint, SculptShape, Tone3D } from '../body3d.js'
import { both, chain, flip, type V3 } from './sculpt-kit.js'

const FUR = '#edf0f6', BELLY = '#ffffff', PINK = '#f78cbf', NOSE = '#ff6f9d', EDGE = '#8c9bb6'

/** The drawing's silver shadow, held pale so the back does not go grey; the glint has no tint. */
export const TONDPA_TONE: Tone3D = { line: EDGE, eyeLine: '#5a6480', shade: [0.86, 0.885, 0.92], turn: [0.91, 0.925, 0.95], rim: [0.55, 0.55, 0.56], glint: [0.07, 0.07, 0.07] }

const fur = (name: string, shapes: SculptShape[], over: Partial<SculptMesh> = {}): SculptMesh => ({ name, color: FUR, cell: 2.1, line: EDGE, shapes, ...over })

const head = fur('head', [
  { at: [100, 86, 0], r: [41, 41, 37] },
  ...both<SculptShape>({ at: [78, 99, 10], r: [20, 17, 22], k: 8 }),
  // two soft tufts down each cheek
  ...[[54, 100, 6], [62, 112, 7]].flatMap(([x, y, z]) =>
    both<SculptShape>({ from: [76, y! - 7, 7], to: [x!, y!, z!], r: [10, 2], k: 10, flat: 0.45 })),
  // a muzzle of two soft pads, so the face has a profile
  ...both<SculptShape>({ at: [94.5, 101, 31], r: [9, 7.5, 8], k: 5 }),
  // the forelock
  ...chain([[97, 50, 16, 5], [94, 41, 20, 1.3]], 3),
  ...chain([[103, 50, 16, 5], [106, 40, 19, 1.3]], 3),
], {
  paint: both<SculptPaint>({ at: [73, 99.5, 31], r: [7, 4.4, 14], color: '#fb6f92', opacity: 0.5, soft: 1.2 }),
})

const nose: SculptMesh = {
  name: 'nose', color: NOSE, cell: 1.1, line: '#c2416c', outline: 0.5,
  shapes: [{ at: [100, 97.5, 40], r: [5.6, 3.4, 3.4] }, { at: [100, 99.5, 39.5], r: [2.6, 2.6, 2.6], k: 2 }],
}

/** Three whiskers to a side, from the pad out past the cheek: [start y, end x, end y]. */
const whiskers: V3[][] = ([[99, 52, 97], [103, 53, 106], [107, 59, 113]] as const).flatMap(([y0, x1, y1]) => {
  const left: V3[] = [[88, y0, 38], [72, (y0 + y1) / 2 - 1, 37], [x1, y1, 25]]
  return [left, left.map(([x, y, z]): V3 => [200 - x, y, z])]
})

// the straight ear: hollowed in front, pink in the hollow, round behind
const earL = fur('earL', [
  ...chain([[85, 62, -4, 7.5], [80.5, 42, -4, 11.5], [78.5, 19, -3, 7.5]], 3, 0.6),
  { at: [80.5, 37, 5], r: [5.6, 24, 4.6], rot: -10, cut: true, k: 2.5 },
], { cell: 1.65, paint: [{ at: [80.5, 37, 2], r: [6, 24, 6], rot: -10, color: PINK, soft: 0.8 }] })

// the near ear stands, then folds forward and out at the tip
const earR = fur('earR', [
  ...chain([[115, 62, -4, 7.5], [117, 44, -4, 10.5], [119, 25, -3, 9]], 3, 0.6),
  ...chain([[119, 25, -3, 8], [131, 18, 2, 8], [146, 29, 6, 4.5]], 3, 0.65),
  { at: [117, 44, 5], r: [5.2, 18, 4.4], rot: 7, cut: true, k: 2.5 },
], { cell: 1.65, paint: [{ at: [117, 44, 2], r: [5.6, 18, 6], rot: 7, color: PINK, soft: 0.8 }] })

const fold: V3[] = [[113, 27, 4], [120, 26, 5.5], [128, 28, 6], [136, 32, 7]]

const torso = fur('torso', [
  { at: [100, 150, 0], r: [38, 34, 31] },
  // the haunches, which the long feet come out from under
  ...both<SculptShape>({ at: [78, 162, -3], r: [19, 19, 23], k: 9 }),
  { from: [100, 140, 0], to: [100, 115, 0], r: [27, 22], k: 9 },
], {
  paint: [{ at: [100, 154, 28], r: [21, 22, 20], color: BELLY, soft: 0.6 }],
})

const tail = fur('tail', [
  { at: [142, 157, -23], r: [12, 12, 12] },
  ...[[149, 148, -23], [153, 160, -24], [146, 168, -23], [135, 166, -26], [136, 148, -27], [145, 157, -33], [146, 157, -14]]
    .map(([x, y, z]): SculptShape => ({ at: [x!, y!, z!], r: [6.5, 6.5, 6.5], k: 2.5 })),
  // the stalk that keeps it on the body from every side
  { from: [141, 157, -23], to: [122, 157, -16], r: [9, 9], k: 4 },
], { cell: 1.8 })

/** A short front paw on its arm, the far (left) one; `side` -1 mirrors it. */
function arm(name: string, side: 1 | -1): SculptLayer {
  const m = <T extends SculptShape>(s: T): T => (side > 0 ? s : flip(s))
  const x = (v: number): number => (side > 0 ? v : 200 - v)
  return {
    meshes: [fur(name, [
      ...chain([[79, 131, 10, 8], [71, 147, 15, 6.6], [66, 157, 19, 6.8]], 3).map(m),
      m<SculptShape>({ at: [65, 160, 21], r: [8.4, 7.6, 7.6], k: 3 }),
    ], { cell: 1.65 })],
    lines: [{ name: 'toe', color: EDGE, r: 0.6, points: [62.5, 67.5].map((v): V3[] => [[x(v), 162, 28.6], [x(v), 164.5, 27.6], [x(v), 166.5, 25.4]]) }],
  }
}

/** One long hind foot, turned outward. */
function foot(name: string, side: 1 | -1): SculptLayer {
  const m = <T extends SculptShape>(s: T): T => (side > 0 ? s : flip(s))
  const x = (v: number): number => (side > 0 ? v : 200 - v)
  return {
    meshes: [fur(name, [
      m<SculptShape>({ at: [76, 179, 14], r: [19, 7.4, 13] }),
      m<SculptShape>({ at: [63, 178.5, 19], r: [11, 8, 12], k: 5 }),
      m<SculptShape>({ at: [86, 174, 8], r: [11, 10, 11], k: 6 }),
    ], { cell: 1.9 })],
    lines: [{ name: 'toe', color: EDGE, r: 0.6, points: [58, 65].map((v): V3[] => [[x(v), 176, 30], [x(v), 179.5, 30.6], [x(v), 183, 28.6]]) }],
  }
}

export const TONDPA_SCULPT: Partial<Record<'head' | 'torso' | 'tail' | 'earL' | 'earR' | 'nearArm' | 'farArm' | 'nearLeg' | 'farLeg', SculptLayer>> = {
  // the face comes first: eyes, brows and mouth are draped on it
  head: { meshes: [head, nose], lines: [{ name: 'whisker', color: '#a9b6cc', r: 0.55, points: whiskers }] },
  torso: { meshes: [torso] },
  tail: { meshes: [tail] },
  earL: { meshes: [earL] },
  earR: { meshes: [earR], lines: [{ name: 'fold', color: EDGE, r: 0.7, points: [fold] }] },
  farArm: arm('farArm', 1),
  nearArm: arm('nearArm', -1),
  farLeg: foot('farLeg', 1),
  nearLeg: foot('nearLeg', -1),
}
