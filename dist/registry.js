const registry = new Map();
const rosters = [];
/** Let `apply({ character })` switch to these, by their `slug`. A later spec with the same slug replaces the earlier. */
export function registerCharacters(...specs) {
    for (const spec of specs)
        registry.set(spec.slug, spec);
}
/**
 * Look names up in `roster` as it is at the time of the switch, so that an entry
 * a consumer adds to `CHARACTERS`, or replaces, still counts.
 *
 * @internal
 */
export function registerRoster(roster) {
    rosters.push(roster);
}
/** The registered character a frame's `character` names, or `null`. */
export function knownCharacter(name) {
    if (typeof name !== 'string')
        return null;
    const own = registry.get(name);
    if (own)
        return own;
    for (const r of rosters)
        if (Object.prototype.hasOwnProperty.call(r, name))
            return r[name];
    return null;
}
//# sourceMappingURL=registry.js.map