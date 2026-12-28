/**
 * The headless half of the three.js renderer: an `ActorFrame` in, a posed
 * object tree out. No renderer, no DOM, no timers — one clock, advanced by
 * {@link ActorModel.tick}, drives everything, so the same model runs inside
 * `ThreeActor`'s animation loop and inside a Node test that steps it by hand.
 *
 * It is the SVG `ActorRig`'s driver loop, reading the same data: the frame
 * interpolator, idle micro-motion, gait tables, posture presets, gesture plans
 * and the motion engine. What changes is only where a pose lands — a group's
 * position, rotation and scale instead of a `transform` string — and that the
 * head and body can turn for real, so the engine's 2D stand-ins for a turn (the
 * head slide, the layer parallax) are switched off and its spring state is read
 * as rotation instead.
 */
import * as THREE from 'three';
import type { ActPose, ActorFrame, CharacterSpec, EmotionName, Gesture, GestureEnd, PlayGestureOptions, EmotionOverrides, Heading } from '../types.js';
import type { PoseSource } from '../perform.js';
import { type MicroConfig } from '../micro.js';
import { type InterpolationProfile } from '../interpolate.js';
import { type PhaseKey } from '../locomotion.js';
import { type GesturePlan } from '../gestures.js';
import { SpeechTrack, type VisemeCue, type SpeakOptions, type SpeechHandle } from '../speech.js';
import { type OnInvalidFrame } from '../validate.js';
import { type MotionOverrides, type MotionSettings } from '../motion.js';
import { type Turn3D } from '../body3d.js';
import { type BuiltModel } from './build.js';
export declare const MOOD_POSES: Record<EmotionName, {
    keys: readonly PhaseKey[];
    dur: number;
    once?: boolean;
}>;
/**
 * What the engine must not do in 3D: its head slide (`attention.turn`,
 * `pitch`) and layer parallax (`depth.travel`) fake a rotation the model
 * performs for real. Layered last, over every other level, so no setting can
 * double the turn.
 */
export declare const MOTION_3D: MotionOverrides;
export interface ActorModelOptions {
    /** disable autonomous blinking */
    blink?: boolean;
    emotions?: EmotionOverrides;
    micro?: MicroConfig;
    interpolation?: InterpolationProfile;
    /** motion-engine overrides, as {@link RigOptions.motion} */
    motion?: MotionOverrides;
    /** reduced motion: everything lands at once; no micro-motion, gestures or blinks */
    reducedMotion?: boolean;
    /** blink timing randomness, for deterministic tests; default Math.random */
    random?: () => number;
    onFrame?: (frame: ActorFrame) => void;
    onSettled?: (frame: ActorFrame) => void;
    onGestureBlocked?: (gesture: Gesture, reason: 'semantic') => void;
    onInvalidFrame?: OnInvalidFrame;
}
export declare class ActorModel {
    private headingGoal;
    /** the turn in progress: degrees from, degrees now, and how far along, 0..1 */
    private headingFrom;
    private headingDeg;
    private headingT;
    private spec;
    private opts;
    private built;
    private frame;
    private interp;
    private micro;
    private loco;
    private engine;
    private source;
    private motionOverrides;
    private contrib;
    /** stopped gestures on their way to rest, by target; `t` is seconds so far */
    private easing;
    private postureNow;
    private out;
    private saccade;
    private gestures;
    private lastGesture;
    /** the gesture the driver last sent; see `ActorRig.apply` (PW-05) */
    private sentGesture;
    private disposed;
    /** `onEnd` per gesture in flight */
    private ends;
    private settledFired;
    private clock;
    private moodKey;
    private moodT;
    private fallbackPhase;
    /** wheels: radians per second now, and which way they roll on screen, −1 left .. 1 right */
    private wheelRate;
    private wheelDir;
    private blinkIn;
    /** seconds the lids stay shut; > 0 while blinking */
    private shut;
    private pendingBlink;
    /** 0 open … 1 shut, eased */
    private lid;
    private held;
    private speech;
    private acting;
    private chest;
    private fire;
    private rand;
    constructor(spec: CharacterSpec, opts?: ActorModelOptions);
    /** Compose another layer of poses on this model's clock; see `Performer`. */
    setPoseSource(source: PoseSource | null): void;
    /** Ask the pose source again without advancing time, and pose the tree. */
    refreshPose(): void;
    private tickSource;
    /** The object tree; add it to a scene. The facing mirror is applied to it. */
    get object(): THREE.Group;
    /** The joints, face and shadow, for inspection and tests. */
    get parts(): BuiltModel;
    /** The rendered (eased) frame. */
    get current(): ActorFrame;
    /** The frame as last requested, before easing. */
    get goal(): ActorFrame;
    get settling(): boolean;
    /**
     * Hide the emotion's mark while an effect draws the same thing; see `effect()`.
     *
     * @internal
     */
    muteMark(mark: string, on: boolean): void;
    /**
     * Lay an effect's pose over the model; `null` takes it off. See `effect()`.
     *
     * @internal
     */
    act(pose: ActPose | null): void;
    /** Scale the chest to the pose in force, over whatever the mood joint holds. */
    private fillChest;
    /**
     * The face's anchor points in world space, for `…/effects`: the mouth, the
     * two eyes, a point above the head and one in front of the mouth.
     *
     * @internal
     */
    facePoints(): THREE.Vector3[] | null;
    /** The art's `.fxAnchor[data-fx="fire"]`, from the mouth, y up; `null` when it has none. */
    private fireOffset;
    get reduced(): boolean;
    /** Switch reduced motion after construction; turning it on lands everything now. */
    setReducedMotion(on: boolean): void;
    /** The motion-engine settings in effect, including the 3D overrides. */
    get motion(): MotionSettings;
    private resolve;
    /** Retune the motion engine live, as {@link ActorRig.setMotion}. */
    setMotion(overrides?: MotionOverrides): void;
    /** Which way the body is turned, or turning: see {@link turnTo}. */
    get heading(): Heading;
    /**
     * Turn the body to face screen `'left'`, `'right'` or back to `'front'`,
     * eased, or at once under reduced motion or while paused. It stays so until
     * the next call. `yaw` and `gaze` then act from the turned pose.
     */
    turnTo(heading: Heading): void;
    private landTurn;
    private tickTurn;
    /** The turn ranges in effect: the character's, over {@link DEFAULT_TURN3D}. */
    get turn(): Turn3D;
    /**
     * Request a frame. Sets the goal; {@link tick} eases toward it. Channels with
     * no easing (viseme, emotion, facing) land at once, as in the SVG rig, and
     * under reduced motion everything does.
     */
    apply(frame: Partial<ActorFrame>): void;
    /** Target a sanitized frame. The model's own channel writes come in here, not through `apply`. */
    private commit;
    /** Land every channel and every spring on its goal now. */
    finish(): void;
    /** Swap to a different character: a new body, the same frame and clock. */
    setCharacter(spec: CharacterSpec): void;
    /**
     * Advance everything by `dt` seconds and pose the tree. The one clock: frame
     * easing, gait, breathing, gestures, mood, blinks, speech and the springs
     * all read it, so nothing drifts against anything else.
     */
    tick(dt: number): void;
    private targetPosture;
    private writePosture;
    /** Everything that follows the frame alone. Runs on every frame change. */
    private sync;
    private set;
    private has;
    private drivenGait;
    private tickLocomotion;
    /**
     * Turn the wheels of a rolling character. A wheel seen face on (axle z) turns
     * the way it would to carry the body where it heads, or faces when heading
     * front; one on the flank (axle x) rolls forward.
     */
    private tickWheels;
    private tickMood;
    /** Start a one-shot gesture, planned exactly as the SVG rig plans it. */
    playGesture(g: Gesture, opts?: PlayGestureOptions): void;
    /** As `ActorRig.stopGesture`. */
    stopGesture(): void;
    private tickEase;
    private dropEase;
    /** Extras go with their gesture's last main part. */
    private dropOrphans;
    /** Report `how` to every `onEnd` whose gesture has no part left playing. */
    private endGone;
    /** The arm that the turn brings between the body and the viewer, if it is turned. */
    private forwardArm;
    /** How this gesture would play right now. */
    planFor(g: Gesture): GesturePlan | null;
    private tickGestures;
    private clearGesture;
    private nextBlinkGap;
    get paused(): boolean;
    /** Freeze the model: `tick` does nothing until {@link resume}. */
    pause(): void;
    resume(): void;
    /** One blink, held as long as the current emotion's lids are heavy. */
    blink(): void;
    private tickBlink;
    /** As `ActorRig.speak`, advanced by {@link tick} (or read from `audio`). */
    speak(input: string | readonly VisemeCue[], options?: number | SpeakOptions): SpeechHandle;
    private intentGaze;
    private basePose;
    private runEngine;
    /** Reduced motion and `finish()`: no micro-motion, no gestures, springs at rest. */
    private settle;
    /** Compose every target's sources and write them, then the face. */
    private flush;
    private updateFace;
    /** an effect's open mouth is in force: one goes the way a spoken one does, and speech comes first */
    private get acted();
    /** The frame as the mouth is to be drawn from it. */
    private mouthFrame;
    private updateFeatures;
    /** Free the geometry and materials and detach the tree. */
    dispose(): void;
    /** As `ActorRig.takeSpeech`: `dispose()` will not stop what is handed over. @internal */
    takeSpeech(): SpeechTrack | null;
    /**
     * Hand over the `onEnd`s still waiting, for a renderer that is being replaced
     * rather than destroyed.
     *
     * @internal
     */
    takePending(): ((how: GestureEnd) => void)[];
}
