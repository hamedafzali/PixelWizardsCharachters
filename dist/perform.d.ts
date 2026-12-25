/**
 * The performance layer: looping states, graded reactions and idle variety,
 * over either renderer.
 *
 * ```ts
 * const show = new Performer(rig, { seed: 7 })   // rig or ThreeActor
 * show.setState('listening')
 * show.react('correct', { size: 'big' })
 * show.pause(); show.resume()
 * ```
 *
 * It owns no animation loop. The renderer's own clock ticks it and composes
 * what it returns with posture, breathing, gait and the motion engine, so soft
 * parts follow through for free and nothing drifts. Every change of clip is a
 * crossfade of weights, which is why nothing can jump: a loop wraps onto its
 * own first key, and a one-shot starts and ends at rest.
 */
import type { ActorFrame, CharacterSpec, Gesture, LayerName, PlayGestureOptions } from './types.js';
import type { Pose } from './timing.js';
import type { MotionTarget } from './motion.js';
import type { ArmKey } from './three/arms.js';
import { type Personality, type ReactionName, type ReactionSize, type StateName } from './clips.js';
/** What a renderer tells a pose source each tick. */
export interface PoseContext {
    spec: CharacterSpec;
    has: (l: LayerName) => boolean;
    reduced: boolean;
    frame: ActorFrame;
    /** whether this renderer was asked to blink at all */
    blink: boolean;
    /** 3D only: the pose that puts an arm where the key says */
    solveArm?: (arm: 'nearArm' | 'farArm', key: ArmKey) => Pose;
}
/** Something that adds poses to a character on the renderer's clock. */
export interface PoseSource {
    tick(dt: number, ctx: PoseContext): Partial<Record<MotionTarget, Pose>>;
    /**
     * Read after each tick. While a source is attached it owns the blink, so two
     * renderers with sources of one seed close their eyes at the same moments.
     */
    readonly eyesShut?: boolean;
    /** 2D: arms to paint in front of the head for now */
    readonly front?: ReadonlySet<LayerName>;
}
/** What a {@link Performer} needs from a renderer; `ActorRig`, `ActorModel` and `ThreeActor` all fit. */
export interface Performable {
    setPoseSource(source: PoseSource | null): void;
    /** tick the source once without advancing time, and write the result */
    refreshPose(): void;
    apply(frame: Partial<ActorFrame>): void;
    playGesture(g: Gesture, opts?: PlayGestureOptions): void;
    /** stop the renderer's own clock: blinks, breathing, gestures, speech */
    pause?(): void;
    resume?(): void;
    readonly goal: ActorFrame | null;
}
export interface PerformerOptions {
    /** idle variety and reactions are repeatable for one seed; default 1 */
    seed?: number;
    /** idle variety; `false` for a character that only does what it is told */
    idle?: false | {
        second?: number;
        sleep?: number;
    };
    personality?: Partial<Personality>;
    /** let states and reactions set emotion, gaze and brows; default true */
    face?: boolean;
}
export type PerformEnd = 'done' | 'interrupted' | 'dropped';
export interface ReactOptions {
    size?: ReactionSize;
    onEnd?: (how: PerformEnd) => void;
}
/** A small, fast, seedable generator (mulberry32). */
export declare function seeded(seed: number): () => number;
/**
 * One track at clip time `u`. A loop wraps from its last key to its first; a
 * one-shot has rest at both ends whether or not it says so.
 */
export declare function sampleTrack(keys: readonly (Pose & {
    at: number;
})[], u: number, loop: boolean, snap?: boolean): Pose;
export declare class Performer implements PoseSource {
    private actor;
    private opts;
    private rand;
    private layers;
    private compiled;
    private current;
    private queued;
    private gesture;
    private held;
    private idleFor;
    private nextFidget;
    private lastFidget;
    private dozing;
    private reduced;
    private stillTimer;
    private baseFace;
    private slug;
    private dead;
    private blinkRand;
    private blinkIn;
    private shutFor;
    private secondBlink;
    private face;
    private shut;
    private raised;
    constructor(actor: Performable, opts?: PerformerOptions);
    get state(): StateName | 'idle';
    get paused(): boolean;
    /** The reaction or fidget playing now, if any. */
    get playing(): string | null;
    get eyesShut(): boolean;
    get front(): ReadonlySet<LayerName>;
    get dozingOff(): boolean;
    get personality(): Personality;
    /** Enter a looping state, or `'idle'` to leave whichever is playing. */
    setState(name: StateName | 'idle'): void;
    /** A one-shot answer to what just happened. */
    react(name: ReactionName, opts?: ReactOptions): void;
    /** A library gesture, with the performance stepping out of its way first. */
    playGesture(g: Gesture, opts?: PlayGestureOptions): void;
    /**
     * Freeze the whole character where it is: loops and reactions, and through
     * the renderer its blinks, breathing, gestures and speech.
     */
    pause(): void;
    resume(): void;
    /** The child did something: idle variety starts over from the beginning. */
    wake(): void;
    /** Detach and put the face back. */
    destroy(): void;
    tick(dt: number, ctx: PoseContext): Partial<Record<MotionTarget, Pose>>;
    private facePhase;
    private tickBlink;
    private compose;
    /** In front only once the arm is clear of hanging, so it never pops at rest. */
    private raise;
    private duck;
    private tickGesture;
    private runGesture;
    private tickIdle;
    private gap;
    private push;
    private stretched;
    private stretch;
    private tracks;
    private start;
    private end;
    /** Taken off the layer first: a `destroy()` inside it must not report again. */
    private report;
    private enqueue;
    private afterEnd;
    /** The face for whatever is on top; the app's own face comes back when nothing is. */
    private showFace;
    /**
     * Reduced motion: nothing travels. A state holds the first pose of its loop
     * and a reaction holds one pose for its length, both set at once.
     */
    private still;
    private holdStill;
    private clearStill;
}
//# sourceMappingURL=perform.d.ts.map