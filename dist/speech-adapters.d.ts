import { type VisemeOptions } from './visemes.js';
import type { VisemeCue } from './speech.js';
/** One timed word, in seconds, as most recognisers and TTS services report them. */
export interface WordTiming {
    word: string;
    start: number;
    end: number;
}
/** Word timings: each word's letters are spread evenly over it, and the mouth rests after it. */
export declare function cuesFromWords(words: readonly WordTiming[], options?: VisemeOptions): VisemeCue[];
/**
 * ElevenLabs `…/with-timestamps` `alignment`.
 * https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps
 */
export declare function cuesFromCharacters(alignment: {
    characters: readonly string[];
    character_start_times_seconds: readonly number[];
    character_end_times_seconds: readonly number[];
}, options?: VisemeOptions): VisemeCue[];
/** Azure Speech `visemeReceived` events; `audioOffset` is in 100 ns ticks. */
export declare function cuesFromAzure(events: readonly {
    audioOffset: number;
    visemeId: number;
}[], options?: VisemeOptions): VisemeCue[];
/**
 * Amazon Polly speech marks: the line-delimited JSON it returns, or the parsed
 * objects. Only `viseme` marks are read; `time` is in ms.
 * https://docs.aws.amazon.com/polly/latest/dg/output.html
 */
export declare function cuesFromPolly(marks: string | readonly {
    time: number;
    type: string;
    value: string;
}[], options?: VisemeOptions): VisemeCue[];
