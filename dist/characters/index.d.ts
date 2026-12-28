import type { CharacterSpec } from '../types.js';
import { kian } from './kian.js';
import { nova } from './nova.js';
export { kian, nova };
import { dino } from './dino.js';
import { pashmak } from './pashmak.js';
import { khersi } from './khersi.js';
import { boomi } from './boomi.js';
import { tondpa } from './tondpa.js';
import { penguin } from './penguin.js';
import { elephant } from './elephant.js';
import { simorgh } from './simorgh.js';
import { charkhi } from './charkhi.js';
import { robo } from './robo.js';
/**
 * Roozi — the reference implementation of the articulated rig. Its art is split
 * into {@link RigLayers} with a pivot per layer, so the rig rotates limbs
 * instead of re-rendering them. The remaining roster still returns flat `art`
 * and keeps working unchanged; see the layer table in the README.
 *
 * A fox has no arms in the original drawing, so the arm layers are newly drawn
 * here rather than extracted — that is the real cost of articulation, and it is
 * per character.
 */
export declare const roozi: CharacterSpec;
export declare const ava: CharacterSpec;
/**
 * Laki — a turtle, and the first character whose head belongs *behind* its body.
 * What it breaks:
 *
 * - **Head under the shell.** The rim at y≈78 is the hardest joint on the
 *   roster — a real edge with a real colour change — so the pivot is not in
 *   doubt. But the head was drawn *over* the shell, so rotating about that rim
 *   slid the disc across the shell face instead of craning out from under it.
 *   The shell therefore lives in `torsoFront`, which paints after the head.
 * - **Four legs into two leg slots.** The front flippers map to
 *   `nearLeg`/`farLeg` and the back flippers to `nearArm`/`farArm`. That is not
 *   a fudge: the walk table swings each arm opposite the leg on its own side,
 *   which is exactly the diagonal a quadruped trots on.
 * - **Consequently it is `fly`-drivable**, structurally, because it has
 *   "arms". Nothing should ever ask a turtle to fly — see the note in the port
 *   report about `canDrive` being structural rather than intentional.
 */
export declare const laki: CharacterSpec;
/**
 * `role` reconciled against KoodakBook's `kit.tsx` module hosting, 2026-09.
 * The two used to disagree (Pashmak `Sounds` hosting stories, Laki
 * `Counting` hosting review, Tondpa `Colours` hosting games,
 * Khersi `Emotions` hosting math) — two independent taxonomies for the
 * same fact, drifted apart. `role` is not read by the app anywhere (grep
 * confirms it), so the app's module assignment is the one that actually
 * matters; `role` now just describes it. Charkhi's `Roads` is
 * unchanged and unmapped in `kit.tsx` on purpose — it is not a module host,
 * it is meant for the home screen's journey-path illustration (see the
 * KoodakBook redesign plan doc), which is a placement decision, not a role
 * one.
 */
/** The built-in roster, keyed by slug. */
export declare const CHARACTERS: Record<string, CharacterSpec>;
export { dino, penguin, elephant, pashmak, khersi, boomi, tondpa, simorgh, charkhi, robo };
export { DINO_FIRE_ANCHOR } from './dino.js';
/** `CHARACTERS`' own keys, so the roster list can never drift from the registry it lists. */
export declare const CHARACTER_SLUGS: string[];
