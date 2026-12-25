/**
 * The browser half of the three.js renderer: a canvas, a camera, lights and an
 * animation loop around one {@link ActorModel}. Everything a character does is
 * in the model; this only shows it.
 *
 * The API mirrors `ActorRig` — `mount`, `apply`, `finish`, `playGesture`,
 * `speak`, `blink`, `setMotion`, `setCharacter`, `destroy` — so a driver can
 * switch renderers without learning a second vocabulary. That is also what
 * makes the no-WebGL fallback possible: when no context can be created, the
 * same calls go to an `ActorRig` in the same host.
 */
import { type ActorFrame, type CharacterSpec, type Gesture, type Heading, type PlayGestureOptions } from '../types.js';
import type { MotionOverrides, MotionSettings } from '../motion.js';
import { type VisemeCue, type SpeakOptions, type SpeechHandle } from '../speech.js';
import { ActorModel, type ActorModelOptions } from './model.js';
import type { PoseSource } from '../perform.js';
import type { EffectAnchors } from '../effects.js';
import { type SkinOptions } from './skin.js';
export interface ThreeActorOptions extends Omit<ActorModelOptions, 'reducedMotion'> {
    /** the box the actor takes in the page, in CSS pixels, square; default 240 */
    size?: number;
    /**
     * Room to draw past that box, so a jump or a raised wing is not cut off at
     * its edge. The character keeps its size and place, and the box its layout;
     * only the canvas reaches further. Default on. `false` keeps the canvas
     * inside the box, for a host that captures or crops it exactly.
     */
    overflow?: boolean;
    /** `'auto'` (default) follows `prefers-reduced-motion`, including changes after mount */
    reducedMotion?: boolean | 'auto';
    /** scene background; default transparent */
    background?: string | null;
    /** device-pixel-ratio cap; default 2 */
    maxPixelRatio?: number;
    /**
     * Dress the model in the character's own 2D art, inflated (see `skinModel`).
     * Default on; `false` shows the bare `body3d` primitives.
     */
    skin?: boolean | SkinOptions;
    /**
     * When no WebGL context can be created (old devices, a blocked GPU, headless
     * browsers), mount the SVG `ActorRig` in the same host instead, and send
     * every call to it. Default on. `false` makes `mount` throw the context
     * error, with nothing left in the host, for an app with its own fallback.
     *
     * It also decides what a context lost after `mount` does. On: the SVG rig
     * covers for the 3D canvas, and the actor returns to 3D if the browser
     * restores the context. Off: the actor keeps its canvas, blank until the
     * browser restores it.
     */
    fallback?: boolean;
    /**
     * Called with the error each time the actor cannot draw in 3D: when `mount`
     * falls back to the SVG rig, and when a live context is lost, with either
     * `fallback` setting. A lost context may be restored later, so this is not
     * necessarily final; `backend` says what is drawing.
     */
    onFallback?: (error: unknown) => void;
}
export declare class ThreeActor {
    private spec;
    private opts;
    private model;
    private webgl;
    private scene;
    private camera;
    private host;
    private source;
    private isPaused;
    /** the SVG stand-in, when there is no WebGL to draw with; see {@link ThreeActorOptions.fallback} */
    private svgRig;
    /** what holds the stand-in while the canvas, hidden, waits for its context back */
    private cover;
    private raf;
    private last;
    /** applied before mount, replayed once the model exists */
    private early;
    /** bumped per build, so a skin still loading for a replaced model is dropped */
    private generation;
    /** stops following the OS reduced-motion setting */
    private unwatchReduced;
    /** what turnTo() was last given, for a model built after it */
    private headingGoal;
    /** what setMotion() was last given, for a renderer built after it */
    private motionOverrides;
    /** bumped per animation loop, so a stopped one cannot re-arm itself */
    private loop;
    /** removes the context-loss listener from the live canvas */
    private unwatchContext;
    /** user callbacks waiting for a renderer switch to finish; see {@link during} */
    private held;
    /** set by destroy(), cleared by mount() */
    private destroyed;
    constructor(spec: CharacterSpec, opts?: ThreeActorOptions);
    /**
     * Create the canvas inside `host` and start the loop — or, with no WebGL,
     * mount the SVG rig there instead (see {@link ThreeActorOptions.fallback}).
     */
    mount(host: HTMLElement): this;
    /**
     * Run a renderer switch with the user's callbacks held until it is over, so
     * that one which destroys the actor, or speaks, finds it whole.
     */
    private during;
    /** What a renderer switch cut short, reported once the switch is over. */
    private cutOff;
    private emit;
    private deferred;
    private build;
    private createModel;
    /**
     * Put the performance, then the pause, onto a renderer that has just been
     * given its frame: at mount, and on each side of a lost context. A paused one
     * is landed first, as its clock will not ease it there.
     */
    private takeOver;
    private startLoop;
    /**
     * Size the canvas for a box of `size` CSS pixels. With overflow it is drawn
     * bigger and shifted by a transform, which takes no layout space: to the page
     * it is still a `size` square, however a stylesheet then scales it. The canvas
     * takes no pointer events there: its empty margin would cover the neighbours'
     * clicks. They go to the host underneath, which is the box.
     */
    private fit;
    private draw;
    /** The frame a renderer built after this one should start on. */
    private carried;
    /**
     * The context is gone, for now or for good. With `fallback` on, the SVG rig
     * covers for the hidden canvas; the canvas and its renderer stay, so a
     * restore can bring 3D back. Nothing here makes a new context, so actors
     * evicted by the page's limit cannot take each other's in turn.
     */
    private onContextLost;
    /**
     * The browser gave the context back: build a model again and, once it is
     * dressed, take the stand-in down. With `fallback: false` there is nothing to
     * do — the model never left, and three.js has restored its renderer.
     */
    private onContextRestored;
    /** Swap the SVG stand-in for `model`, on the frame the stand-in has reached. */
    private uncover;
    /** No WebGL: the SVG rig takes `target`, with the options they share and the frame so far. */
    private mountFallback;
    /** What is drawing: `'webgl'`, `'svg'` (the no-WebGL fallback), or `null` before mount. */
    get backend(): 'webgl' | 'svg' | null;
    /** The model, once mounted: joints, face and the current frame. `null` under the SVG fallback. */
    get actor(): ActorModel | null;
    get goal(): ActorFrame | null;
    get settling(): boolean;
    get motion(): MotionSettings | null;
    get paused(): boolean;
    /** As {@link ActorRig.effectAnchors}. */
    effectAnchors(): EffectAnchors | null;
    /** As {@link ActorRig.pause}. */
    pause(): void;
    resume(): void;
    /** As {@link ActorRig.setPoseSource}. */
    setPoseSource(source: PoseSource | null): void;
    refreshPose(): void;
    apply(frame: Partial<ActorFrame>): void;
    finish(): void;
    playGesture(g: Gesture, opts?: PlayGestureOptions): void;
    /** As `ActorRig.stopGesture`. */
    stopGesture(): void;
    /**
     * As `ActorRig.speak`. Before mount and after `destroy()` there is nothing to
     * speak with: `done` resolves `stopped` and `onEnd` is not called.
     */
    speak(input: string | readonly VisemeCue[], options?: number | SpeakOptions): SpeechHandle;
    blink(): void;
    /** Which way the character is turned, or turning: see {@link turnTo}. */
    get heading(): Heading;
    /**
     * As {@link ActorModel.turnTo}. Kept across a change of character or
     * renderer; the SVG fallback has no side drawing and stays front on.
     */
    turnTo(heading: Heading): void;
    setMotion(overrides?: MotionOverrides): void;
    setCharacter(spec: CharacterSpec): void;
    /** Skin the current model with its 2D art, unless that is switched off. */
    private dress;
    /** Start skinning `model`, or `null` when skins are off. Stale once `gen` is. */
    private skinFor;
    /** Resize the canvas, in CSS pixels. The SVG fallback keeps its mount size. */
    resize(size: number): void;
    /** Stop the loop, free GPU resources and remove the canvas. */
    destroy(): void;
    /**
     * Take down whichever renderer is up. State is cleared before anything that
     * can call back (`onEnd`), so a callback finds the actor already empty.
     */
    private release;
}
