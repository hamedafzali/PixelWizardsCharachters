/*
 * Nova in the round: a round white helmet with the gold visor pushed up, two
 * curly puffs tied with coral inside it, a chunky white suit with violet gloves
 * and boots, and a backpack with two tanks. Nothing crosses her face.
 */

import type { SculptLayer, SculptMesh, SculptPaint, SculptShape, Tone3D } from '../body3d.js'
import { childHead, shoe } from './people-kit.js'
import { both, chain, flip, type V3 } from './sculpt-kit.js'

const SKIN = '#c2855a', HAIR = '#553120', SHELL = '#f1f3fd', SHADE = '#d6daf0', GREY = '#8b93b8', VIOLET = '#6c52c4', DEEP = '#54409c', CORAL = '#ff7a66', GOLD = '#ffcb3d'
const EDGE = '#6b729c', PURPLE = '#3a2b72'

/** White cloth and plastic keep a cool shadow; skin's warm one would turn it pink. */
const WHITE_TONE: Tone3D = { line: EDGE, shade: [0.82, 0.84, 0.93], turn: [0.91, 0.92, 0.97], rim: [1, 0.93, 0.86] }

// the helmet ball, and the depth of its front at (x, y)
const AT: V3 = [100, 67, -5], R: V3 = [49, 47, 43]
const onShell = (x: number, y: number): number => AT[2] + R[2] * Math.sqrt(Math.max(0, 1 - ((x - AT[0]) / R[0]) ** 2 - ((y - AT[1]) / R[1]) ** 2))

const helmet: SculptMesh = {
  name: 'helmet', color: SHELL, cell: 2.4, tone: WHITE_TONE, line: EDGE, gloss: 0.35,
  shapes: [
    { at: AT, r: R },
    // the opening her face looks out of
    { at: [100, 72, 30], r: [36.5, 35, 31], k: 2, cut: true },
  ],
  paint: [
    { at: [100, 72, 30], r: [40.5, 39, 35], color: GREY },
    { at: [100, 72, 30], r: [37.8, 36.3, 32.3], color: '#4a4670' },
  ],
}

const pods: SculptMesh = {
  name: 'pods', color: CORAL, cell: 1.8, line: '#b8463a',
  shapes: both<SculptShape>({ at: [51.5, 72, -5], r: [8, 14, 13], k: 1 }),
  paint: both<SculptPaint>({ at: [44.5, 72, -5], r: [5, 7, 7], color: '#ffb3a6' }),
}

const stalk: SculptMesh = {
  name: 'stalk', color: GREY, cell: 1, line: '#565d82',
  shapes: [{ from: [100, 22, -5], to: [100, 14, -5], r: [2.6, 2] }],
}

const lamp: SculptMesh = {
  name: 'lamp', color: CORAL, cell: 1.1, line: '#b8463a', gloss: 0.6,
  shapes: [{ at: [100, 11, -5], r: [6.4, 6.4, 6.4] }],
  paint: [{ at: [97.5, 8.5, 1], r: [2.2, 2.2, 3], color: '#ffffff', soft: 0.8 }],
}

/** The sun visor, pushed up over the opening. */
const visor: SculptMesh = {
  name: 'visor', color: GOLD, cell: 1.55, line: '#a56f0c', gloss: 0.8,
  shapes: chain(
    ([[65, 42, 3], [69, 37, 3.8], [74, 33, 4.5], [80, 30, 5], [87, 27.8, 5.3], [93.5, 26.8, 5.4], [100, 26.5, 5.4], [106.5, 26.8, 5.4], [113, 27.8, 5.3], [120, 30, 5], [126, 33, 4.5], [131, 37, 3.8], [135, 42, 3]] as V3[])
      .map(([x, y, r]): [number, number, number, number] => [x, y, onShell(x, y) + 0.3, r]), 4),
  paint: [{ at: [85, 25, onShell(85, 27) + 4], r: [9, 2, 9], rot: -16, color: '#fff3b8' }],
}

const cap: SculptMesh = {
  name: 'hair', color: HAIR, cell: 2.2, line: '#2a160c',
  shapes: [
    { at: [100, 66, -3], r: [40, 37, 38] },
    // her hair dips to a point under the parting and sweeps up to the puffs
    ...both<SculptShape>({ at: [88, 82, 31], r: [23, 34, 30], k: 2.5, cut: true }),
    { at: [100, 88, 31], r: [28, 34, 30], k: 2.5, cut: true },
    // the back is inside the helmet and never seen
    { at: [100, 70, -42], r: [60, 60, 36], cut: true },
  ],
}

/** A puff's curls, on the drawing's left: [x, y, z, radius]. */
const CURLS: Array<[number, number, number, number]> = [
  [74, 49, 18, 11], [65, 44, 17, 6.3], [74, 38, 18, 6.3], [83, 41, 21, 5.8], [63, 54, 18, 5.8], [70, 61, 21, 5.4], [80, 52, 26, 5.4], [74, 47, 28, 5.8],
]

/** One curly puff and the small curl by her ear, on the drawing's left or its mirror. */
function puff(side: 1 | -1): SculptMesh {
  const turn = <T extends SculptShape | SculptPaint>(q: T): T => (side < 0 ? q : flip(q))
  return {
    name: side < 0 ? 'puffL' : 'puffR', color: HAIR, cell: 1.4, line: '#2a160c',
    shapes: [...CURLS.map(([x, y, z, r]) => turn<SculptShape>({ at: [x, y, z], r: [r, r, r], k: 2 })), turn<SculptShape>({ at: [67, 69, 16], r: [4.4, 5, 4.4], k: 1 })],
  }
}

/** A lighter curl drawn on the front of each of the curls that face out, as on the flat drawing. */
const swirls: V3[][] = ([-1, 1] as const).flatMap((side) => [7, 1, 2, 4, 5].map((i) => {
  const [x, y, z, r] = CURLS[i]!
  return [[-0.45, 0.25], [-0.3, -0.3], [0.2, -0.45], [0.5, -0.1], [0.3, 0.2], [0.05, 0.05]].map(([u, v]): V3 =>
    [100 + side * (100 - x - u! * r), y + v! * r, z + r * Math.sqrt(1 - u! * u! - v! * v!) + 0.3])
}))

const ties: SculptMesh = {
  name: 'ties', color: CORAL, cell: 1, line: '#b8463a', gloss: 0.5,
  shapes: both<SculptShape>({ at: [78.5, 56.5, 30], r: [5, 5, 4.4], k: 0.5 }),
}

const suit: SculptLayer = {
  meshes: [
    {
      name: 'suit', color: SHELL, cell: 2.1, tone: WHITE_TONE, line: EDGE,
      shapes: [
        { at: [100, 133, 0], r: [23, 20, 16.5] },
        { at: [100, 119, -1], r: [21, 13, 14], k: 9 },
        { at: [100, 148, 0], r: [23, 9, 15], k: 6 },
      ],
      paint: [
        // the belt and its buckle
        { at: [100, 149, 0], r: [34, 4.2, 30], color: GREY },
        { at: [100, 149, 15], r: [6, 4.2, 8], color: GOLD },
      ],
    },
    {
      // the ring the helmet seats into
      name: 'neckRing', color: GREY, cell: 1.9, line: '#565d82',
      shapes: chain(Array.from({ length: 21 }, (_, i): [number, number, number, number] => {
        const a = (i * Math.PI) / 10
        return [100 + 25 * Math.sin(a), 109.5 + 1.5 * Math.cos(a), -1.5 + 19.5 * Math.cos(a), 4.4]
      }), 0.6),
    },
    {
      // a chest panel: one button on the left, a star on the right
      name: 'panel', color: VIOLET, cell: 1.1, line: PURPLE,
      shapes: [{ from: [93, 130, 15], to: [107, 130, 15], r: [8.6, 8.6], flat: 0.5 }],
      paint: [{ at: [93, 130, 19], r: [3, 3, 6], color: CORAL }],
    },
    {
      name: 'star', color: GOLD, cell: 0.7, outline: 0,
      shapes: [0, 72, 144, 216, 288].map((d): SculptShape => {
        const a = (d * Math.PI) / 180
        return { from: [106, 130, 19.6], to: [106 + 6 * Math.sin(a), 130 - 6 * Math.cos(a), 19.4], r: [2.4, 0.5], k: 0.8 }
      }),
    },
  ],
}

const pack: SculptLayer = {
  meshes: [
    {
      name: 'pack', color: '#aab2d6', cell: 2.3, line: '#565d82',
      shapes: [{ at: [100, 130, -22], r: [27, 23, 13] }, ...both<SculptShape>({ from: [83, 119, -31], to: [83, 142, -31], r: [9, 9], k: 2 })],
      paint: [
        ...both<SculptPaint>({ at: [83, 110, -31], r: [11, 5, 11], color: CORAL }),
        { at: [100, 124, -35], r: [6, 6, 6], color: GOLD },
      ],
    },
  ],
}

/** A padded sleeve and a big glove; the far arm sits 16 further back. */
function arm3d(side: 1 | -1): SculptLayer {
  const far = side === -1
  const turn = <T extends SculptShape | SculptPaint>(q: T): T => (far ? flip(q, -16) : q)
  return {
    meshes: [
      {
        name: far ? 'farArm' : 'nearArm', color: far ? SHADE : SHELL, cell: 1.65, tone: WHITE_TONE, line: EDGE,
        join: { to: 'torso', at: [100 + 19 * side, 120, far ? -8 : 7], r: 12 },
        // the root runs back into the chest, so a shoulder that slides forward stays joined
        shapes: chain([[113, 122, -8, 5.6], [118, 119, 7, 8.6], [130, 128, 8, 8.4], [139, 142, 8, 8.2]], 4).map(turn),
        paint: [
          turn<SculptPaint>({ at: [132, 132, 8], r: [13, 2.2, 13], rot: 34, color: CORAL }),
          turn<SculptPaint>({ at: [139.5, 143.5, 8], r: [12, 3.6, 12], rot: -30, color: GREY }),
        ],
      },
      {
        name: far ? 'farHand' : 'nearHand', color: far ? DEEP : VIOLET, cell: 1.2, line: PURPLE,
        shapes: [turn<SculptShape>({ at: [142, 150, 8], r: [9, 9.6, 7.6] }), turn<SculptShape>({ from: [139, 146, 9], to: [133.5, 150, 11], r: [4, 3.4], k: 2 })],
      },
    ],
  }
}

/** A padded leg with a coral band, and a moon boot. */
function leg3d(side: 1 | -1): SculptLayer {
  const far = side === -1
  const turn = <T extends SculptShape | SculptPaint>(q: T): T => (far ? flip(q, -16) : q)
  return {
    meshes: [
      {
        name: far ? 'farThigh' : 'nearThigh', color: far ? SHADE : SHELL, cell: 1.45, tone: WHITE_TONE, line: EDGE,
        shapes: [turn<SculptShape>({ from: [111, 152, 8], to: [112, 174, 8], r: [9.6, 9.8] })],
        paint: [turn<SculptPaint>({ at: [112, 164, 8], r: [16, 2.3, 16], color: CORAL })],
      },
      shoe(112, 8, far ? DEEP : VIOLET, PURPLE, side, -16, false, 1.2),
    ],
  }
}

export const NOVA_SCULPT: Partial<Record<'accBack' | 'head' | 'torso' | 'torsoFront' | 'nearArm' | 'farArm' | 'nearLeg' | 'farLeg', SculptLayer>> = {
  accBack: pack,
  head: {
    // the face comes first: eyes, brows and mouth are draped on it
    meshes: [{ ...childHead([100, 69, 0], SKIN, '#8f5434', '#d9483f', [], false), cell: 1.9 }, cap, puff(-1), puff(1), ties, helmet, pods, visor, stalk, lamp],
    lines: [
      { name: 'part', color: '#8a5a40', r: 0.8, points: [[[100, 50, 30.4], [100, 44, 28.4], [100, 38, 23]]] },
      { name: 'curl', color: '#96664a', r: 0.9, points: swirls },
    ],
  },
  torso: suit,
  torsoFront: { meshes: [] },
  nearLeg: leg3d(1),
  farLeg: leg3d(-1),
  nearArm: arm3d(1),
  farArm: arm3d(-1),
}
