/**
 * Speech on a clock. The mouth shape is looked up from the current time of
 * whatever is producing the sound, not advanced by a timer chain, so it cannot
 * drift: a late tick shows the right shape for now rather than the next one.
 *
 * Shared by `ActorRig` and `ActorModel`.
 */
import type { VisemeName } from './types.js';
/** One mouth shape, starting `t` seconds into the audio. */
export interface VisemeCue {
    t: number;
    viseme: VisemeName;
    /** extra jaw opening, 0..1; default 0 */
    open?: number;
}
/** What an `<audio>` or `<video>` element offers; any object shaped like it will do. */
export interface MediaClock {
    readonly currentTime: number;
    readonly duration?: number;
    readonly paused?: boolean;
    readonly ended?: boolean;
    addEventListener?(type: string, listener: () => void): void;
    removeEventListener?(type: string, listener: () => void): void;
}
/** A Web Audio source: pass the context and the `when` given to `source.start(when)`. */
export interface ContextClock {
    context: {
        readonly currentTime: number;
        readonly state?: string;
        readonly outputLatency?: number;
    };
    startTime: number;
}
/**
 * How speech ended: `done` it reached the end, `stopped` by `stop()`, `destroy()`
 * or an audio error, `interrupted` by another `speak()` or by `ThreeActor`
 * changing renderer (a WebGL context lost or restored, a second `mount()`).
 */
export type SpeechEnd = 'done' | 'stopped' | 'interrupted';
export interface SpeakOptions {
    /** follow this element or AudioContext instead of the wall clock; you start and stop the sound */
    audio?: MediaClock | ContextClock;
    /** ms per letter when `speak` gets text and the audio's duration is unknown; default 85 */
    perViseme?: number;
    /**
     * Seconds of speech. Ends the speech when a clock reaches it (a Web Audio
     * buffer's `duration`), and spreads text across it.
     */
    duration?: number;
    /** text becomes all eleven shapes; a renderer sets this from the character's `mouths` */
    mouths?: 'full';
    onEnd?: (how: SpeechEnd) => void;
}
export interface SpeechHandle {
    stop(): void;
    /** resolves once, however the speech ends; never rejects */
    readonly done: Promise<SpeechEnd>;
}
/**
 * The arguments of a renderer's `speak()`, made safe: a driver's missing field
 * or a `null` option is something to tolerate there, though {@link SpeechTrack}
 * itself names it as an error.
 *
 * @internal
 */
export declare function speakArgs(input: string | readonly VisemeCue[], options: number | SpeakOptions | null): [string | readonly VisemeCue[], SpeakOptions];
/**
 * The handle of speech that never started: a destroyed renderer, or none
 * mounted yet. `onEnd` is not called, and `done` waits for a later task, so
 * that a chain which speaks again however the last line ended neither
 * overflows the stack nor starves the page.
 *
 * @internal
 */
export declare function unspoken(): SpeechHandle;
export declare class SpeechTrack implements SpeechHandle {
    private opts;
    private show;
    readonly done: Promise<SpeechEnd>;
    private resolve;
    private cues;
    /** text cues are evenly spaced and may be stretched over the audio */
    private fromText;
    private per;
    private elapsed;
    private shown;
    private over;
    /** how it is ending, while the closing shape is drawn */
    private closing;
    private held;
    /** an end the audio reported while held */
    private pending;
    /** set by {@link scheduleSpeech}: account for the time up to now */
    sync: (() => void) | null;
    private listeners;
    private cleanups;
    constructor(input: string | readonly VisemeCue[], opts: SpeakOptions, show: (viseme: VisemeName, mouthOpen: number) => void);
    get ended(): boolean;
    /** Run `fn` when the speech ends; for whoever scheduled the updates. */
    onCleanup(fn: () => void): void;
    /**
     * Freeze where it is: no new shapes and no natural end until
     * {@link release}. `stop()` and `end()` still work. With `audio`, the sound is
     * yours to pause; on release the mouth follows wherever it now is.
     */
    hold(): void;
    /** Carry on from where {@link hold} froze it. */
    release(): void;
    /** `dt` seconds have passed (used only without `audio`). */
    update(dt: number): void;
    stop(): void;
    /** End now, closing the mouth. */
    end(how: SpeechEnd): void;
}
/**
 * Tick a track from the browser: every animation frame, plus a slow timer so it
 * still ends in a hidden tab, where frames stop.
 */
export declare function scheduleSpeech(track: SpeechTrack): void;
