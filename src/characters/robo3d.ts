/*
 * Robo in the round: a rounded head box with a glass screen, a neck, a body with
 * a chest panel, two jointed arms with light claws, a tread base on wheels and
 * two antennas. Hard parts throughout: flat faces with rounded rims.
 */

import type { SculptLayer, SculptMesh, SculptShape, Tone3D } from '../body3d.js'
import { chain, type V3 } from './sculpt-kit.js'

const BODY = '#8089f5', DEEP = '#4f46e5', PANEL = '#2f2b78', BEZEL = '#3730a3'
const METAL = '#d3dbff', METAL_FAR = '#bcc5f6', GLASS = '#dcf8fc', CYAN = '#22d3ee', EDGE = '#2a2478'

export const ROBO_TONE: Tone3D = { line: EDGE, eyeLine: '#8aa9c4', shade: [0.68, 0.69, 0.85], turn: [0.82, 0.83, 0.94], rim: [0.72, 0.9, 1], glint: [0.2, 0.22, 0.24] }
/** Glass stays pale in its shadow, so the face on it is never muddy. */
const GLASS_TONE: Tone3D = { shade: [0.86, 0.92, 0.96], turn: [0.9, 0.95, 0.98], glint: [0.1, 0.06, 0.04] }

/** A flat part with a rounded rim: centre, half sizes and corner radius. */
const slab = (at: V3, r: V3, corner: number, edge?: number, yaw?: number): SculptShape => ({ at, r, corner, edge, yaw })

/** A round flat part facing forward, or `yaw` degrees round. */
const disc = (at: V3, radius: number, depth: number, edge = 1, yaw?: number): SculptShape => slab(at, [radius, radius, depth], radius, edge, yaw)

const part = (name: string, color: string, shapes: SculptShape[], more: Partial<SculptMesh> = {}): SculptMesh =>
  ({ name, color, shapes, cell: 1.2, outline: 0.6, ...more })

/**
 * Three bolts round a wheel's hub, so that its turning shows: the tyre and hub
 * are plain discs. `side` is −1 or 1 for a flank wheel, 0 for a front one.
 */
function wheelBolts(name: string, x: number, side: -1 | 0 | 1): SculptMesh {
  const at: V3 = side ? [x, 171.5, 0] : [x, 171.5, 23]
  const shapes = [0, 120, 240].map((deg) => {
    const a = (deg * Math.PI) / 180
    const u = 5.3 * Math.sin(a), v = -5.3 * Math.cos(a)
    return side ? disc([x + side * 2.2, 171.5 + v, u], 1.3, 0.7, 0.5, 90) : disc([x + u, 171.5 + v, 23.2], 1.3, 0.7, 0.5)
  })
  return part(name, BEZEL, shapes, { cell: 0.7, outline: 0, axle: { at, along: side ? 'x' : 'z' } })
}

const screen: SculptMesh[] = [
  // first, so the face sits on it
  part('glass', GLASS, [slab([100, 70.75, 27], [39.5, 26.5, 2.6], 14, 1.6)], {
    cell: 1.6, tone: GLASS_TONE, gloss: 0.25, outline: 0,
    paint: [
      { at: [100, 100, 30], r: [52, 22, 12], color: '#b9ecf5', soft: 9 },
      { at: [70, 83, 30], r: [5.5, 3.5, 6], color: '#f472b6', opacity: 0.55 },
      { at: [130, 83, 30], r: [5.5, 3.5, 6], color: '#f472b6', opacity: 0.55 },
    ],
  }),
  part('bezel', BEZEL, [slab([100, 70.5, 27], [43, 29.8, 3.4], 17, 2), { ...slab([100, 70.5, 30], [39, 26.2, 9], 14), cut: true, k: 0.8 }], { cell: 1.4, gloss: 0.3 }),
]

const head: SculptMesh = part('head', BODY, [slab([100, 69, 0], [50, 33, 26], 21, 13)], { cell: 2.1, outline: 0.8, gloss: 0.18 })

/** The round housing on each side of the head, with two vents. */
const sides: SculptMesh = part('side', DEEP, [-1, 1].map((s) => slab([100 + 51 * s, 70, 0], [6, 12, 12], 6, 4)), { cell: 1.6, gloss: 0.25 })

const vents = [-1, 1].flatMap((s) => [66, 73].map((y): V3[] => [[100 + 49 * s, y, 12.3], [100 + 55 * s, y, 11.6]]))

const torso: SculptMesh[] = [
  part('torso', BODY, [slab([100, 136, 0], [40, 28, 24], 16, 9)], { cell: 2.1, outline: 0.8, gloss: 0.18 }),
  part('neck', DEEP, [slab([100, 104, -2], [10, 10, 10], 6, 4)], { cell: 1.7 }),
  part('rim', METAL, [slab([100, 134, 23], [24.5, 18.5, 2.4], 9, 1.4)], { cell: 1.5, gloss: 0.3 }),
  part('panel', PANEL, [slab([100, 134, 24.4], [22.5, 16.5, 2.4], 7.5, 1.4)], { cell: 1.7, outline: 0, gloss: 0.2 }),
  part('core', CYAN, [disc([100, 131, 27], 8.5, 2.6, 2.2)], { gloss: 0.6, tone: GLASS_TONE, paint: [{ at: [97.4, 128.4, 30], r: [2.4, 2.4, 4], color: '#ffffff' }] }),
  part('led-amber', '#fbbf24', [disc([89, 145, 27], 2.5, 1.6)], { cell: 0.8, outline: 0.3, gloss: 0.5 }),
  part('led-green', '#34d399', [disc([100, 145, 27], 2.5, 1.6)], { cell: 0.8, outline: 0.3, gloss: 0.5 }),
  part('led-pink', '#f472b6', [disc([111, 145, 27], 2.5, 1.6)], { cell: 0.8, outline: 0.3, gloss: 0.5 }),
  part('bolts', METAL, [68, 132].map((x) => disc([x, 156, 23], 2.4, 1.6)), { cell: 0.8, outline: 0.4 }),
  // shoulder sockets, and the tread housing with its wheels
  part('sockets', BEZEL, [60, 140].map((x) => disc([x, 122, 0], 6, 8, 3, 90)), { cell: 1.6 }),
  part('base', PANEL, [slab([100, 171.5, 0], [34, 12.5, 21], 12.5, 6)], { cell: 1.9, outline: 0.8, gloss: 0.15 }),
  part('wheels', METAL, [
    ...[81, 100, 119].flatMap((x) => [disc([x, 171.5, 21], 8, 2), disc([x, 171.5, -21], 8, 2)]),
    disc([66, 171.5, 0], 8, 2, 1, 90), disc([134, 171.5, 0], 8, 2, 1, 90),
  ], { cell: 1.2, gloss: 0.35 }),
  part('hubs', BEZEL, [
    ...[81, 100, 119].flatMap((x) => [disc([x, 171.5, 23], 2.8, 1.2), disc([x, 171.5, -23], 2.8, 1.2)]),
    disc([64, 171.5, 0], 2.8, 1.2, 1, 90), disc([136, 171.5, 0], 2.8, 1.2, 1, 90),
  ], { cell: 0.9, outline: 0 }),
  ...[81, 100, 119].map((x, i) => wheelBolts(`wheel-bolts${i}`, x, 0)),
  wheelBolts('wheel-bolts-left', 66, -1), wheelBolts('wheel-bolts-right', 134, 1),
  // the back: a hatch with vents
  part('hatch', DEEP, [slab([100, 134, -23.5], [21, 16, 2], 7, 1.2)], { cell: 1.8, gloss: 0.2 }),
]

const lines = [
  { name: 'slot', color: BEZEL, r: 1.2, points: [[[84, 157, 23.6], [116, 157, 23.6]] as V3[]] },
  { name: 'vent', color: METAL, r: 1, points: [127, 134, 141].map((y): V3[] => [[88, y, -25.8], [112, y, -25.8]]) },
]

/**
 * A jointed arm on the drawing's `side`: shoulder, two tubes with a lit elbow
 * between them, a wrist collar and a two-finger claw. The joints and claw are
 * pale, to read where the arm crosses the dark chest panel.
 */
function arm(side: 1 | -1, z: number): SculptLayer {
  const x = (v: number): number => 100 + (v - 100) * side
  const who = side > 0 ? 'nearArm' : 'farArm'
  const pale = side > 0 ? METAL : METAL_FAR
  const finger = (pts: Array<[number, number, number]>): SculptShape[] => chain(pts.map(([px, y, r]) => [x(px), y, z, r]), 2, 0.8)
  return {
    meshes: [
      part(who, BODY, [
        ...chain([[x(140), 122, z, 5.2], [x(151), 138, z, 4.8]]),
        ...chain([[x(151), 138, z, 4.8], [x(154), 151, z, 4.6]]),
      ], { gloss: 0.3, outline: 0.8 }),
      part(`${who}-joints`, pale, [
        disc([x(140), 122, z + 3], 7.5, 5, 3), disc([x(151), 138, z + 2], 6.4, 4.6, 2.6),
        slab([x(154), 150.5, z], [6.4, 3, 6.4], 3, 2),
      ], { cell: 1.1, gloss: 0.45 }),
      part(`${who}-lamps`, CYAN, [disc([x(140), 122, z + 8], 3, 1.4), disc([x(151), 138, z + 6.6], 2.6, 1.3)], { cell: 0.6, outline: 0.4, gloss: 0.7, tone: GLASS_TONE }),
      part(`${who}-claw`, pale, [
        { at: [x(154), 155, z], r: [7, 5.5, 6] },
        ...finger([[150, 155, 4.6], [145.5, 161, 4], [147, 167, 3.2], [151, 168.5, 2.4]]),
        ...finger([[158, 155, 4.8], [163, 161, 4.4], [163.5, 166, 3.4], [160.5, 169, 2.4]]),
      ], { cell: 1.05, gloss: 0.5, outline: 0.9 }),
    ],
  }
}

function antenna(side: 1 | -1): SculptLayer {
  const x = 100 + 18 * side, tx = 100 + 24 * side
  const who = side < 0 ? 'earL' : 'earR'
  return {
    meshes: [
      part(who, DEEP, chain([[x, 37, -2, 2.6], [tx, 18, -2, 2.2]]), { cell: 0.8 }),
      part(`${who}-lamp`, CYAN, [{ at: [tx, 16, -2], r: [6.2, 6.2, 6.2] }], { cell: 0.9, gloss: 0.7, tone: GLASS_TONE, paint: [{ at: [tx - 2, 14, 4], r: [2, 2, 3], color: '#ffffff' }] }),
    ],
  }
}

export const ROBO_SCULPT: Partial<Record<'head' | 'torso' | 'earL' | 'earR' | 'nearArm' | 'farArm', SculptLayer>> = {
  head: {
    meshes: [...screen, head, sides],
    lines: [
      { name: 'vents', color: '#a5b4fc', r: 0.9, points: vents },
      { name: 'shine', color: '#ffffff', r: 1.2, points: [[[66, 61, 29.9], [67.5, 55, 29.9], [72, 51, 29.9], [80, 50, 29.9]]] },
    ],
  },
  torso: { meshes: torso, lines },
  earL: antenna(-1),
  earR: antenna(1),
  farArm: arm(-1, 0),
  nearArm: arm(1, 0),
}
