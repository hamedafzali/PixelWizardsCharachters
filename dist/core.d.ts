/**
 * The SVG rig without the roster: import the characters you use from
 * `./characters`, and a bundler drops the rest.
 *
 * ```ts
 * import { ActorRig, registerCharacters } from 'pixel-wizards-charachters/core'
 * import { roozi } from 'pixel-wizards-charachters/characters'
 * ```
 *
 * `registerCharacters` is only needed for `apply({ character })` to switch by name.
 */
export { ActorRig, RIG_CSS, artKeyOf } from './rig.js';
export type { RigOptions } from './rig.js';
export { registerCharacters } from './registry.js';
export { renderActorSVG, drawMouth } from './render.js';
export { textToVisemes, VISEMES } from './visemes.js';
export { defaultFrame } from './types.js';
export type { ActorFrame, CharacterSpec, EmotionName, VisemeName, Locomotion, Gesture, GestureEnd, PlayGestureOptions, Facing, EmotionOverrides, } from './types.js';
//# sourceMappingURL=core.d.ts.map