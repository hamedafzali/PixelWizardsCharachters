/**
 * The sculpted parts every child in the cast shares: the light on skin, a head
 * with ears and a nose, a mitten hand and a shoe.
 */
import type { SculptMesh, SculptPaint, Tone3D } from '../body3d.js';
import { type V3 } from './sculpt-kit.js';
/**
 * The shared shadow is the fox's deep orange, which reads as dirt on skin. This
 * one keeps more of each colour and leans rose, so every skin tone stays warm.
 */
export declare const skinTone: (line: string, eyeLine: string) => Tone3D;
/**
 * A round child's head with the whole face in one surface, so eyes, brows and
 * mouth can be draped on it. `at` is the middle of the skull.
 */
export declare function childHead(at: V3, skin: string, inner: string, blush: string, extra?: SculptPaint[], ears?: boolean): SculptMesh;
/** A mitten with a thumb on its inner side; `at` is the middle of the near hand. */
export declare function mitten(at: V3, skin: string, side: 1 | -1, dz?: number): SculptMesh;
/**
 * A sneaker or slipper for the near foot, mirrored for the far one. `x`, `z` are
 * the ankle; the sole rests on y 189.
 */
export declare function shoe(x: number, z: number, color: string, sole: string, side: 1 | -1, dz?: number, laces?: boolean, size?: number): SculptMesh;
