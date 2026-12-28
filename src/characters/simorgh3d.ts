/** Simorgh's sculpt: a round head with a three-plume crest, layered wings and a fanned tail. */

import type { SculptLayer, SculptMesh, SculptPaint, Tone3D } from '../body3d.js'
import { both, chain, type V3 } from './sculpt-kit.js'

const HEAD = '#f9862e', BODY = '#f57d20', CREAM = '#fee3a8', GOLD = '#f7bd1d', RED = '#ea4232', TEAL = '#22aa92', BLUE = '#3f82e2'
const EDGE = '#8a3a06'
type P4 = [number, number, number, number]

// A warm shadow and glint: the shared cool one turns the orange pink.
export const SIMORGH_TONE: Tone3D = { line: EDGE, eyeLine: '#8a5a34', shade: [0.89, 0.69, 0.5], turn: [0.92, 0.82, 0.74], glint: [0.08, 0.075, 0.03] }

const head: SculptMesh = {
  name: 'head', color: HEAD, cell: 1.95,
  shapes: [
    { at: [100, 80, 0], r: [42, 42, 38] },
    { at: [100, 99, 3], r: [37, 23, 31], k: 10 },
    // two points of feathers a cheek
    ...both({ from: [67, 96, 7], to: [51, 102.5, 5], r: [9.5, 1.8], flat: 0.65, k: 4 }),
    ...both({ from: [72, 104, 7], to: [61, 112, 5], r: [8, 1.8], flat: 0.65, k: 3 }),
  ],
  paint: [
    { at: [100, 99.5, 34], r: [25.5, 17.5, 28], color: CREAM, soft: 0.8 },
    ...both({ at: [70, 94, 28], r: [8, 5, 16], color: '#ff6b6b', opacity: 0.45, soft: 2 }),
    { at: [80, 53, 26], r: [15, 8, 20], rot: 36, color: '#ffc27c', opacity: 0.6, soft: 2.5 },
  ],
}

/** A crest plume: round enough to read from the side, and each at its own depth. */
function plume(name: string, color: string, points: P4[], streak: SculptPaint): SculptMesh {
  return {
    name, color, cell: 1.3, shapes: chain(points, 3, 0.72), paint: [streak],
    join: { to: 'head', at: [points[0]![0], points[0]![1], points[0]![2]], r: 9 },
  }
}

const crest: SculptMesh[] = [
  plume('plumeRed', RED, [[97, 43, -5, 5], [89, 33, -10, 8], [81, 22, -16, 6.8], [77, 12, -23, 2]],
    { at: [86, 28, -12], r: [1.3, 11, 24], rot: -36, color: '#ffd5cb', opacity: 0.8 }),
  plume('plumeBlue', BLUE, [[103, 43, -3, 5], [111, 33, -5, 8], [119, 22, -8, 6.8], [123, 12, -11, 2]],
    { at: [114, 28, -6], r: [1.3, 11, 24], rot: 36, color: '#cfe0ff', opacity: 0.8 }),
  plume('plumeGold', GOLD, [[99, 44, 5, 5], [100, 31, 9, 8.6], [102, 18, 8, 7.2], [105, 6, 1, 2]],
    { at: [100.5, 25, 10], r: [1.3, 12, 24], rot: 8, color: '#fff1bd', opacity: 0.85 }),
]

/** One flight feather through `points`, with a pale quill on both faces. */
function feather(name: string, color: string, points: P4[]): { mesh: SculptMesh; quills: V3[][] } {
  const face = (s: 1 | -1): V3[] => points.slice(1).map(([x, y, z, r], i): V3 => [x, y, z + s * (r * 0.62 + (i === 2 ? 0.2 : 0.35))])
  return { mesh: { name, color, cell: 1.32, shapes: chain(points, 4, 0.62) }, quills: [face(1), face(-1)] }
}

/** A wing: red, gold and teal flight feathers under an orange covert, coloured all round. */
function wing(side: 1 | -1): SculptLayer {
  const x = (v: number): number => 100 + (v - 100) * side
  const far = side === -1
  const at = (p: P4[]): P4[] => p.map(([a, b, c, r]): P4 => [x(a), b, c, r])
  const feathers = [
    feather('red', RED, at([[133, 127, 11, 6], [152, 125, 11, 8.8], [169, 131.5, 10, 7.6], [181.5, 145, 9, 2.2]])),
    feather('gold', GOLD, at([[131, 130, 9.5, 6], [147, 135, 9.5, 8.6], [161, 143.5, 9, 7.2], [171, 156, 8, 2.2]])),
    feather('teal', TEAL, at([[128, 132, 8, 6], [138, 141, 8, 8], [148, 150, 7, 6.6], [157.5, 160, 6, 2.2]])),
  ]
  const covert: SculptMesh = {
    name: far ? 'farArm' : 'nearArm', color: far ? '#ee7a1c' : '#fb8c2a', cell: 1.5,
    join: { to: 'torso', at: [x(129), 128, 10], r: 14 },
    shapes: [
      ...chain(at([[129, 128, 11.5, 9.5], [148, 127, 13, 13.5], [163.5, 135.5, 13, 5]]), 6, 0.68),
      // the scalloped lower edge
      { at: [x(154), 137.5, 13], r: [6, 5.5, 5], k: 2 },
      { at: [x(143), 139.5, 13], r: [6.5, 6, 5.5], k: 2 },
    ],
    paint: [
      { at: [x(141), 120.5, 12], r: [10, 1.7, 24], rot: 0, color: '#ffd9a0' },
      { at: [x(147), 129, 12], r: [10.5, 1.6, 24], rot: -12 * side, color: '#ffd9a0' },
    ],
  }
  return {
    meshes: [covert, ...feathers.map((f) => f.mesh)],
    lines: [{ name: 'quill', color: '#fff0d0', r: 0.6, points: feathers.flatMap((f) => f.quills) }],
  }
}

/** The z of the belly's surface at (x, y). */
const belly = (x: number, y: number): number => 33 * Math.sqrt(Math.max(0, 1 - ((x - 100) / 41) ** 2 - ((y - 142) / 40) ** 2)) + 0.5

/** A row of little curves across the breast, `n` scallops of width `w` from x. */
const scallops = (from: number, y: number, n: number, w: number): V3[] =>
  Array.from({ length: n * 6 + 1 }, (_, i): V3 => {
    const px = from + (i * w) / 6
    const py = y + 4.2 * Math.sin((Math.PI * (i % 6)) / 6)
    return [px, py, belly(px, py)]
  })

/** A leg with three toes forward and one behind. */
function talons(cx: number): SculptMesh {
  return {
    name: cx < 100 ? 'talonL' : 'talonR', color: '#f8ae12', line: '#8a4a00', cell: 1.1, outline: 0.7,
    shapes: [
      { from: [cx, 172, 6], to: [cx, 185, 9], r: [3.8, 3.4] },
      ...[-9.5, 0, 9.5].flatMap((d) => chain([[cx, 184.5, 9, 3.4], [cx + d * 0.65, 186.5, 17, 3.1], [cx + d, 190, d ? 20 : 24, 2.4]], 1.5)),
      { from: [cx, 185, 8], to: [cx, 189.5, -3], r: [3, 2.2], k: 2 },
    ],
  }
}

const torso: SculptMesh = {
  name: 'torso', color: BODY, cell: 2.15,
  shapes: [{ at: [100, 142, 0], r: [41, 40, 33] }],
  paint: [{ at: [100, 149, 33], r: [24.5, 30, 27], color: CREAM, soft: 0.7 }],
}

/** A tail feather from behind the body out to (x, y), `back` deep, with a pale eye. */
function tail(name: string, color: string, x: number, y: number, back: number): SculptMesh {
  const at = (f: number, r: number): P4 => [100 + (x - 100) * f, 138 + (y - 138) * f, -24 - back * Math.sin((f * Math.PI) / 2), r]
  const eye = at(0.78, 0)
  return {
    name, color, cell: 1.7, shapes: chain([at(0, 5), at(0.34, 9), at(0.68, 11.5), at(0.87, 8), at(1, 2.2)], 6, 0.6),
    paint: [{ at: [eye[0], eye[1], eye[2]], r: [4.2, 6.5, 14], rot: ((Math.atan2(x - 100, y - 138) * 180) / Math.PI), color: '#fff3d6' }],
    join: { to: 'torso', at: [100, 140, -30], r: 14 },
  }
}

export const SIMORGH_SCULPT: Partial<Record<'head' | 'torso' | 'tail' | 'nearArm' | 'farArm', SculptLayer>> = {
  // the face comes first: eyes and beak are laid on it
  head: { meshes: [head, ...crest] },
  torso: {
    meshes: [torso, talons(85), talons(115)],
    lines: [{ name: 'breast', color: '#eda34a', r: 0.9, points: [scallops(87, 141, 2, 13), scallops(84, 153, 2, 16), scallops(90, 166, 2, 10)] }],
  },
  nearArm: wing(1),
  farArm: wing(-1),
  tail: {
    meshes: [
      tail('tailRed', RED, 38, 181, 24), tail('tailBlue', BLUE, 162, 181, 24),
      tail('tailGold', GOLD, 68, 196, 34), tail('tailTeal', TEAL, 132, 196, 34),
    ],
  },
}
