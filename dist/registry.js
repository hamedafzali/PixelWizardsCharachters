const registry = new Map();
const rosters = [];
export function registerCharacters(...specs) {
    for (const spec of specs)
        registry.set(spec.slug, spec);
}
export function registerRoster(roster) {
    rosters.push(roster);
}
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
