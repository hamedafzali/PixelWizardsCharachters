/**
 * `gestureArms` shared by the short-armed figures, whose arms have to come
 * across the front of the body to be seen meeting.
 */
import type { Pose } from '../timing.js';
/**
 * A wave as a forearm held up beside the head, palm to the viewer. The arm is
 * one piece, so the elbow is faked: the shoulder end moves out (`x`) and down
 * (`y`) to where the elbow would be. `rho` is the arm's drawn angle from
 * hanging straight down, degrees, so the swing is the same on every character.
 */
export declare const raised: (rho: number, x: number, y: number, s?: number) => {
    "lyr-nearArm": Pose[];
};
/** A point: the arm straight out and level, held. */
export declare const level: (rho: number, x?: number, y?: number, s?: number) => {
    "lyr-nearArm": Pose[];
};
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
