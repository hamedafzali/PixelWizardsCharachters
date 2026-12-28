/**
 * Where an arm goes in 3D, as pure geometry.
 *
 * The 2D library turns an arm by an angle in the drawing's plane, which cannot
 * say "toward the viewer" or "hands together". Every character also draws its
 * arm differently — hanging, angled out, or a wing lying almost level — so a
 * 3D gesture names a *direction* or a *point*, and this works out the pose that
 * gets a given character's arm there.
 *
 * Conventions follow `writePose`: scale, then roll (`rot`, negated), pitch
 * (`rotX`), yaw (`rotY`), about the shoulder. World x right, y up, z toward the
 * viewer; `side` is +1 for the near arm (screen right), -1 for the far.
 */
import * as THREE from 'three';
import type { CharacterSpec } from '../types.js';
import type { Pose } from '../timing.js';
export type ArmKey = 'rest' | (ArmShape & {
    /**
     * Played instead by an arm too stubby to get anywhere in front of the
     * body (a flipper): there a point it cannot reach reads as nothing, and a
     * big plain swing still reads.
     */
    stubby?: ArmKey;
    /**
     * Played instead by a broad wing (a layer with `art` of its own), which
     * pitched toward the viewer is only a bar across the chest: it flaps in
     * across the front, flat to the viewer, the way an owl claps.
     */
    broad?: ArmKey;
});
type ArmShape = {
    /** degrees from hanging straight down, outward and up; absolute, default 0 */
    out?: number;
    /** degrees the arm then swings toward the viewer */
    fwd?: number;
    /** degrees the forward arm then swings to the midline; negative = outward */
    across?: number;
    /** shoulder up, art units */
    lift?: number;
    /** shoulder toward the viewer, art units */
    slide?: number;
    /** arm length factor */
    stretch?: number;
} | {
    /**
     * The hand goes to a point: `side` art units from the midline toward this
     * arm's own side (negative = crossed over), `up` above shoulder height,
     * `front` in front of the chest's front surface.
     */
    reach: [side: number, up: number, front: number];
    lift?: number;
    slide?: number;
    /** the hand takes the character's `clapDrop` */
    low?: boolean;
    /** the key where the arms close in front: it takes the character's `meetDrop` */
    meet?: boolean;
};
export interface ArmRig {
    side: 1 | -1;
    /** the shoulder, world space at rest */
    pivot: THREE.Vector3;
    /** shoulder → hand at rest, world axes */
    hand: THREE.Vector3;
    /** rest angle of `hand` from straight down, degrees, positive outward */
    rho: number;
    length: number;
    /** world z of the front of the chest */
    chest: number;
    /** a broad wing rather than a limb */
    broad: boolean;
    /** the character's `clapDrop` */
    drop?: number;
    /** the character's `meetDrop` */
    meetDrop?: number;
    /** the character's `armReach`, for its near arm */
    reach?: number;
    /** the other arm of a character with `armReach`: a trunk hangs where its hand would go */
    under?: boolean;
}
export declare function armRig(spec: CharacterSpec, layer: 'nearArm' | 'farArm'): ArmRig;
/**
 * A solved pose held to the arm's `reach`. Apart from {@link armPose}, which
 * stays the pure solver: only what plays a gesture on a figure needs this.
 */
export declare function boundArm(rig: ArmRig, pose: Pose): Pose;
/**
 * A gesture's key as this arm may play it: an `under` hand stays low, on its
 * own side and against the chest, clear of the trunk and ears. Applied by what
 * plays a gesture, like {@link boundArm}.
 */
export declare function boundKey(rig: ArmRig, key: ArmKey): ArmKey;
/** The pose that puts this arm where `key` says, within the arm's limits. */
export declare function armPose(rig: ArmRig, key: ArmKey): Pose;
export {};
