/**
 * `gestureArms` shared by the short-armed figures, whose arms have to come
 * across the front of the body to be seen meeting.
 */
import type { Pose } from '../timing.js';
/** Both arms from the far arm's poses; the near arm is their mirror image. */
export declare const mirrored: (far: Pose[]) => {
    'lyr-farArm': Pose[];
    'lyr-nearArm': {
        rot: number;
        x: number;
        y?: number;
        rotY?: number;
        sx?: number;
        sy?: number;
        rotX?: number;
        z?: number;
    }[];
};
/** A hug: each hand crosses to the other side, one above the other. */
export declare const crossed: {
    'lyr-farArm': ({
        rot: number;
        y?: undefined;
        x?: undefined;
    } | {
        rot: number;
        y: number;
        x: number;
    })[];
    'lyr-nearArm': ({
        rot: number;
        y?: undefined;
        x?: undefined;
    } | {
        rot: number;
        y: number;
        x: number;
    })[];
};
