/**
 * The performance clips: looping states, graded reactions and idle fidgets,
 * as data. `perform.ts` plays them; nothing here touches a DOM or three.js.
 *
 * Arms are authored as `up`: degrees the hand swings out and up (negative
 * brings it in across the body), the same number for both arms. `arm` says
 * what the 3D body does instead, where depth matters. `droop` is the ear or
 * antenna angle, positive down, mirrored per side.
 *
 * A loop's keys lie in [0, 1) and wrap; its key at 0 is also the pose held
 * under reduced motion, so it has to say what the state is on its own. A
 * one-shot starts and ends at rest.
 */
import type { Pose } from './timing.js';
import type { ArmKey } from './three/arms.js';
export interface Key extends Pose {
    at: number;
    up?: number;
    arm?: ArmKey;
    droop?: number;
    /** ears or antennae both turned the same way, degrees */
    twist?: number;
    /** 2D arm size, so a small hand reads; 1 is as drawn */
    grow?: number;
    /** 2D extra width, for a wing that turns into a sliver when swung */
    wide?: number;
    /** 2D: how far a raised arm is pulled back towards the body */
    tuck?: number;
}
export type Channel = 'body' | 'torso' | 'head' | 'nearArm' | 'farArm' | 'ears' | 'tail' | 'nearLeg' | 'farLeg';
export interface Clip {
    /** seconds: one cycle of a loop, or the whole of a one-shot */
    dur: number;
    ch: Partial<Record<Channel, Key[]>>;
    /** where in a one-shot to hold under reduced motion, 0..1 */
    still?: number;
    /** 2D only: arms painted in front of the head while this clip raises them */
    front?: ('nearArm' | 'farArm')[];
    /** a loop with further to travel: stretches its state's fade in and out */
    fade?: number;
}
export type StateName = 'listening' | 'thinking' | 'speaking' | 'waiting' | 'sleeping';
export type ReactionName = 'correct' | 'tryAgain';
export type ReactionSize = 'small' | 'medium' | 'big';
/** Which celebration a body can sell. */
export type CorrectStyle = 'hop' | 'clap' | 'boing' | 'hophop' | 'sway' | 'paddle' | 'flap' | 'unfold' | 'roll' | 'snap';
export type TryAgainStyle = 'tilt' | 'rock' | 'roll' | 'reboot';
export interface Personality {
    /** duration multiplier: above 1 is slower */
    tempo: number;
    /** travel multiplier */
    energy: number;
    /** share of an ear's upward perk this head can take before the ears cross; default 1 */
    perk?: number;
    correct: CorrectStyle;
    tryAgain: TryAgainStyle;
    /** `'snap'` moves fast and holds, the way a machine does */
    ease?: 'snap';
}
/** The ten built-in characters. Anything else gets {@link DEFAULT_PERSONALITY}. */
export declare const PERSONALITIES: Record<string, Personality>;
export declare const DEFAULT_PERSONALITY: Personality;
export interface StateDef {
    loop: Clip;
    /** played once over the fade in; starts and ends at rest */
    enter: Clip;
    /** played once over the fade out */
    exit: Clip;
    /** seconds to blend in and out */
    fadeIn: number;
    fadeOut: number;
}
export declare const STATES: Record<StateName, StateDef>;
/**
 * Where a character acts in its own way. Roozi is all spring and tail, Robo
 * moves in steps and holds them, Boomi is slow and round and speaks with its
 * wings. Anything not listed here uses the shared clips.
 */
export type Signature = Partial<Record<StateName | ReactionSize | 'tryAgain', Clip>>;
export declare const SIGNATURES: Record<string, Signature>;
export declare function reactionClip(name: ReactionName, size: ReactionSize, p: Personality, slug?: string): Clip;
/** A state's loop for this character: its own, or the shared one. */
export declare const stateLoop: (name: StateName, slug?: string) => Clip;
export interface Fidget {
    name: string;
    clip: Clip;
    /** where the eyes go while it plays; the performer mirrors it at random */
    gaze?: {
        x: number;
        y: number;
    };
}
/** Level 1: small and frequent. Level 2: after a while, bigger. */
export declare const FIDGETS: Record<1 | 2, Fidget[]>;
//# sourceMappingURL=clips.d.ts.map