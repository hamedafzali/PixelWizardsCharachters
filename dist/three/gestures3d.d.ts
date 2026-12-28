/**
 * What a gesture looks like in 3D.
 *
 * The shared planner (`planGesture`) still decides *whether* a gesture plays as
 * its parts, its fallback or not at all; this table only changes what is played
 * once that is decided. Anything not listed here plays the 2D poses, which mean
 * the same thing in both renderers.
 *
 * Duration always comes from the 2D plan, so `onEnd` fires at the same moment
 * whichever renderer is drawing.
 */
import type { CharacterSpec, Gesture, LayerName } from '../types.js';
import type { Pose, TimedAction } from '../timing.js';
import type { MotionTarget } from '../motion.js';
import type { GesturePlan } from '../gestures.js';
import { type ArmKey } from './arms.js';
/** Timing overrides; anything omitted is inherited from the 2D action. */
export interface Timing3D {
    anticipation?: number;
    settle?: number;
    antTime?: number;
    settleTime?: number;
}
export type Part3DMotion = (Timing3D & {
    on: Exclude<MotionTarget, 'nearArm' | 'farArm'>;
    poses: Pose[];
})
/** `arms` is both, mirrored by the solver */
 | (Timing3D & {
    on: 'nearArm' | 'farArm' | 'arms';
    keys: ArmKey[];
});
export interface Gesture3DDef {
    /** replaces the 2D parts; must cover exactly the same layers */
    parts?: Part3DMotion[];
    /** optional layers on top of the parts, added where the joint is free */
    extras?: Part3DMotion[];
    /** replaces the 2D fallback; the first entry is on `body` */
    fallback?: Part3DMotion[];
}
/**
 * Anticipation and settle strength for a part that must not squash. Not 0: that
 * would also remove the two time windows, and the part would drift out of step
 * with the ones it moves with. Squash on every nested joint multiplies.
 */
export declare const QUIET = 0.001;
export declare const GESTURES_3D: Partial<Record<Gesture, Gesture3DDef>>;
export interface ResolvedPart {
    target: MotionTarget;
    action: TimedAction;
    /** true for a 3D-only addition, which yields to other gestures */
    extra: boolean;
}
/** `'lyr-head'` → `'head'`, `'rig-body'` → `'body'`, as the SVG rig reads gesture layers. */
export declare function gestureTarget(cls: string): MotionTarget | null;
/**
 * The actions a planned gesture plays on a 3D model. `gaitLayers` are the layer
 * classes a running gait drives (`gaitDrivenLayers`).
 */
export declare function resolveGesture3D(g: Gesture, plan: GesturePlan, spec: CharacterSpec, has: (l: LayerName) => boolean, gaitLayers?: ReadonlySet<string>, 
/** the arm that the figure's turn brings between its face and the viewer */
forward?: 'nearArm' | 'farArm'): ResolvedPart[];
