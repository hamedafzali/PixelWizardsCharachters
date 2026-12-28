/**
 * Runs an AI's commands on a cast of characters, one {@link Performer} each,
 * inside the limits the app sets, and says how each one ended.
 *
 * Two rules hold the edge with `Performer`: only names from the library's own
 * lists reach it, and nothing of the app's runs inside one of its callbacks.
 */
import { Performer, type Performable } from '../perform.js';
import { type EmotionName, type Gesture, type Heading } from '../types.js';
import { type EffectAnchors } from '../effects.js';
import { type WordTiming } from '../speech-adapters.js';
import type { SpeakOptions, SpeechHandle, VisemeCue } from '../speech.js';
import type { ReactionName, StateName } from '../clips.js';
import { type Command, type Verb, type Vocabulary } from './commands.js';
import { type ToolFormat, type ToolFormats, type ToolOptions } from './tools.js';
/** What a character must be able to do: an `ActorRig` or a `ThreeActor`. */
export interface DirectedActor extends Performable {
    speak(input: string | readonly VisemeCue[], options?: SpeakOptions): SpeechHandle;
    /** `ActorRig` says here which gestures this body cannot show */
    planFor?(g: Gesture): unknown;
    /** `ActorRig` and `ThreeActor` have it: the library's effects can play on them */
    effectAnchors?(): EffectAnchors | null;
    /** `ActorRig` and `ThreeActor` have it; only the 3D body visibly turns */
    turnTo?(heading: Heading): void;
    readonly heading?: Heading;
}
/** The effects layer, as far as a director needs it. */
export interface Effects {
    readonly names: readonly string[];
    play(name: string): {
        stop(): void;
        readonly done: Promise<string>;
    };
}
export interface CastMember {
    actor: DirectedActor;
    /** yours, if you already have one; otherwise one is made and destroyed with the director */
    performer?: Performer;
    /**
     * What `effect` plays. Left out, an `ActorRig` or `ThreeActor` gets the
     * library's own; `false` gives this character none.
     */
    effects?: Effects | false;
    /** left-to-right position on screen, for characters looking at each other; default: cast order */
    place?: number;
    /** a line about the character for the model, such as "a small patient elephant" */
    about?: string;
    /**
     * Called with each piece of speech just before the mouth moves. Start your
     * own voice for it and return its clock. Without it the mouth is timed by letters.
     */
    voice?(text: string): Voiced | undefined | Promise<Voiced | undefined>;
    /**
     * Your voice reports word timings: give `voice` a whole line at a time, so
     * that a cue in mid-sentence does not cut the audio. It is cut only at a
     * `wait` or a change of speaker, and in a live line at the end of a sentence.
     */
    wholeLine?: boolean;
}
/** What `voice` returns: the clock of your audio and, if your service has them, its word timings. */
export type Voiced = SpeakOptions & {
    words?: readonly WordTiming[];
};
export interface Limits {
    commands?: readonly Verb[];
    states?: readonly (StateName | 'idle')[];
    reactions?: readonly ReactionName[];
    gestures?: readonly Gesture[];
    emotions?: readonly EmotionName[];
    effects?: readonly string[];
    /** commands and cues from the model per window; default 60 per 10 s. `stop` is free. */
    rate?: {
        max: number;
        seconds: number;
    };
    /** characters in one `say`; default 400 */
    maxSpeech?: number;
    /** characters spoken from one live line; default 2000 */
    maxStream?: number;
    /** lines waiting to be spoken; default 8 */
    maxQueue?: number;
    /** seconds one `wait` may last; default 10 */
    maxWait?: number;
}
export type Status = 'done' | 'interrupted' | 'dropped' | 'rejected';
export interface Result {
    status: Status;
    /** the command; absent when it could not be read */
    do?: Verb;
    who?: string;
    reason?: string;
}
/** A command, or scenes `seq` one after another, or `all` together. */
export type Scene = 
/** `keep`: leave the face or gaze this step sets when the scene is over */
(Command & {
    keep?: boolean;
}) | {
    seq: readonly Scene[];
} | {
    all: readonly Scene[];
};
export interface SceneResult extends Result {
    /** the steps that did not end `done` */
    problems: Result[];
}
export interface SceneHandle {
    stop(): void;
    readonly done: Promise<SceneResult>;
}
export interface LiveLine {
    /** Add streamed text. Returns the clean text it completes, ready to show. */
    push(chunk: string): string;
    /** No more text. Returns what was being held back. */
    end(): string;
    /** All the clean text so far. */
    readonly text: string;
    /** Stop speaking this line. */
    stop(): void;
    /** how the whole line ended; never rejects */
    readonly done: Promise<Result>;
}
export interface Description {
    characters: {
        id: string;
        about?: string;
        state: StateName | 'idle';
        emotion: EmotionName;
        speaking: boolean;
        /** gestures this body cannot show */
        cannot?: string[];
    }[];
    paused: boolean;
    linesWaiting: number;
    can: Record<string, readonly string[]>;
    recent: Result[];
}
export interface DirectorOptions {
    /** by the name the model uses; the first is the default */
    cast: Record<string, CastMember>;
    limits?: Limits;
    /** extra things to look at, as gaze values (-1..1) */
    targets?: Record<string, {
        x: number;
        y: number;
    }>;
    /** scenes a model may start by name */
    scenes?: Record<string, Scene>;
    /** every result as it happens, cues and scene steps included */
    onResult?(result: Result): void;
    /** milliseconds, for the rate limit; default `Date.now` */
    now?(): number;
}
export declare class Director {
    private members;
    private targets;
    private scenes;
    private rules;
    private opts;
    private max;
    private lines;
    private current;
    private tasks;
    private running;
    private timers;
    private resumers;
    private stamps;
    private recent;
    private held;
    /** a scene started by the `scene` command is playing */
    private telling;
    private halting;
    private dead;
    constructor(opts: DirectorOptions);
    get paused(): boolean;
    /** The tools to hand a model, in its provider's shape. */
    tools<F extends ToolFormat = 'json-schema'>(format?: F, opts?: ToolOptions): ToolFormats[F];
    /** The names commands may use here. */
    get vocabulary(): Readonly<Vocabulary>;
    /** The commands the app allows. */
    get verbs(): Verb[];
    get cast(): {
        id: string;
        about?: string;
    }[];
    /** Run one command from the model. Resolves when it has ended; never rejects. */
    run(command: unknown): Promise<Result>;
    /** Run a tool call: `name` as defined by {@link tools}, `args` as an object or a JSON string. */
    callTool(name: unknown, args: unknown): Promise<Result>;
    /** Speak text that is still being written, acting on its cues. */
    live(options?: {
        who?: string;
    }): LiveLine;
    /** Run a scene written by the app. Its steps obey the allow lists but not the rate limit. */
    play(scene: Scene): SceneHandle;
    /** Freeze the whole stage: characters, speech, waits and scenes. Pause your own audio too. */
    pause(): void;
    resume(): void;
    /**
     * Cancel every scene, line, wait and effect, and bring every character to
     * rest: speech and movement end, the face and gaze go back to neutral.
     */
    stop(): void;
    /** The state of the stage and what can be asked of it, small enough for a prompt. */
    describe(): Description;
    destroy(): void;
    private get first();
    private spend;
    private note;
    private task;
    private refused;
    private start;
    /** `c` has been through {@link parseCommand}. */
    private execute;
    /** `settle`, with a limit on how long a character may take to report back. */
    private watched;
    /** Keep the face that was asked for over the speaking state's own. */
    private reface;
    /** Change the face or the gaze, noting what a scene will have to give back. */
    private wear;
    private turnBody;
    /** Undo what a scene changed, unless something after it has changed it again. */
    private giveBack;
    private look;
    /** One cue of a line: a change of speaker, or a command queued where it stood. */
    private cue;
    private say;
    private newLine;
    private enqueue;
    /** Take a cancelled line out, wherever it is. */
    private drop;
    private finish;
    /** The speaking state ends, unless the same character has more to say. */
    private quiet;
    private pump;
    /**
     * The next stretch of a line that can be spoken in one breath, with the cues
     * inside it, taken off the line. `'more'` if its end has not arrived, and
     * nothing if the line starts with something that is not speech.
     */
    private whole;
    /** Fire a whole line's cues as its audio reaches them. */
    private follow;
    private utter;
    private after;
    private arm;
}
