/**
 * Cartoon effects over an actor: hearts, stars, confetti, sleep Zzz, tears and
 * soft fire. A separate entry (`…/effects`), so an app that never imports it
 * carries none of it.
 *
 * One drawing serves both renderers: a small SVG layer laid over the actor's
 * box, placed from where the actor says its mouth, eyes and crown are. It
 * therefore needs no GPU resources and carries on over the SVG stand-in when a
 * 3D context is lost.
 *
 * Fire always travels sideways across the screen, never toward the viewer, and
 * nothing here flashes: every repeating change is 2.5 Hz or slower.
 */
import type { ActPose, FaceMark } from './types.js';
export type EffectName = 'hearts' | 'stars' | 'confetti' | 'zzz' | 'tears' | 'fire';
/** A point in the actor's 200×200 art space. */
export interface Point {
    x: number;
    y: number;
}
/** What a renderer tells an effect about itself; see `ActorRig.effectAnchors`. */
export interface EffectAnchors {
    /** the actor's host element */
    host: HTMLElement;
    /** where the 200×200 art box is on screen, in viewport pixels */
    box: {
        left: number;
        top: number;
        size: number;
    };
    mouth: Point;
    /** where this character breathes fire from, when its art says so */
    fire?: Point;
    eyes: [Point, Point];
    /** just above the head */
    crown: Point;
    /** the way fire and the like should travel across the screen: -1 left, 1 right */
    side: -1 | 1;
    /** turned away from the viewer */
    away: boolean;
    /** nothing is being drawn for the moment */
    hidden: boolean;
    reducedMotion: boolean;
    /** hide the emotion's own mark while an effect draws the same thing */
    muteMark?(mark: FaceMark, on: boolean): void;
    /**
     * Lay a pose over the drawing, or `null` to take it off. A custom target may
     * leave it out. While a line is being spoken, speech keeps the mouth.
     *
     * @internal
     */
    act?(pose: ActPose | null): void;
}
/** Anything an effect can play on: `ActorRig` and `ThreeActor` both are. */
export interface EffectTarget {
    readonly paused: boolean;
    /** `null` when the actor is not mounted */
    effectAnchors(): EffectAnchors | null;
}
export interface EffectOptions {
    /** seconds; `Infinity` runs until `stop()`. Default: see {@link EFFECTS} */
    duration?: number;
    /** same seed, same picture at the same time; default 1 */
    seed?: number;
}
/**
 * `done` it ran its length, `stopped` by `stop()`, `interrupted` by the same
 * effect starting again, `destroyed` the actor went away, `skipped` it never
 * drew (not mounted, or left out under reduced motion).
 */
export type EffectEnd = 'done' | 'stopped' | 'interrupted' | 'destroyed' | 'skipped';
export interface EffectHandle {
    stop(): void;
    readonly done: Promise<EffectEnd>;
}
export interface Particle {
    /** SVG path data about the particle's own centre */
    d: string;
    fill: string;
    stroke: string;
    x: number;
    y: number;
    scale: number;
    /** degrees */
    rot: number;
    opacity: number;
}
export interface EffectDef {
    duration: number;
    /** under reduced motion: a still picture at this time, or nothing */
    still: number | null;
    /** the emotion mark this stands in for while it plays */
    mark?: FaceMark;
    draw(t: number, a: EffectAnchors, random: (i: number, k: number) => number, end: number): Particle[];
    /** what the character does meanwhile; left out under reduced motion */
    act?(t: number, end: number): ActPose;
}
export declare const EFFECTS: Record<EffectName, EffectDef>;
export declare const EFFECT_NAMES: EffectName[];
/** The particles of `name` at `t` seconds: the whole drawing, as data. */
export declare function sampleEffect(name: EffectName, t: number, anchors: EffectAnchors, opts?: EffectOptions): Particle[];
/**
 * Play an effect on a mounted actor. Starting one that is already running on the
 * same actor replaces it. It holds while the actor is paused, ends when the
 * actor is destroyed, and under reduced motion is a still picture or nothing.
 */
export declare function effect(target: EffectTarget, name: EffectName, opts?: EffectOptions): EffectHandle;
//# sourceMappingURL=effects.d.ts.map