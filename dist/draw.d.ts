import type { CharacterSpec } from './types.js';
import type { BrowKey, EyeStyle, FaceMark } from './types.js';
/**
 * Sculpted eye pair — the single biggest appeal lever. A white sclera + a
 * gradient iris/pupil that the rig can translate (gaze) + fixed corneal
 * catchlights + an upper-lid shadow + a lower lid that rises for a squint.
 *
 * Rig hooks: each eye is a `<g class="eyeG">` the rig scales for widen; inside
 * it each iris is a `<g class="iris" data-r="R">` the rig translates, and the
 * lower lid carries `.lidLo`. `squint`/`wide` are 0..1 (already scaled by
 * emotion intensity by the caller).
 *
 * **All geometry is drawn at the unscaled radius `r`.** Widen is a transform on
 * the wrapper, never baked into the drawn shapes — that is what lets the rig
 * retarget it live from interpolated intensity without a re-render, and keeps
 * the lid and the sclera locked to each other by construction rather than by
 * two formulas that have to be kept in agreement.
 */
export declare function eyes(x1: number, x2: number, y: number, r: number, irisId: string, squint?: number, wide?: number, style?: EyeStyle, soft?: CharacterSpec['lid']): string;
/**
 * The three bits of eye geometry that depend on intensity, shared by the static
 * renderer and the live rig hook so the two can never disagree.
 */
export declare const eyeWidenScale: (wide: number) => number;
/** Scale-about-centre transform string for widening the eye by `s` (from `eyeWidenScale`) around `(cx, cy)`. */
export declare const eyeWidenTransform: (cx: number, cy: number, s: number) => string;
/** The lower lid's ry: shrinks with squint, grows with wide, never below 0. */
export declare const eyeLidRy: (r: number, squint: number, wide: number) => number;
/**
 * Brow poses as `[inner, outer, arch]`, art units, positive = up. `[left, right]`
 * eye. Inner lower than outer reads as anger, so no preset does that.
 */
export declare const BROW_POSES: Record<BrowKey, [[number, number, number], [number, number, number]]>;
/**
 * Eyebrow pair, wrapped in a single `<g class="browsG">` the rig can translate
 * for the independent `browRaise` channel.
 */
export declare function brows(x1: number, x2: number, y: number, browKey: BrowKey, color: string, 
/** `arch` is added to every pose's own, for a face whose flat brows look stern. */
{ thick, arch: round }?: {
    thick?: number;
    arch?: number;
}): string;
/** The cartoon mark beside the face, in the face's own art space. */
export declare function faceMark(mark: FaceMark | undefined, x1: number, x2: number, y: number, r: number): string;
/**
 * A path with each of its points moved by `to`, so art can be mirrored, shifted
 * or leaned without a `transform`: what measures a layer's outline reads the
 * path data itself. Absolute `M L C Q Z` only, written as `x y` pairs.
 */
export declare function mapPath(d: string, to: (x: number, y: number) => [number, number]): string;
