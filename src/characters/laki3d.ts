/*
 * Laki in the round: a deep domed shell with its plates all the way round and
 * a thick rim, a neck coming out of a collar in the shell, a head with the eyes
 * set on low mounds, and four stout legs that hang clear below the shell.
 */

import type { SculptLayer, SculptMesh, SculptPaint, SculptShape, Tone3D } from '../body3d.js'
import { both, chain, type V3 } from './sculpt-kit.js'

const SKIN = '#84e6a0', SHELL = '#22a852', PLATE = '#48ca74', RIM = '#a9d65a', BELLY = '#cde888', CLAW = '#f4f7d8'
const DARK = '#0f6b30', EDGE = '#1c6e3c'

/** A green keeps a green shadow: the default warm one turns it olive. */
export const LAKI_TONE: Tone3D = { line: EDGE, eyeLine: '#1c6e3c', shade: [0.7, 0.83, 0.72], turn: [0.84, 0.92, 0.83] }

// the dome, its height at (x, z), and the point `deg` round from the front at height y
const AT: V3 = [100, 142, -4], R: V3 = [62, 66, 48]
const top = (x: number, z: number): number => AT[1] - R[1] * Math.sqrt(Math.max(0, 1 - ((x - AT[0]) / R[0]) ** 2 - ((z - AT[2]) / R[2]) ** 2))
const onDome = (deg: number, y: number): V3 => {
  const s = Math.sqrt(Math.max(0, 1 - ((y - AT[1]) / R[1]) ** 2)) * 1.012, a = (deg * Math.PI) / 180
  return [AT[0] + R[0] * s * Math.sin(a), y, AT[2] + R[2] * s * Math.cos(a)]
}

/** A seam between two points of the dome, each given as [degrees round, y]. */
const seam = (a: [number, number], b: [number, number]): V3[] =>
  Array.from({ length: 7 }, (_, i) => onDome(a[0] + ((b[0] - a[0]) * i) / 6, a[1] + ((b[1] - a[1]) * i) / 6))

/** Four side plates and the crown plate, joined the way the drawing joins them. */
const seams: V3[][] = [0, 90, 180, 270].flatMap((a) => {
  const plate: Array<[number, number]> = [[a - 21, 96], [a + 21, 96], [a + 29, 116], [a + 17, 136], [a - 17, 136], [a - 29, 116]]
  return [
    ...plate.map((p, i) => seam(p, plate[(i + 1) % 6]!)),
    seam([a + 29, 116], [a + 61, 116]),
    seam([a - 21, 96], [a - 17, 83]),
    seam([a + 21, 96], [a + 17, 83]),
    seam([a - 17, 83], [a + 17, 83]),
    seam([a + 17, 83], [a + 73, 83]),
    seam([a + 45, 116], [a + 45, 137]),
  ]
})

/** A closed tube round the dome's foot, or round the neck where it comes out. */
const loop = (n: number, r: number, at: (a: number) => V3): SculptShape[] =>
  chain(Array.from({ length: n + 1 }, (_, i): [number, number, number, number] => [...at((i * 2 * Math.PI) / n), r]), 0.8)

const dome: SculptMesh = {
  name: 'dome', color: SHELL, cell: 2.5, line: DARK, gloss: 0.3,
  shapes: [
    { at: AT, r: R },
    // flat underneath
    { at: [100, 205, -4], r: [150, 59, 150], k: 2, cut: true },
  ],
  paint: [0, 90, 180, 270].map((a): SculptPaint => ({ at: onDome(a, 115), r: [20, 23, 20], color: PLATE, soft: 7 }))
    .concat({ at: [100, 76, -4], r: [24, 10, 19], color: PLATE, soft: 4 }),
}

const rim: SculptMesh = {
  name: 'rim', color: RIM, cell: 1.8, line: DARK,
  shapes: loop(64, 8, (a) => [100 + 60.5 * Math.sin(a), 143.5, -4 + 46.5 * Math.cos(a)]),
}

/** The joins between the rim's plates, each a short line over the tube. */
const joins: V3[][] = Array.from({ length: 12 }, (_, i) => {
  const a = ((i + 0.5) * Math.PI) / 6
  const x = 100 + 60.5 * Math.sin(a), z = -4 + 46.5 * Math.cos(a)
  const out = Math.hypot(Math.sin(a) / 60.5, Math.cos(a) / 46.5)
  const nx = Math.sin(a) / 60.5 / out, nz = Math.cos(a) / 46.5 / out
  return Array.from({ length: 7 }, (_, j): V3 => {
    const t = ((j - 3) * 27 * Math.PI) / 180
    return [x + nx * 8.3 * Math.cos(t), 143.5 + 8.3 * Math.sin(t), z + nz * 8.3 * Math.cos(t)]
  })
})

const belly: SculptMesh = {
  name: 'belly', color: BELLY, cell: 2.3, line: DARK,
  shapes: [{ at: [100, 147, -4], r: [53, 9, 41] }],
}

/** Where the neck leaves the shell. */
const collar: SculptMesh = {
  name: 'collar', color: '#1b9347', cell: 1.5, line: DARK,
  shapes: loop(28, 2.9, (a) => {
    const x = 100 + 16.5 * Math.sin(a), z = 5.5 + 16 * Math.cos(a)
    return [x, top(x, z) - 0.5, z]
  }),
}

const head: SculptMesh = {
  name: 'head', color: SKIN, cell: 1.8, line: EDGE,
  shapes: [
    { at: [100, 34, 14], r: [29, 27, 27] },
    { at: [100, 49, 15], r: [31, 16.5, 26], k: 7 },
    // the mounds the eyes sit on
    ...both<SculptShape>({ at: [87, 32, 31], r: [11.5, 12.5, 9], k: 5 }),
    // a short snout, so the face has a profile
    { at: [100, 46.5, 36.5], r: [16, 10.5, 11], k: 7 },
    { from: [100, 58, 10], to: [100, 106, 2], r: [13.5, 15], k: 6 },
  ],
  paint: [
    ...both<SculptPaint>({ at: [78, 46.5, 37], r: [6.5, 4.2, 10], color: '#c6a795', soft: 0.9 }),
    ...both<SculptPaint>({ at: [96.5, 43, 46], r: [1.5, 1.5, 7], color: '#2f9c56' }),
  ],
}

/** The two creases across the front of the neck. */
const creases: V3[][] = [70, 75.5].map((y) => Array.from({ length: 11 }, (_, i): V3 => {
  const a = ((i - 5) * 14 * Math.PI) / 180, t = (y - 58) / 48, r = 13.5 + 1.5 * t + 0.3
  return [100 + r * Math.sin(a), y + 2.2 * Math.cos(a), 10 - 8 * t + r * Math.cos(a)]
}))

interface Leg {
  name: string
  color: string
  /** hip and ankle, on the drawing's left */
  hip: V3
  ankle: V3
  r: number
  foot: V3
  size: V3
}

/** A stout leg, a broad foot and three claws; `side` -1 mirrors it. */
function leg(l: Leg, side: 1 | -1): SculptLayer {
  const m = (p: V3): V3 => (side > 0 ? p : [200 - p[0], p[1], p[2]])
  return {
    meshes: [
      {
        name: l.name, color: l.color, cell: 1.6, line: EDGE,
        shapes: [
          { from: m(l.hip), to: m(l.ankle), r: [l.r, l.r - 0.5] },
          { at: m(l.foot), r: l.size, k: 5 },
        ],
      },
      {
        name: `${l.name}Claws`, color: CLAW, cell: 0.9, line: EDGE, outline: 0.5,
        shapes: [-1, 0, 1].map((k): SculptShape => ({
          at: m([l.foot[0] + k * l.size[0] * 0.48, l.foot[1] + 3 - Math.abs(k) * 0.6, l.foot[2] + l.size[2] * Math.sqrt(1 - (k * 0.48) ** 2) - 1.4]),
          r: [2.7, 2.4, 2.4], k: 0.3,
        })),
      },
    ],
  }
}

const front = { hip: [80, 148, 20] as V3, ankle: [77, 170, 22] as V3, r: 11.5, foot: [76, 174, 24] as V3, size: [14.5, 8, 16] as V3 }
const back = { hip: [60, 153, -24] as V3, ankle: [53.5, 170, -24] as V3, r: 10, foot: [52, 174, -23] as V3, size: [12.5, 8, 13.5] as V3 }

export const LAKI_SCULPT: Partial<Record<'head' | 'torso' | 'torsoFront' | 'nearArm' | 'farArm' | 'nearLeg' | 'farLeg', SculptLayer>> = {
  // the face comes first: eyes, brows and mouth are draped on it
  head: { meshes: [head], lines: [{ name: 'crease', color: '#2f9c56', r: 0.9, points: creases }] },
  torso: { meshes: [] },
  torsoFront: { meshes: [dome, belly, rim, collar], lines: [{ name: 'seam', color: DARK, r: 1.5, points: seams }, { name: 'join', color: DARK, r: 1.1, points: joins }] },
  // the back legs are the arm slots, the front ones the leg slots
  farArm: leg({ name: 'farHind', color: '#46bd70', ...back }, 1),
  nearArm: leg({ name: 'nearHind', color: '#55cb7f', ...back }, -1),
  farLeg: leg({ name: 'farFore', color: '#66d68c', ...front }, 1),
  nearLeg: leg({ name: 'nearFore', color: '#76df9a', ...front }, -1),
}
