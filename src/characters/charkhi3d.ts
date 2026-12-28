/**
 * Charkhi sculpted: a painted toy car with the face on its windscreen. Hard
 * surfaces throughout — a domed body, rounded tyres that read as wheels from
 * the front and from the side, chrome, lenses, and a designed back.
 */

import type { SculptMesh, SculptPaint, SculptShape, Tone3D } from '../body3d.js'
import type { CharacterSpec } from '../types.js'
import { chain, flip, type V3 } from './sculpt-kit.js'

const PAINT = '#e9511f'
const TRIM = '#8a2a0c'
const DARK = '#6e1f06'
const CHROME = '#c3cad3'
const TYRE = '#2e3038'
const GLASS = '#b6e0f6'

/** Polished metal: a cool, bright light side and a dark turning edge. */
const METAL: Tone3D = { shade: [0.6, 0.64, 0.72], turn: [0.7, 0.74, 0.82], rim: [0.8, 0.9, 1], glint: [0.18, 0.2, 0.22] }
/** A lamp or lens: little shade, so it reads as lit. */
const LENS: Tone3D = { shade: [0.93, 0.78, 0.6], turn: [0.93, 0.84, 0.7], glint: [0.12, 0.12, 0.1] }

export const CHARKHI_TONE: Tone3D = {
  line: DARK, eyeLine: '#5d4238', shade: [0.84, 0.62, 0.52], turn: [0.9, 0.76, 0.7], rim: [1, 0.8, 0.62], glint: [0.1, 0.07, 0.04],
}

/** The three ellipsoids the body is made of: centre, then radii. */
const HULL: Array<[V3, V3]> = [
  [[100, 122, 0], [66, 51, 44]],
  [[100, 108, 8], [58, 44, 30]],
  [[100, 146, 0], [70, 27, 42]],
]

/** The body's surface at (x, y), seen from the front (`side` 1) or the back (-1). */
function skin(x: number, y: number, side: 1 | -1, lift = 0): V3 {
  let z = 0
  for (const [c, r] of HULL) {
    const q = 1 - ((x - c[0]) / r[0]) ** 2 - ((y - c[1]) / r[1]) ** 2
    if (q > 0) z = Math.max(z, side * c[2] + r[2] * Math.sqrt(q))
  }
  return [x, y, side * (z + lift)]
}

/** An ellipse lying on the body, in four runs so each tube stays smooth. */
const ring = (cy: number, rx: number, ry: number, side: 1 | -1, lift: number): V3[][] =>
  [0, 1, 2, 3].map((q) =>
    Array.from({ length: 11 }, (_, i) => {
      const a = ((q + i / 10) * Math.PI) / 2
      return skin(100 + rx * Math.cos(a), cy + ry * Math.sin(a), side, lift)
    }))

const body: SculptMesh = {
  name: 'body',
  color: PAINT,
  cell: 2.35,
  gloss: 0.26,
  shapes: [
    ...HULL.map(([at, r]): SculptShape => ({ at, r, k: 5 })),
    // flat underneath, where it rides on its axles
    { at: [100, 194, 0], r: [130, 26, 100], cut: true, k: 3 },
  ],
  paint: [
    // windscreen, lighter toward the top, with the drawing's two reflections
    { at: [100, 108, 30], r: [57, 43, 48], color: GLASS },
    { at: [100, 86, 34], r: [44, 20, 44], color: '#eef9ff', soft: 9, opacity: 0.7 },
    { at: [63, 83, 30], r: [15, 3, 40], rot: -40, color: '#ffffff' },
    { at: [50, 107, 22], r: [3, 3.6, 30], color: '#ffffff' },
    // the roof's shine, outside the screen
    { at: [56, 84, 4], r: [13, 3.4, 26], rot: -38, color: '#ffb49a', soft: 1 },
    // rear window and its reflection, then the blank number plate
    { at: [100, 105, -38], r: [38, 24, 30], color: GLASS },
    { at: [119, 96, -38], r: [12, 2.8, 22], rot: 34, color: '#ffffff' },
    { at: [100, 147, -41], r: [13, 6.5, 14], color: '#f4f1e6' },
  ],
}

/** A chunky tyre: round face on, and still round from the side. */
function tyre(name: string, cx: number, z: number): SculptMesh {
  const face = z > 0 ? 1 : -1
  const out = cx < 100 ? -1 : 1
  const on = (r: number, color: string): SculptPaint => ({ at: [cx, 172, z + face * 12], r: [r, r, 14], color, soft: 0.25 })
  return {
    name,
    color: TYRE,
    cell: 2,
    line: '#111216',
    tone: { shade: [0.66, 0.68, 0.74], turn: [0.8, 0.82, 0.88], rim: [0.6, 0.7, 0.9], glint: [0.07, 0.08, 0.1] },
    shapes: [{ from: [cx, 172, z - 3], to: [cx, 172, z + 3], r: [19, 19], flat: 0.62 }],
    // the moulded ring on the wall, face and flank
    paint: [on(14.6, '#565b66'), on(12.8, TYRE), { at: [cx + out * 18, 173, z], r: [8, 14, 14], color: '#565b66' }],
  }
}

/** A five-bolt hub, facing along z or out along x. */
function hub(name: string, cx: number, z: number, side: boolean): SculptMesh {
  const out = cx < 100 ? -1 : 1
  const face = z > 0 ? 1 : -1
  const at: V3 = side ? [cx + out * 20, 173, z] : [cx, 172, z + face * 14.2]
  const bolt = (deg: number, d: number): V3 => {
    const a = (deg * Math.PI) / 180
    const u = d * Math.sin(a), v = -d * Math.cos(a)
    return side ? [at[0] + out * 2.6, at[1] + v, at[2] + u] : [cx + u, 172 + v, at[2] + face * 2.6]
  }
  return {
    name,
    color: CHROME,
    cell: 1.2,
    gloss: 0.6,
    tone: METAL,
    axle: { at, along: side ? 'x' : 'z' },
    line: '#4a515b',
    outline: 0.6,
    shapes: [{ at, r: side ? [3.2, 8.6, 8.6] : [10, 10, 3.2] }],
    paint: [
      ...[0, 72, 144, 216, 288].map((a): SculptPaint => ({ at: bolt(a, side ? 4.8 : 5.6), r: [1.5, 1.5, 1.5], color: '#4a515b' })),
      { at: bolt(0, 0), r: [3, 3, 3], color: '#4a515b' },
    ],
  }
}

/** The mudguard: a thick shell over the top of a tyre, open where the wheel turns in it. */
const guard = (name: string, cx: number, z: number): SculptMesh => ({
  name,
  color: '#c8400f',
  cell: 1.5,
  gloss: 0.55,
  line: '#4a1302',
  shapes: [
    { at: [cx, 172, z], r: [24.5, 24.5, 18] },
    { at: [cx, 172, z], r: [19.6, 19.6, 60], cut: true, k: 1.5 },
    { at: [cx, 194, z], r: [60, 25, 60], cut: true, k: 1.5 },
  ],
})

/** The dark lip along the guard's open face, as the drawing edges its arch. */
const lip = (cx: number, z: number): V3[] =>
  Array.from({ length: 11 }, (_, i): V3 => {
    const a = (0.06 + (i / 10) * 0.88) * Math.PI
    return [cx - 21.8 * Math.cos(a), 172 - 21.8 * Math.sin(a), z + Math.sign(z) * 8.6]
  })

const lamp = (name: string, x: number): SculptMesh[] => [
  {
    name: `${name}-rim`, color: TRIM, cell: 1.5, gloss: 0.4, line: DARK,
    shapes: [{ at: [x, 140, 21], r: [8.8, 9.8, 6] }],
  },
  {
    name: `${name}-lens`, color: '#ffe27a', cell: 1.2, gloss: 0.7, tone: LENS, line: '#8a5a06', outline: 0.5,
    shapes: [{ at: [x, 140, 26], r: [6.8, 7.8, 5.6] }],
    paint: [{ at: [x - 2, 137, 31], r: [2.5, 2.5, 4], color: '#ffffff' }],
  },
]

const tail = (name: string, x: number): SculptMesh => ({
  name,
  color: '#d61f36',
  cell: 1.1,
  gloss: 0.7,
  tone: LENS,
  line: DARK,
  shapes: [{ at: skin(x, 138, -1, 0.5), r: [7.5, 6, 4.5] }],
  paint: [
    { at: skin(x - 2, 136, -1, 5), r: [2.2, 2, 4], color: '#ffd0d0' },
    { at: skin(x, 142.5, -1, 3), r: [6, 2, 6], color: '#ffa42b' },
  ],
})

const chrome = (name: string, points: Array<[number, number, number, number]>): SculptMesh => ({
  name, color: CHROME, cell: 1.5, gloss: 0.7, tone: METAL, line: '#4a515b', shapes: chain(points, 2),
})

const grille: SculptMesh = {
  name: 'grille', color: DARK, cell: 1.2, gloss: 0.3, line: '#3d1003', outline: 0.5,
  shapes: chain([[89.5, 156.5, 37, 3.8], [110.5, 156.5, 37, 3.8]]),
}

/** A wire aerial with a lamp on the end, rooted just inside the roof. */
function antenna(side: -1 | 1): SculptMesh[] {
  const m = <T extends SculptShape | SculptPaint>(s: T): T => (side < 0 ? s : flip(s))
  // the drawing's curve from the roof to the lamp
  const points = [0, 0.25, 0.5, 0.75, 1].map((t): [number, number, number, number] => {
    const s = 1 - t
    return [s * s * 58 + 2 * s * t * 50 + t * t * 44, s * s * 80 + 2 * s * t * 55 + t * t * 40, -6, 1.8]
  })
  points.unshift([61, 86, -5, 2.6])
  const name = side < 0 ? 'aerialL' : 'aerialR'
  return [
    { name: `${name}-wire`, color: '#4a515b', cell: 1.1, gloss: 0.5, tone: METAL, line: '#23272e', outline: 0.4, shapes: chain(points, 2.2).map(m) },
    {
      name: `${name}-lamp`, color: PAINT, cell: 1.2, gloss: 0.7, line: DARK,
      shapes: [m({ at: [44, 40, -6], r: [5.6, 5.6, 5.6] })],
      paint: [{ at: [side < 0 ? 42.3 : 154.3, 38, -1.5], r: [2, 2, 3], color: '#ffffff' }],
    },
  ]
}


const WHEELS: Array<[string, number, number]> = [['FL', 62, 23], ['FR', 138, 23], ['BL', 62, -25], ['BR', 138, -25]]

export const CHARKHI_SCULPT: NonNullable<NonNullable<CharacterSpec['body3d']>['sculpt']> = {
  torso: {
    meshes: [
      body,
      ...WHEELS.flatMap(([n, x, z]) => [
        tyre(`tyre${n}`, x, z), hub(`hub${n}`, x, z, false), hub(`cap${n}`, x, z, true), guard(`guard${n}`, x, z + Math.sign(z) * 8),
      ]),
      ...lamp('lampL', 45), ...lamp('lampR', 155),
      tail('tailL', 54), tail('tailR', 146),
      grille,
      chrome('bumper', [[76, 168, 28, 4.6], [89, 168, 35, 5.2], [111, 168, 35, 5.2], [124, 168, 28, 4.6]]),
      chrome('rearBumper', [[80, 164, -32, 4.4], [91, 165, -36, 4.8], [109, 165, -36, 4.8], [120, 164, -32, 4.4]]),
    ],
    lines: [
      { name: 'screen', color: TRIM, r: 2.1, points: [...ring(108, 57, 43, 1, 0.5), ...ring(105, 38.5, 24.5, -1, 0.3)] },
      { name: 'lips', color: '#6e1f06', r: 1.3, points: WHEELS.map(([, x, z]) => lip(x, z + Math.sign(z) * 8)) },
      { name: 'screenShine', color: '#ffffff', r: 0.6, points: ring(108, 53.5, 39.8, 1, 0.3) },
      { name: 'bars', color: '#c9ced6', r: 0.85, points: [93, 100, 107].map((x): V3[] => [[x, 154.5, 40.6], [x, 156.5, 41.1], [x, 158.5, 40.6]]) },
      {
        name: 'seams', color: TRIM, r: 0.8,
        points: [false, true].map((mirror) =>
          [[40, 122], [37.5, 132], [36.5, 141], [38.5, 150]].map(([x, y]) => skin(mirror ? 200 - x! : x!, y!, 1, 0.3))),
      },
    ],
  },
  earL: { meshes: antenna(-1) },
  earR: { meshes: antenna(1) },
}
