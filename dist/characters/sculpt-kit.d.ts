/**
 * Short forms for sculpt data. Every character ships its shapes three times over
 * (source, compiled code and map), so limbs and toes are written as points.
 */
import type { SculptPaint, SculptShape } from '../body3d.js';
/** x, y in art units, z toward the viewer. */
export type V3 = [number, number, number];
/** A shape or marking mirrored across the middle of the art box, moved `dz` in depth. */
export declare function flip<T extends SculptShape | SculptPaint>(s: T, dz?: number): T;
/** A shape or marking and its mirror image. */
export declare const both: <T extends SculptShape | SculptPaint>(s: T) => [T, T];
/** A limb through `[x, y, z, radius]` points: one tapered piece between each pair. */
export declare function chain(points: Array<[number, number, number, number]>, k?: number, flat?: number): SculptShape[];
/** Toes, fingers or claws: a bump at each point. */
export declare const bumps: (at: V3[], r: number, k: number) => SculptShape[];
/** A round marking at each point. */
export declare const dots: (at: V3[], r: number, color: string, soft?: number) => SculptPaint[];
