import type { Scene } from './director.js';
export interface SceneCast {
    a: string;
    b?: string;
}
export declare function greeting(cast: SceneCast, o?: {
    line?: string;
    reply?: string;
}): Scene;
export declare function quiz(cast: SceneCast, o?: {
    question?: string;
    answer?: string;
    seconds?: number;
}): Scene;
export declare function story(cast: SceneCast, o?: {
    lines?: readonly string[];
}): Scene;
export declare function lessonComplete(cast: SceneCast, o?: {
    line?: string;
    reply?: string;
}): Scene;
export declare function goodnight(cast: SceneCast, o?: {
    line?: string;
    reply?: string;
}): Scene;
export declare const SCENES: {
    greeting: typeof greeting;
    quiz: typeof quiz;
    story: typeof story;
    lessonComplete: typeof lessonComplete;
    goodnight: typeof goodnight;
};
