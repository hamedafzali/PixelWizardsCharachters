/**
 * What an AI may ask for, in one table. Validation ({@link parseCommand}), the
 * cue words and the tool definitions are all made from it.
 */
import { type EmotionName, type Gesture, type Heading } from '../types.js';
import { type ReactionName, type ReactionSize, type StateName } from '../clips.js';
export type Command = {
    do: 'say';
    text: string;
    who?: string;
} | {
    do: 'state';
    state: StateName | 'idle';
    who?: string;
} | {
    do: 'react';
    reaction: ReactionName;
    size?: ReactionSize;
    who?: string;
} | {
    do: 'gesture';
    gesture: Gesture;
    who?: string;
} | {
    do: 'emote';
    emotion: EmotionName;
    intensity?: number;
    who?: string;
} | {
    do: 'look';
    at: string;
    who?: string;
} | {
    do: 'turnTo';
    heading: Heading;
    who?: string;
} | {
    do: 'effect';
    effect: string;
    who?: string;
} | {
    do: 'wait';
    seconds: number;
} | {
    do: 'scene';
    name: string;
} | {
    do: 'stop';
};
export type Verb = Command['do'];
/** The names each enumerated field may take. */
export interface Vocabulary {
    who: readonly string[];
    state: readonly string[];
    reaction: readonly string[];
    size: readonly string[];
    gesture: readonly string[];
    emotion: readonly string[];
    at: readonly string[];
    heading: readonly string[];
    effect: readonly string[];
    scene: readonly string[];
}
/** Every name the library has, before the app's limits. */
export declare const ALL: {
    readonly state: readonly string[];
    readonly reaction: readonly string[];
    readonly size: readonly string[];
    readonly gesture: readonly string[];
    readonly emotion: readonly string[];
    readonly heading: readonly string[];
};
export interface Field {
    name: string;
    type: 'string' | 'number';
    /** the {@link Vocabulary} list it must come from */
    from?: keyof Vocabulary;
    optional?: boolean;
    about: string;
}
export interface VerbSpec {
    about: string;
    fields: readonly Field[];
}
export declare const COMMANDS: Record<Verb, VerbSpec>;
export declare const VERBS: Verb[];
export type Parsed = {
    ok: true;
    command: Command;
} | {
    ok: false;
    reason: string;
};
/** A short, printable form of something untrusted, for a reason. */
export declare function quote(v: unknown): string;
/** An own property, and never one from a prototype. */
export declare function own(o: object, key: string): unknown;
export interface ParseRules {
    verbs: ReadonlySet<string>;
    vocabulary: Vocabulary;
    /** longest `text` accepted, cues included */
    maxText: number;
    maxWait: number;
}
/**
 * A command from untrusted JSON: a fresh object holding only known fields with
 * known values, or the reason there is none. `null` counts as left out, which
 * is how strict tool schemas send an optional field.
 */
export declare function parseCommand(input: unknown, rules: ParseRules): Parsed;
/**
 * What the words inside `[[...]]` ask for, as an unchecked command for
 * {@link parseCommand}; `{ speaker }` for `@name`; `null` for no cue word.
 */
export declare function cueCommand(body: string, v: Vocabulary): Record<string, unknown> | {
    speaker: string;
} | null;
