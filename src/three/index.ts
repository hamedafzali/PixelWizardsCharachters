/**
 * `pixel-wizards-charachters/three` — the three.js renderer.
 *
 * A separate entry so the core package stays dependency-free: only code that
 * imports this path needs `three` installed. A character renders here if its
 * spec has a `body3d`; the frame, motion settings, posture, gaits and gestures
 * are the same ones the SVG rig reads.
 */

import '../builtins.js'
export { ThreeActor, type ThreeActorOptions } from './actor.js'
export {
  skinModel, distanceField, pillowHeights, silhouette, solidGeometry, paintBias, dropMarks, SKIN_GRID, SKIN_CELL,
  type SkinOptions, type Silhouette, type AlphaImage,
} from './skin.js'
export { walkGroundSpeed, WALK_GROUND_SPEED } from '../locomotion.js'
export type { Heading } from '../types.js'
export { ActorModel, MOOD_POSES, MOTION_3D, type ActorModelOptions } from './model.js'
export {
  buildModel, artToWorld, artEuler, toonRamp, GROUND_Y, MOOD_PIVOT_Y,
  type BuiltModel, type Joint, type EyeRig, type BrowRig, type MouthRig, type FaceRig,
} from './build.js'
export { armRig, armPose, type ArmKey, type ArmRig } from './arms.js'
export {
  GESTURES_3D, resolveGesture3D, gestureTarget, QUIET,
  type Gesture3DDef, type Part3DMotion, type Timing3D, type ResolvedPart,
} from './gestures3d.js'
