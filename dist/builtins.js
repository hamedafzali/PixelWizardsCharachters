// Side effect only: makes every built-in character switchable by name.
// Listed in package.json "sideEffects" so bundlers keep it.
import { CHARACTERS } from './characters/index.js';
import { registerRoster } from './registry.js';
registerRoster(CHARACTERS);
//# sourceMappingURL=builtins.js.map