/**
 * The characters a frame can switch to by name. Empty until something registers
 * into it, so that a bundle holds only the art it asks for. The `.`, `./react`
 * and `./three` entries register the whole built-in roster; `./core` does not.
 */
import type { CharacterSpec } from './types.js'

const registry = new Map<string, CharacterSpec>()
const rosters: Record<string, CharacterSpec>[] = []

/** Let `apply({ character })` switch to these, by their `slug`. A later spec with the same slug replaces the earlier. */
export function registerCharacters(...specs: CharacterSpec[]): void {
  for (const spec of specs) registry.set(spec.slug, spec)
}

/**
 * Look names up in `roster` as it is at the time of the switch, so that an entry
 * a consumer adds to `CHARACTERS`, or replaces, still counts.
 *
 * @internal
 */
export function registerRoster(roster: Record<string, CharacterSpec>): void {
  rosters.push(roster)
}

/** The registered character a frame's `character` names, or `null`. */
export function knownCharacter(name: unknown): CharacterSpec | null {
  if (typeof name !== 'string') return null
  const own = registry.get(name)
  if (own) return own
  for (const r of rosters) if (Object.prototype.hasOwnProperty.call(r, name)) return r[name]!
  return null
}
