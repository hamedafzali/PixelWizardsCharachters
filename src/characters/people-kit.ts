/**
 * The sculpted parts every child in the cast shares: the light on skin, a head
 * with ears and a nose, a mitten hand and a shoe.
 */

import type { SculptMesh, SculptPaint, SculptShape, Tone3D } from '../body3d.js'
import { both, chain, flip, type V3 } from './sculpt-kit.js'

/**
 * The shared shadow is the fox's deep orange, which reads as dirt on skin. This
 * one keeps more of each colour and leans rose, so every skin tone stays warm.
 */
export const skinTone = (line: string, eyeLine: string): Tone3D => ({
  line, eyeLine, shade: [0.89, 0.81, 0.79], turn: [0.94, 0.9, 0.89], rim: [1, 0.87, 0.76],
})

/**
 * A round child's head with the whole face in one surface, so eyes, brows and
 * mouth can be draped on it. `at` is the middle of the skull.
 */
export function childHead(at: V3, skin: string, inner: string, blush: string, extra: SculptPaint[] = [], ears = true): SculptMesh {
  const [x, y, z] = at
  const ear: SculptShape = { at: [x - 38, y + 8, z - 4], r: [8, 9.5, 5], k: 2 }
  const cup: SculptShape = { at: [x - 40.5, y + 8, z + 1], r: [3.6, 5, 2.6], k: 1, cut: true }
  return {
    name: 'head', color: skin, cell: 1.5,
    shapes: [
      { at, r: [38.5, 36, 34] },
      { at: [x, y + 15, z + 6], r: [33, 23, 28], k: 10 },
      { at: [x, y + 14.5, z + 35], r: [4, 3.2, 3.8], k: 3 },
      ...(ears ? [...both(ear), ...both(cup)] : []),
    ],
    paint: [
      ...both<SculptPaint>({ at: [x - 26, y + 18, z + 26], r: [7.5, 5, 14], color: blush, opacity: 0.45, soft: 2.5 }),
      ...(ears ? both<SculptPaint>({ at: [x - 40, y + 8, z + 1], r: [4.4, 6, 6], color: inner, soft: 1 }) : []),
      // a soft shadow under the tip of the nose
      { at: [x, y + 17.2, z + 37], r: [3, 1.2, 5], color: inner, opacity: 0.75, soft: 0.8 },
      ...extra,
    ],
  }
}

/** A mitten with a thumb on its inner side; `at` is the middle of the near hand. */
export function mitten(at: V3, skin: string, side: 1 | -1, dz = 0): SculptMesh {
  const [x, y, z] = at
  const shapes: SculptShape[] = [
    { at, r: [6.8, 7.6, 5.6] },
    { from: [x - 3, y - 4, z + 1], to: [x - 7, y, z + 3], r: [3.2, 2.6], k: 2 },
  ]
  return { name: side > 0 ? 'nearHand' : 'farHand', color: skin, cell: 1.1, shapes: side > 0 ? shapes : shapes.map((s) => flip(s, dz)) }
}

/**
 * A sneaker or slipper for the near foot, mirrored for the far one. `x`, `z` are
 * the ankle; the sole rests on y 189.
 */
export function shoe(x: number, z: number, color: string, sole: string, side: 1 | -1, dz = 0, laces = true, size = 1): SculptMesh {
  const paint: SculptPaint[] = [{ at: [x + 2, 192.5, z + 4], r: [20, 6, 30], color: sole }]
  if (laces)
    paint.push(
      { at: [x + 1, 177.5, z + 7], r: [4.4, 6, 1.1], rot: 14, color: sole },
      { at: [x + 2, 177.5, z + 10.5], r: [4.4, 6, 1.1], rot: 14, color: sole },
    )
  const shapes: SculptShape[] = [
    ...chain([[x, 189 - 7.5 * size, z - 1, 7 * size], [x + 2.5, 189 - 6 * size, z + 8 * size, 6.4 * size], [x + 3.5, 189 - 5.4 * size, z + 12 * size, 5.8 * size]], 4),
  ]
  return {
    name: side > 0 ? 'nearShoe' : 'farShoe', color, cell: 1.2,
    shapes: [...(side > 0 ? shapes : shapes.map((s) => flip(s, dz))), { at: [side > 0 ? x : 200 - x, 196, z + dz], r: [30, 7, 40], k: 1.5, cut: true }],
    paint: side > 0 ? paint : paint.map((p) => flip(p, dz)),
  }
}
