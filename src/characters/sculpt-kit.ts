/**
 * Short forms for sculpt data. Every character ships its shapes three times over
 * (source, compiled code and map), so limbs and toes are written as points.
 */

import type { SculptPaint, SculptShape } from '../body3d.js'

/** x, y in art units, z toward the viewer. */
export type V3 = [number, number, number]

/** A shape or marking mirrored across the middle of the art box, moved `dz` in depth. */
export function flip<T extends SculptShape | SculptPaint>(s: T, dz = 0): T {
  const m = (p: V3): V3 => [200 - p[0], p[1], p[2] + dz]
  if ('from' in s) return { ...s, from: m(s.from), to: m(s.to) }
  const turned = { ...s, at: m(s.at), rot: -(s.rot ?? 0) }
  return 'yaw' in turned && turned.yaw ? { ...turned, yaw: -turned.yaw } : turned
}

/** A shape or marking and its mirror image. */
export const both = <T extends SculptShape | SculptPaint>(s: T): [T, T] => [s, flip(s)]

/** A limb through `[x, y, z, radius]` points: one tapered piece between each pair. */
export function chain(points: Array<[number, number, number, number]>, k?: number, flat?: number): SculptShape[] {
  return points.slice(1).map(([x, y, z, r], i) => {
    const [a, b, c, q] = points[i]!
    return { from: [a, b, c], to: [x, y, z], r: [q, r], k, flat }
  })
}

/** Toes, fingers or claws: a bump at each point. */
export const bumps = (at: V3[], r: number, k: number): SculptShape[] => at.map((p) => ({ at: p, r: [r, r, r], k }))

/** A round marking at each point. */
export const dots = (at: V3[], r: number, color: string, soft?: number): SculptPaint[] =>
  at.map((p) => ({ at: p, r: [r, r, r], color, soft }))
