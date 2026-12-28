import type { CharacterSpec } from '../types.js';
/**
 * Simorgh, a young phoenix and the roster's guide. It reads at 64 px by three
 * crest plumes, two layered wings held out with red, gold and teal tips, and a
 * fan of tail feathers. Every feather is opaque, so the outline is solid.
 *
 * - The crest stays inside `head`, not `earL`/`earR`: three plumes are not a
 *   mirrored pair.
 * - The tail pivot is `[100, 132]`, level with the wings, not at the feathers'
 *   centre: `pet.ts` reads the `back` and `tail` zones off these origins and
 *   they must stay 40 units apart.
 * - The head turns over the body on one shared fill, so no neck line shows.
 */
export declare const simorgh: CharacterSpec;
