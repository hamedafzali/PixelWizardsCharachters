/**
 * The characters a frame can switch to by name. Empty until something registers
 * into it, so that a bundle holds only the art it asks for. The `.`, `./react`
 * and `./three` entries register the whole built-in roster; `./core` does not.
 */
import type { CharacterSpec } from './types.js';
/** Let `apply({ character })` switch to these, by their `slug`. A later spec with the same slug replaces the earlier. */
export declare function registerCharacters(...specs: CharacterSpec[]): void;
/**
 * Look names up in `roster` as it is at the time of the switch, so that an entry
 * a consumer adds to `CHARACTERS`, or replaces, still counts.
 *
 * @internal
 */
export declare function registerRoster(roster: Record<string, CharacterSpec>): void;
/** The registered character a frame's `character` names, or `null`. */
export declare function knownCharacter(name: unknown): CharacterSpec | null;
//# sourceMappingURL=registry.d.ts.map