/**
 * Timing & spacing — the animation-principles layer.
 *
 * Every action the rig plays is described as a list of key {@link Pose}s. This
 * module compiles that into a CSS `@keyframes` rule and, in the process, adds
 * the two principles a raw pose list is missing:
 *
 *   1. **Anticipation** — a brief counter-move + load-up squash before the
 *      action, derived from the action's own peak pose (lean back before you
 *      lunge, crouch before you jump).
 *   2. **Squash & stretch on the settle** — an impact squash, a rebound
 *      stretch, a diminishing counter, then rest.
 *
 * Both are *derived*, not authored, so a new gesture gets them for free: it
 * only declares what it does, never how it loads up or lands.
 */
/** One key pose. All channels optional; omitted channels are identity. */
export interface Pose {
    /** translate X, art units */
    x?: number;
    /** translate Y, art units (negative = up) */
    y?: number;
    /** in-plane rotation, degrees */
    rot?: number;
    /** out-of-plane spin, degrees (a `rotateY` flip) */
    rotY?: number;
    /** horizontal scale, 1 = identity */
    sx?: number;
    /** vertical scale, 1 = identity */
    sy?: number;
    /**
     * 3D only: pitch in degrees, + tips the top toward the viewer. The SVG has no
     * depth to show it in, so {@link poseToTransform} ignores it.
     */
    rotX?: number;
    /** 3D only: translate toward the viewer, art units; ignored by {@link poseToTransform} */
    z?: number;
}
/** An action described as key poses plus how hard to load up and land. */
export interface TimedAction {
    /** total duration in seconds, including anticipation and settle */
    dur: number;
    /** the action's key poses, spread evenly across the action window */
    poses: Pose[];
    /** anticipation strength 0..1 (0 disables it), default 0.8 */
    anticipation?: number;
    /** settle/overshoot strength 0..1 (0 disables it), default 0.8 */
    settle?: number;
    /** fraction of `dur` spent anticipating, default 0.18 */
    antTime?: number;
    /** fraction of `dur` spent settling, default 0.26 */
    settleTime?: number;
    /** CSS timing function for the whole rule, default `ease-in-out` */
    ease?: string;
}
/** Serialise a pose to a CSS `transform` value. */
export declare function poseToTransform(p: Pose): string;
/**
 * Combine contributions from independent sources onto one element: offsets and
 * angles add, scales multiply. Without this, posture and idle breathing both
 * want `lyr-torso`'s `transform` and the last writer silently wins.
 */
export declare function composePoses(poses: Iterable<Pose>): Pose;
/** How long a stopped gesture takes to ease to rest, ms. @internal */
export declare const STOP_EASE = 200;
/** A part of the way from rest to `p`: what is left of a pose being eased out. @internal */
export declare function fadePose(p: Pose, w: number): Pose;
/** Call every one of `ends`, even past one that throws, until `gone()`. @internal */
export declare function reportAll<T>(ends: ((how: T) => void)[], how: T, gone: () => boolean): void;
/**
 * The compiled keyframe table: `[t, pose]` pairs sorted by `t ∈ [0,1]`, where
 * `t` is a fraction of the action's total `dur`.
 *
 * This is the *whole* action — the authored poses plus the derived anticipation
 * and settle beats — and it is the single source of truth for what an action
 * does. {@link buildAction} serialises it to CSS; `sampleAction` evaluates it
 * at a moment. Neither re-derives it, so the two cannot disagree about what a
 * gesture is, only about how they interpolate between stops.
 *
 * Exported because "what does this action look like at t?" is a question the
 * preview tooling has to answer without a browser to run the animation.
 */
export declare function actionStops(a: TimedAction): Array<[number, Pose]>;
/**
 * Compile a {@link TimedAction} into a `@keyframes` rule body plus the
 * `animation` shorthand that plays it once.
 */
export declare function buildAction(name: string, a: TimedAction): {
    css: string;
    animation: string;
};
/** Where a `<style>` has to live to reach an element: its document, or the shadow root it is in. */
export type StyleRoot = Document | ShadowRoot;
/**
 * The {@link StyleRoot} for `node`. Each document has its own stylesheets, and
 * a shadow root sees none of its document's — `@keyframes` included — so rules
 * are injected, and their injection remembered, per root. A node not attached
 * anywhere yet falls back to its own document.
 */
export declare function styleRootOf(node: Node): StyleRoot;
/** Whether the rules {@link appendStyle} added are still in `root`. */
export declare function styleLive(root: StyleRoot, style: HTMLStyleElement): boolean;
/**
 * A `<style>` appended to `root`: a document's head, or the shadow root itself.
 * Under a policy that refuses inline styles, a constructed stylesheet is adopted
 * instead and the returned element is only the handle {@link styleLive} takes.
 */
export declare function appendStyle(root: StyleRoot, css: string, attr: string, value?: string): HTMLStyleElement;
/** `buildAction(name, a)`, injected into `root` as a `<style>` once per `name`; returns the `animation` shorthand to assign. */
export declare function ensureAction(root: StyleRoot, name: string, a: TimedAction): string;
//# sourceMappingURL=timing.d.ts.map