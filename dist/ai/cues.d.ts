/**
 * The inline cues of streaming text: `Hello [[wave]] there`.
 *
 * A character-by-character state machine, so the result cannot depend on where
 * the chunks of a stream were cut.
 */
/** Longest cue between its brackets; anything longer is ordinary text. */
export declare const MAX_CUE = 48;
export type CueToken = {
    type: 'text';
    text: string;
}
/** a finished `[[body]]`, not yet known to mean anything */
 | {
    type: 'cue';
    body: string;
}
/** something that was plainly meant as a cue and cannot be read; its brackets are removed */
 | {
    type: 'broken';
    body: string;
    why: 'unfinished cue' | 'cue too long';
};
export declare class CueParser {
    private mode;
    private body;
    private out;
    private text;
    /** the last character of clean text, so removing a cue leaves one space */
    private last;
    private skipSpace;
    /** The tokens this chunk completes. What could still become a cue is held. */
    push(chunk: string): CueToken[];
    /** The stream is over: let go of what was held. */
    end(): CueToken[];
    private read;
    private back;
    private broken;
    private emit;
    private flushText;
    private mark;
    private take;
}
