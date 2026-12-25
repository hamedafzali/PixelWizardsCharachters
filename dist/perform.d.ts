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
 *
 * Callbacks: the performer updates its own state completely, then calls out.
 * Each `onEnd` is called exactly once, one after another and never one inside
 * another, and may call anything here, `destroy()` included. A call made from
 * inside a callback takes effect at once; the `onEnd`s it causes run when that
 * callback returns. An exception from a callback is reported as an uncaught
 * error and stops nothing.
 */
import type { ActorFrame, CharacterSpec, Gesture, LayerName, PlayGestureOptions } from './types.js';
import type { Pose } from './timing.js';
import type { MotionTarget } from './motion.js';
import type { ArmKey } from './three/arms.js';
import { type OnInvalidFrame } from './validate.js';
import { type Personality, type ReactionName, type ReactionSize, type StateName } from './clips.js';
/** What a renderer tells a pose source each tick. */
export interface PoseContext {
    spec: CharacterSpec;
    has: (l: LayerName) => boolean;
    reduced: boolean;
    frame: ActorFrame;
    /** whether this renderer was asked to blink at all */
    blink: boolean;
    /** the renderer is speaking, or playing a gesture it was asked for */
    busy?: boolean;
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
    /** end every playing gesture, for {@link Performer.stop} */
    stopGesture?(): void;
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
    /** told of an unknown state, reaction or size, as a renderer is told of an unknown emotion */
    onInvalidFrame?: OnInvalidFrame;
}
export type PerformEnd = 'done' | 'interrupted' | 'dropped';
export interface ReactOptions {
    size?: ReactionSize;
    onEnd?: (how: PerformEnd) => void;
}
/** The app's own face, as {@link Performer.setFace} takes it and {@link Performer.face} gives it. */
export type AppFace = Pick<ActorFrame, 'emotion' | 'intensity' | 'gaze' | 'browRaise' | 'yaw'>;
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
    /** how deep in state changes we are; nothing calls out until it is 0 */
    private depth;
    private sending;
    private outbox;
    private faceDue;
    private extraFace;
    private poseDue;
    private stopDue;
    /** bring the face up to date even though paused */
    private faceNow;
    /** the actor's frame as the doze found it, to notice the app changing it */
    private worn;
    private stillSince;
    private stillLayer;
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
    private phase;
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
     * Stop everything: the reaction, the gesture, what was queued, idle variety
     * and the state, leaving the character idle with the app's own face. Each
     * request still waiting is told once, `'interrupted'`, or `'dropped'` if it
     * never began. No exit accent plays, and speech carries on. A gesture asked
     * for from one of those callbacks plays: it came after the stop.
     */
    stop(): void;
    /**
     * Set the app's own face. It shows now, and is what comes back after a
     * reaction or a state. Channels left out keep their value. Wakes from doze.
     */
    setFace(face: Partial<AppFace>): void;
    /** The app's own face, also while a state or a reaction is showing another. */
    get face(): AppFace;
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
    private advance;
    /** A reaction carries across the switch, in either direction, and still ends once. */
    private setReduced;
    /**
     * Every change of state goes through here. The face, the pose and the
     * callbacks wait until the outermost change is complete.
     */
    private change;
    private post;
    private tell;
    private report;
    private callOut;
    private facePhase;
    private tickBlink;
    private compose;
    /** In front only once the arm is clear of hanging, so it never pops at rest. */
    private raise;
    private duck;
    private tickGesture;
    private runGesture;
    private tickIdle;
    private appChanged;
    /** Face fields the app set during a doze are its own now, not to be undone. */
    private keepAppFace;
    private gap;
    private push;
    private stretched;
    private stretch;
    private tracks;
    private start;
    private end;
    private enqueue;
    private dropQueued;
    private afterEnd;
    /** Ask for the face to be brought up to date, once the state change is complete. */
    private showFace;
    /** The face for whatever is on top; the app's own face comes back when nothing is. */
    private applyFace;
    /**
     * Reduced motion: nothing travels. A state holds the first pose of its loop
     * and a reaction holds one pose for its length, both set at once.
     */
    private still;
    private holdStill;
    /** Stop the held pose's timer, keeping the time it has already been held. */
    private clearStill;
}
//# sourceMappingURL=perform.d.ts.map