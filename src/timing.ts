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

import { inlineStylesBlocked } from './csp.js'

/** One key pose. All channels optional; omitted channels are identity. */
export interface Pose {
  /** translate X, art units */
  x?: number
  /** translate Y, art units (negative = up) */
  y?: number
  /** in-plane rotation, degrees */
  rot?: number
  /** out-of-plane spin, degrees (a `rotateY` flip) */
  rotY?: number
  /** horizontal scale, 1 = identity */
  sx?: number
  /** vertical scale, 1 = identity */
  sy?: number
  /**
   * 3D only: pitch in degrees, + tips the top toward the viewer. The SVG has no
   * depth to show it in, so {@link poseToTransform} ignores it.
   */
  rotX?: number
  /** 3D only: translate toward the viewer, art units; ignored by {@link poseToTransform} */
  z?: number
}

/** An action described as key poses plus how hard to load up and land. */
export interface TimedAction {
  /** total duration in seconds, including anticipation and settle */
  dur: number
  /** the action's key poses, spread evenly across the action window */
  poses: Pose[]
  /** anticipation strength 0..1 (0 disables it), default 0.8 */
  anticipation?: number
  /** settle/overshoot strength 0..1 (0 disables it), default 0.8 */
  settle?: number
  /** fraction of `dur` spent anticipating, default 0.18 */
  antTime?: number
  /** fraction of `dur` spent settling, default 0.26 */
  settleTime?: number
  /** CSS timing function for the whole rule, default `ease-in-out` */
  ease?: string
}

const round = (n: number): number => Math.round(n * 1000) / 1000

/** Serialise a pose to a CSS `transform` value. */
export function poseToTransform(p: Pose): string {
  const { x = 0, y = 0, rot = 0, rotY = 0, sx = 1, sy = 1 } = p
  const parts: string[] = []
  if (x || y) parts.push(`translate(${round(x)}px,${round(y)}px)`)
  if (rot) parts.push(`rotate(${round(rot)}deg)`)
  if (rotY) parts.push(`rotateY(${round(rotY)}deg)`)
  if (sx !== 1 || sy !== 1) parts.push(`scale(${round(sx)},${round(sy)})`)
  return parts.length > 0 ? parts.join(' ') : 'none'
}

/**
 * Combine contributions from independent sources onto one element: offsets and
 * angles add, scales multiply. Without this, posture and idle breathing both
 * want `lyr-torso`'s `transform` and the last writer silently wins.
 */
export function composePoses(poses: Iterable<Pose>): Pose {
  const out: Required<Pose> = { x: 0, y: 0, rot: 0, rotY: 0, sx: 1, sy: 1, rotX: 0, z: 0 }
  for (const p of poses) {
    out.x += p.x ?? 0
    out.y += p.y ?? 0
    out.rot += p.rot ?? 0
    out.rotY += p.rotY ?? 0
    out.sx *= p.sx ?? 1
    out.sy *= p.sy ?? 1
    out.rotX += p.rotX ?? 0
    out.z += p.z ?? 0
  }
  return out
}

/** How long a stopped gesture takes to ease to rest, ms. @internal */
export const STOP_EASE = 200

/** A part of the way from rest to `p`: what is left of a pose being eased out. @internal */
export function fadePose(p: Pose, w: number): Pose {
  return {
    x: (p.x ?? 0) * w, y: (p.y ?? 0) * w, z: (p.z ?? 0) * w,
    rot: (p.rot ?? 0) * w, rotX: (p.rotX ?? 0) * w, rotY: (p.rotY ?? 0) * w,
    sx: 1 + ((p.sx ?? 1) - 1) * w, sy: 1 + ((p.sy ?? 1) - 1) * w,
  }
}

/** Call every one of `ends`, even past one that throws, until `gone()`. @internal */
export function reportAll<T>(ends: ((how: T) => void)[], how: T, gone: () => boolean): void {
  for (let i = 0; i < ends.length && !gone(); i++) {
    let ok = false
    try {
      ends[i]!(how)
      ok = true
    } finally {
      // The throw still reaches the caller, once the others have been told.
      if (!ok) reportAll(ends.slice(i + 1), how, gone)
    }
  }
}

/** Weighted magnitude — how "big" a pose is, so we can find the action's peak. */
function magnitude(p: Pose): number {
  return (
    Math.abs(p.x ?? 0) +
    Math.abs(p.y ?? 0) +
    Math.abs(p.rot ?? 0) * 0.6 +
    Math.abs(p.rotY ?? 0) * 0.25 +
    Math.abs((p.sx ?? 1) - 1) * 40 +
    Math.abs((p.sy ?? 1) - 1) * 40 +
    Math.abs(p.rotX ?? 0) * 0.6 +
    Math.abs(p.z ?? 0)
  )
}

/** The most extreme pose in the action — what the anticipation loads against. */
function peakOf(poses: Pose[]): Pose {
  let best = poses[0] ?? {}
  let bestMag = -1
  for (const p of poses) {
    const m = magnitude(p)
    if (m > bestMag) {
      bestMag = m
      best = p
    }
  }
  return best
}

/** Counter-move, capped so a 360° spin doesn't wind up a full half-turn. */
function counter(v: number, ratio: number, cap: number, k: number): number {
  const c = Math.min(Math.abs(v) * ratio, cap) * k
  return v > 0 ? -c : v < 0 ? c : 0
}

/**
 * Derive the anticipation pose from the action's peak: move against it, and
 * always load downward with a squash — anticipation is a wind-up, so it
 * compresses regardless of which way the action goes.
 */
function anticipationPose(peak: Pose, k: number): Pose {
  const up = Math.max(0, -(peak.y ?? 0))
  return {
    x: counter(peak.x ?? 0, 0.16, 6, k),
    y: (up * 0.14 + 2.4) * k,
    rot: counter(peak.rot ?? 0, 0.18, 10, k),
    rotY: counter(peak.rotY ?? 0, 0.1, 12, k),
    sx: 1 + 0.1 * k,
    sy: 1 - 0.13 * k,
    rotX: counter(peak.rotX ?? 0, 0.18, 10, k),
    z: counter(peak.z ?? 0, 0.16, 6, k),
  }
}

/**
 * The landing: impact squash → rebound stretch → diminishing counter → rest.
 * Returned as `[localT 0..1, pose]` within the settle window.
 */
function settleBeats(k: number): Array<[number, Pose]> {
  return [
    [0, { y: 2 * k, sx: 1 + 0.13 * k, sy: 1 - 0.16 * k }],
    [0.42, { y: -1.6 * k, sx: 1 - 0.07 * k, sy: 1 + 0.09 * k }],
    [0.74, { sx: 1 + 0.03 * k, sy: 1 - 0.04 * k }],
    [1, {}],
  ]
}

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
export function actionStops(a: TimedAction): Array<[number, Pose]> {
  const ant = Math.max(0, Math.min(1, a.anticipation ?? 0.8))
  const set = Math.max(0, Math.min(1, a.settle ?? 0.8))
  const antT = ant > 0 ? (a.antTime ?? 0.18) : 0
  const setT = set > 0 ? (a.settleTime ?? 0.26) : 0
  const actStart = antT
  const actEnd = 1 - setT

  const stops = new Map<number, Pose>()
  stops.set(0, {})
  if (ant > 0) stops.set(antT, anticipationPose(peakOf(a.poses), ant))

  const n = a.poses.length
  a.poses.forEach((p, i) => {
    // Strictly inside (actStart, actEnd): headroom at both ends so no pose
    // lands on — and silently replaces — the anticipation stop or the settle's
    // first beat. Every authored pose survives compilation.
    const t = n === 0 ? actEnd : actStart + (actEnd - actStart) * ((i + 1) / (n + 1))
    stops.set(t, p)
  })

  if (set > 0) {
    for (const [local, pose] of settleBeats(set)) stops.set(actEnd + setT * local, pose)
  }
  stops.set(1, stops.get(1) ?? {})

  return [...stops.entries()].sort((l, r) => l[0] - r[0])
}

/**
 * Compile a {@link TimedAction} into a `@keyframes` rule body plus the
 * `animation` shorthand that plays it once.
 */
export function buildAction(name: string, a: TimedAction): { css: string; animation: string } {
  // A stop at or near rest sits on the transform already there, so a gesture
  // leaves the posture and comes back to it (settle included) instead of
  // dropping it for a few frames. The other stops replace it, as authored.
  const body = actionStops(a)
    .map(([t, p]) => {
      const nearRest = Math.abs(p.rot ?? 0) <= 10 && Math.abs(p.x ?? 0) <= 2 && Math.abs(p.y ?? 0) <= 2
      return `${round(t * 100)}%{transform:${poseToTransform(p)}${nearRest ? ';animation-composition:add' : ''}}`
    })
    .join('')

  return {
    css: `@keyframes ${name}{${body}}`,
    animation: `${name} ${round(a.dur)}s ${a.ease ?? 'ease-in-out'} 1`,
  }
}

/** Where a `<style>` has to live to reach an element: its document, or the shadow root it is in. */
export type StyleRoot = Document | ShadowRoot

/**
 * The {@link StyleRoot} for `node`. Each document has its own stylesheets, and
 * a shadow root sees none of its document's — `@keyframes` included — so rules
 * are injected, and their injection remembered, per root. A node not attached
 * anywhere yet falls back to its own document.
 */
export function styleRootOf(node: Node): StyleRoot {
  const root = node.getRootNode()
  // nodeType, not instanceof: an iframe's Document is another realm's class.
  if (root.nodeType === 9) return root as Document
  if (root.nodeType === 11 && 'host' in root) return root as ShadowRoot
  return node.ownerDocument as Document
}

/** The constructed sheets standing in for `<style>` elements a policy would refuse. */
const adopted = new WeakMap<HTMLStyleElement, CSSStyleSheet>()

/** Whether the rules {@link appendStyle} added are still in `root`. */
export function styleLive(root: StyleRoot, style: HTMLStyleElement): boolean {
  const sheet = adopted.get(style)
  return sheet ? root.adoptedStyleSheets.includes(sheet) : style.getRootNode() === root
}

/**
 * A `<style>` appended to `root`: a document's head, or the shadow root itself.
 * Under a policy that refuses inline styles, a constructed stylesheet is adopted
 * instead and the returned element is only the handle {@link styleLive} takes.
 */
export function appendStyle(root: StyleRoot, css: string, attr: string, value = ''): HTMLStyleElement {
  const isDoc = root.nodeType === 9
  const doc = (isDoc ? root : root.ownerDocument) as Document
  const style = doc.createElement('style')
  style.setAttribute(attr, value)
  style.textContent = css
  const Sheet = doc.defaultView?.CSSStyleSheet
  if (Sheet && root.adoptedStyleSheets && inlineStylesBlocked(doc)) {
    const sheet = new Sheet()
    sheet.replaceSync(css)
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
    adopted.set(style, sheet)
    return style
  }
  ;(isDoc ? (doc.head ?? doc.documentElement) : root).appendChild(style)
  return style
}

/**
 * Compile-and-inject, memoised by rule name per {@link StyleRoot}. Actions are
 * static per gesture, so the first play in a root pays the cost and every
 * later one is a class-free `style.animation` assignment. A rule whose
 * `<style>` was removed from the root (HMR, a head reset) is injected again.
 */
const injected = new WeakMap<StyleRoot, Map<string, { animation: string; style: HTMLStyleElement }>>()

/** `buildAction(name, a)`, injected into `root` as a `<style>` once per `name`; returns the `animation` shorthand to assign. */
export function ensureAction(root: StyleRoot, name: string, a: TimedAction): string {
  let names = injected.get(root)
  if (!names) injected.set(root, (names = new Map()))
  const hit = names.get(name)
  if (hit && styleLive(root, hit.style)) return hit.animation
  const { css, animation } = buildAction(name, a)
  names.set(name, { animation, style: appendStyle(root, css, 'data-pixel-wizards-action', name) })
  return animation
}
