import type { CharacterSpec } from '../types.js';
/**
 * Where Dino's cartoon fire starts and which way it goes, for the fire effect.
 * `x`/`y` are art units at the corner of the mouth, `z` its 3D depth. `dir` is
 * `[right, up, toward the viewer]`: across the screen on the near side, never at
 * the child. The same point is in the head layer as `.fxAnchor[data-fx="fire"]`,
 * so it follows every head pose and the facing flip.
 */
export declare const DINO_FIRE_ANCHOR: {
    x: number;
    y: number;
    z: number;
    dir: readonly [0.99, 0.12, 0];
};
/**
 * Dino — a young inventor dinosaur: a pear-shaped head whose muzzle is wider
 * than the skull, three big rounded plates, a pear body and a heavy tail that
 * ends in a fourth plate.
 *
 * The head pivot sits just inside the line where the muzzle crosses the body.
 * No ears: the plates belong to the head.
 */
export declare const dino: CharacterSpec;
