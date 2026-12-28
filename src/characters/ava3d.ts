/*
 * Ava in the round: two braided pigtails, a flower clip, a white collar and a
 * dotted pink dress. Legs, arms and hands follow the drawing's places.
 */

import type { SculptLayer, SculptMesh, SculptPaint, SculptShape } from '../body3d.js'
import { childHead, mitten, shoe } from './people-kit.js'
import { both, chain, dots, flip, type V3 } from './sculpt-kit.js'

const SKIN = '#f9d0ac', FAR = '#eebd98', PINK = '#f866ac', DEEP = '#e0468f', HAIR = '#553220', LINE = '#2c170c', ROSE = '#9c2f66', WHITE = '#fffaf6'

/** A point on the hair cap, `t` degrees from the crown toward the back (negative: the front), `u` to the side. */
const cap = (t: number, u = 0): V3 => {
  const a = (t * Math.PI) / 180, b = (u * Math.PI) / 180
  return [100 + 42.1 * Math.sin(b), 63 - 41.3 * Math.cos(a) * Math.cos(b), -4 - 38.8 * Math.sin(a) * Math.cos(b)]
}

/** A broad groove combed into the cap, through \`[t, u]\` points; the far side mirrors it. */
const groove = (points: Array<[number, number]>): SculptShape[] =>
  [1, -1].flatMap((s) =>
    chain(points.map(([t, u]): [number, number, number, number] => {
      const [x, y, z] = cap(t, s * u)
      return [100 + (x - 100) * 1.04, 63 + (y - 63) * 1.04, -4 + (z + 4) * 1.04, 3]
    }), 1).map((q): SculptShape => ({ ...q, cut: true, k: 2.5 })))

const hair: SculptMesh = {
  name: 'hair', color: HAIR, cell: 1.5, line: LINE,
  shapes: [
    { at: [100, 63, -4], r: [41.8, 41, 38.5] },
    ...both<SculptShape>({ at: [65, 78, -6], r: [9, 15, 14], k: 5 }),
    // open the face
    { at: [100, 87, 31], r: [35.5, 39, 30], k: 2.6, cut: true },
    // a centre parting, and strands combed back to the braids
    ...chain([-22, 0, 25, 55, 85, 115, 140, 160].map((t): [number, number, number, number] => {
      const [x, y, z] = cap(t)
      return [x, 63 + (y - 63) * 1.035, -4 + (z + 4) * 1.035, 2.8]
    }), 1).map((q): SculptShape => ({ ...q, cut: true, k: 2 })),
    ...groove([[-12, 14], [8, 38], [45, 54], [90, 57], [130, 52]]),
    ...groove([[42, 8], [72, 24], [105, 37], [138, 44]]),
    ...groove([[88, 7], [118, 18], [145, 30], [165, 40]]),
    // the two points of her fringe
    ...both<SculptShape>({ from: [75, 50, 18], to: [68.5, 63, 17], r: [3.6, 1.4], k: 3 }),
  ],
}

/** The depth of the hair cap's front at (x, y): the clip lies on it. */
const onHair = (x: number, y: number): number => -4 + 38.5 * Math.sqrt(1 - ((x - 100) / 41.8) ** 2 - ((y - 63) / 41) ** 2)

/** A flower clip over her right eye. */
const clip: SculptMesh = {
  name: 'clip', color: '#ffcf4d', cell: 0.8, line: '#b8842a',
  shapes: [0, 72, 144, 216, 288].map((d): SculptShape => {
    const x = 73 + 4.8 * Math.sin((d * Math.PI) / 180), y = 44 - 4.8 * Math.cos((d * Math.PI) / 180)
    return { at: [x, y, onHair(x, y) + 0.8], r: [3.5, 3.5, 3], k: 0.5 }
  }),
  paint: [{ at: [73, 44, onHair(73, 44) + 2], r: [2.6, 2.6, 7], color: '#fff2c4' }],
}

/** One braid, on the drawing's left; the other is its mirror image. */
function braid(side: 1 | -1): SculptLayer {
  const turn = <T extends SculptShape | SculptPaint>(q: T): T => (side < 0 ? q : flip(q))
  const bobbles: Array<[number, number, number, number]> = [[68, 94, -11, 11.5], [63, 107, -12, 10.5], [66.5, 119, -12, 9], [68.5, 128, -11, 6]]
  return {
    meshes: [
      {
        name: side < 0 ? 'braidL' : 'braidR', color: HAIR, cell: 1.35, line: LINE,
        shapes: [
          ...bobbles.map(([x, y, z, r]) => turn<SculptShape>({ at: [x, y, z], r: [r, r * 0.9, r * 0.9], k: 1.2 })),
          turn<SculptShape>({ from: [68.5, 130, -11], to: [72.5, 136, -10], r: [4.6, 1.2], k: 1.5 }),
        ],
        paint: [turn<SculptPaint>({ at: [65, 101, -12], r: [16, 2.4, 16], rot: -20, color: '#ff5aa5' })],
      },
    ],
  }
}

const dot = (at: V3[]): SculptPaint[] => dots(at, 3, '#ffe3f0').map((p) => ({ ...p, r: [3, 3, 7] }))

const torso: SculptLayer = {
  meshes: [
    {
      name: 'bodice', color: PINK, cell: 1.4, line: ROSE,
      shapes: [
        { at: [100, 122, 0], r: [20, 14, 13] },
        { at: [100, 133, 0], r: [19, 10, 13], k: 6 },
      ],
      paint: [...dot([[90, 127, 12], [110, 130, 12], [91, 124, -12], [108, 131, -12.5]])],
    },
    {
      name: 'skirt', color: PINK, cell: 1.5, line: ROSE,
      shapes: [
        ...chain([[100, 138, 0, 17.5], [100, 143, 0, 22], [100, 149, 0, 27.5]], 5, 0.75),
        // the hem, cut level
        { at: [100, 185, 0], r: [110, 32, 110], k: 1.2, cut: true },
      ],
      paint: [
        { at: [100, 139, 0], r: [30, 2.2, 30], color: WHITE },
        { at: [100, 153, 0], r: [60, 2, 60], color: '#ffc6e0' },
        ...dot([[86, 147, 18], [100, 143, 18], [114, 147, 18], [92, 150, 19], [109, 150, 19]]),
        ...dot([[86, 147, -18], [100, 144, -18], [114, 147, -18]]),
      ],
    },
    {
      name: 'collar', color: WHITE, cell: 1.1, line: '#d79ab8',
      shapes: [
        ...both<SculptShape>({ from: [97, 111.5, 12], to: [90.5, 110, 10], r: [2.8, 3.4], k: 3 }),
        ...chain([[90.5, 110, 10, 2.9], [88.5, 110, 0, 2.7], [92, 110, -9, 2.7], [100, 111, -11, 2.7], [108, 110, -9, 2.7], [111.5, 110, 0, 2.7], [109.5, 110, 10, 2.9]], 1.6),
      ],
    },
    { name: 'neck', color: SKIN, cell: 1.4, outline: 0, shapes: [{ from: [100, 98, 0], to: [100, 117, 0], r: [8, 8] }] },
  ],
}

/** A puff sleeve, a bare arm and a hand; the far arm sits 16 further back. */
function arm3d(side: 1 | -1): SculptLayer {
  const far = side === -1
  const turn = <T extends SculptShape | SculptPaint>(q: T): T => (far ? flip(q, -16) : q)
  return {
    meshes: [
      {
        name: far ? 'farSleeve' : 'nearSleeve', color: far ? DEEP : PINK, cell: 1.35, line: ROSE,
        join: { to: 'torso', at: [100 + 18 * side, 119, far ? -8 : 5], r: 9 },
        // the root runs back into the chest, so a shoulder that slides forward stays joined
        shapes: [
          turn<SculptShape>({ from: [113, 121, far ? 3 : -7], to: [119, 119, 8], r: [5, 6.5] }),
          turn<SculptShape>({ at: [121, 120, 8], r: [9, 8.6, 8], k: 3 }),
        ],
        paint: [turn<SculptPaint>({ at: [125.5, 128, 8], r: [13, 3, 13], rot: -30, color: WHITE })],
      },
      {
        name: far ? 'farArm' : 'nearArm', color: far ? FAR : SKIN, cell: 1.25, line: '#a8654a',
        shapes: chain([[122, 122, 8, 5], [130, 135, 8, 4.8], [137.5, 148.5, 8, 4.4]], 3).map(turn),
      },
      mitten([138.5, 151, 8], far ? FAR : SKIN, side, -16),
    ],
  }
}

/** A bare leg, a white sock and a strap shoe. */
function leg3d(side: 1 | -1): SculptLayer {
  const far = side === -1
  const turn = <T extends SculptShape | SculptPaint>(q: T): T => (far ? flip(q, -12) : q)
  /** the strap over her instep */
  const strap: V3[] = [[107.5, 182, 14], [110, 179, 14], [114, 177.9, 14.5], [118, 179, 14.5], [120.5, 182, 14]]
  return {
    meshes: [
      {
        name: far ? 'farShin' : 'nearShin', color: far ? FAR : SKIN, cell: 1.35, line: '#a8654a',
        shapes: [turn<SculptShape>({ from: [111, 148, 6], to: [113, 181, 6], r: [5.6, 5] })],
        paint: [turn<SculptPaint>({ at: [113, 184, 6], r: [14, 10, 14], color: WHITE })],
      },
      shoe(113, 6, far ? '#c93a7e' : DEEP, ROSE, side, -12, false, 0.85),
    ],
    lines: [{ name: far ? 'farStrap' : 'nearStrap', color: ROSE, r: 0.9, points: [far ? strap.map(([x, y, z]): V3 => [200 - x, y, z - 12]) : strap] }],
  }
}

export const AVA_SCULPT: Partial<Record<'head' | 'earL' | 'earR' | 'torso' | 'torsoFront' | 'nearArm' | 'farArm' | 'nearLeg' | 'farLeg', SculptLayer>> = {
  head: {
    meshes: [childHead([100, 68, 0], SKIN, '#d9907a', '#fb6f9e', [], false), hair, clip],
  },
  earL: braid(-1),
  earR: braid(1),
  torso,
  torsoFront: { meshes: [] },
  nearLeg: leg3d(1),
  farLeg: leg3d(-1),
  nearArm: arm3d(1),
  farArm: arm3d(-1),
}
