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

import type { ActPose, FaceMark } from './types.js'

export type EffectName = 'hearts' | 'stars' | 'confetti' | 'zzz' | 'tears' | 'fire'

/** A point in the actor's 200×200 art space. */
export interface Point {
  x: number
  y: number
}

/** What a renderer tells an effect about itself; see `ActorRig.effectAnchors`. */
export interface EffectAnchors {
  /** the actor's host element */
  host: HTMLElement
  /** where the 200×200 art box is on screen, in viewport pixels */
  box: { left: number; top: number; size: number }
  mouth: Point
  /** where this character breathes fire from, when its art says so */
  fire?: Point
  eyes: [Point, Point]
  /** just above the head */
  crown: Point
  /** the way fire and the like should travel across the screen: -1 left, 1 right */
  side: -1 | 1
  /** turned away from the viewer */
  away: boolean
  /** nothing is being drawn for the moment */
  hidden: boolean
  reducedMotion: boolean
  /** hide the emotion's own mark while an effect draws the same thing */
  muteMark?(mark: FaceMark, on: boolean): void
  /**
   * Lay a pose over the drawing, or `null` to take it off. A custom target may
   * leave it out. While a line is being spoken, speech keeps the mouth.
   *
   * @internal
   */
  act?(pose: ActPose | null): void
}

/** Anything an effect can play on: `ActorRig` and `ThreeActor` both are. */
export interface EffectTarget {
  readonly paused: boolean
  /** `null` when the actor is not mounted */
  effectAnchors(): EffectAnchors | null
}

export interface EffectOptions {
  /** seconds; `Infinity` runs until `stop()`. Default: see {@link EFFECTS} */
  duration?: number
  /** same seed, same picture at the same time; default 1 */
  seed?: number
}

/**
 * `done` it ran its length, `stopped` by `stop()`, `interrupted` by the same
 * effect starting again, `destroyed` the actor went away, `skipped` it never
 * drew (not mounted, or left out under reduced motion).
 */
export type EffectEnd = 'done' | 'stopped' | 'interrupted' | 'destroyed' | 'skipped'

export interface EffectHandle {
  stop(): void
  readonly done: Promise<EffectEnd>
}

export interface Particle {
  /** SVG path data about the particle's own centre */
  d: string
  fill: string
  stroke: string
  x: number
  y: number
  scale: number
  /** degrees */
  rot: number
  opacity: number
}

export interface EffectDef {
  duration: number
  /** under reduced motion: a still picture at this time, or nothing */
  still: number | null
  /** the emotion mark this stands in for while it plays */
  mark?: FaceMark
  draw(t: number, a: EffectAnchors, random: (i: number, k: number) => number, end: number): Particle[]
  /** what the character does meanwhile; left out under reduced motion */
  act?(t: number, end: number): ActPose
}

const HEART = 'M0 7C-9 1-10-5-6-8C-3-10-1-8 0-6C1-8 3-10 6-8C10-5 9 1 0 7Z'
const STAR = 'M0-10L2.8-3.6L9.5-3.1L4.4 1.4L5.9 8.1L0 4.5L-5.9 8.1L-4.4 1.4L-9.5-3.1L-2.8-3.6Z'
const BIT = 'M-4-2.5H4V2.5H-4Z'
const DOT = 'M-3 0A3 3 0 1 0 3 0A3 3 0 1 0-3 0Z'
const ZED = 'M-6-6H6V-3L-1 3.5H6V6H-6V3L1-3.5H-6Z'
const DROP = 'M0-8C3-3 5 0 5 3A5 5 0 0 1-5 3C-5 0-3-3 0-8Z'
/** A tongue of flame from its root at the origin, along +x. */
const FLAME = 'M0-2C9-4 15-15 28-13C27-9 31-8 40-12C37-6 39-3 49-2C41 1 40 4 46 9C37 8 37 12 40 16C29 12 23 16 15 11C9 8 6 4 0 3Z'
const PARTY = ['#ff5d73', '#ffc22e', '#35c46f', '#3da9fc', '#9d6bff', '#ff8a3d']

/** Seconds of breathing in before the flame, and of closing the mouth after it. */
const BREATH = 0.25

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)
const out = (v: number): number => 1 - (1 - v) * (1 - v)
/** Pops in over the first fifth of a life and fades over the last third. */
const pop = (u: number): number => out(clamp01(u / 0.2))
const fade = (u: number): number => clamp01((1 - u) / 0.35)

function part(d: string, fill: string, x: number, y: number, scale: number, rot = 0, opacity = 1,
  stroke = 'rgba(60,30,20,.45)'): Particle {
  return { d, fill, stroke, x, y, scale, rot, opacity }
}

export const EFFECTS: Record<EffectName, EffectDef> = {
  hearts: {
    duration: 2, still: 0.9,
    draw(t, a, rnd) {
      const list: Particle[] = []
      for (let i = 0; i < 6; i++) {
        const u = (t - i * 0.16) / 1.1
        if (u <= 0 || u >= 1) continue
        const lane = (i % 2 ? 1 : -1) * (22 + 34 * rnd(i, 0))
        list.push(part(HEART, i % 3 ? '#ff5d73' : '#ff8fab',
          a.crown.x + lane + 4 * Math.sin((t + i) * 3.5), a.crown.y + 30 - 56 * out(u),
          (1.05 + 0.5 * rnd(i, 1)) * pop(u), lane * 0.3, fade(u)))
      }
      return list
    },
  },
  stars: {
    duration: 1.4, still: 0.5, mark: 'sparkle',
    draw(t, a, rnd) {
      const list: Particle[] = []
      const cy = (a.crown.y + a.mouth.y) / 2
      for (let i = 0; i < 9; i++) {
        const u = (t - (i % 3) * 0.1) / 1.1
        if (u <= 0 || u >= 1) continue
        // the upper three quarters of a ring, so none lands on the chest
        const th = (-205 + (230 * (i + 0.35 * rnd(i, 0))) / 8) * (Math.PI / 180)
        const r = 40 + (30 + 14 * rnd(i, 1)) * out(u)
        list.push(part(STAR, i % 3 === 2 ? '#fff3a6' : '#ffc22e',
          a.mouth.x + r * Math.cos(th), cy + r * Math.sin(th),
          (0.55 + 0.5 * rnd(i, 2)) * pop(u), (i % 2 ? 1 : -1) * 70 * out(u), fade(u)))
      }
      return list
    },
  },
  confetti: {
    duration: 2.4, still: null,
    draw(t, a, rnd) {
      const list: Particle[] = []
      for (let i = 0; i < 34; i++) {
        const u = (t - 0.5 * rnd(i, 0)) / 1.85
        if (u <= 0 || u >= 1) continue
        const x = a.crown.x + (rnd(i, 1) - 0.5) * 190
        const y = a.crown.y - 40 - 20 * rnd(i, 2) + u * (120 + 70 * rnd(i, 3)) + u * u * 40
        list.push(part(i % 4 ? BIT : DOT, PARTY[i % PARTY.length]!,
          x + 9 * Math.sin(t * 4 + i), y, 1 + 0.5 * rnd(i, 4),
          (i % 2 ? 1 : -1) * (t * 150 + 90 * rnd(i, 5)), clamp01((1 - u) / 0.25), 'none'))
      }
      return list
    },
  },
  zzz: {
    duration: Infinity, still: 1.9, mark: 'zzz',
    draw(t, a, _rnd, end) {
      const list: Particle[] = []
      for (let i = 0; i < 3; i++) {
        const age = t - i * 0.8
        if (age <= 0) continue
        const u = (age % 2.4) / 2.4
        // no new letter that could not finish before the end
        if (t - u * 2.4 + 2.4 > end + 1e-6) continue
        list.push(part(ZED, '#8fb4ff', a.crown.x + a.side * (42 + 24 * u) + 3 * Math.sin(u * 7),
          a.crown.y + 30 - 54 * u, 0.8 + 0.9 * u, -8 * a.side, Math.min(pop(u), fade(u)), '#2f4a86'))
      }
      return list
    },
  },
  tears: {
    duration: Infinity, still: 0.55, mark: 'tear',
    draw(t, a, _rnd, end) {
      const list: Particle[] = []
      for (let i = 0; i < 2; i++) {
        const age = t - i * 0.6
        if (age <= 0) continue
        const u = (age % 1.3) / 1.3
        if (t - u * 1.3 + 1.3 > end + 1e-6) continue
        const eye = a.eyes[i]!
        const away = eye.x < a.mouth.x ? -1 : 1
        // gathers at the lower lid, then falls
        const fall = clamp01((u - 0.3) / 0.7)
        list.push(part(DROP, '#7cc7ff', eye.x + away * (5 + 7 * fall), eye.y + 11 + 62 * fall * fall,
          // It shrinks away rather than fading: a see-through blue turns grey over fur.
          0.95 * out(clamp01(u / 0.3)) * (0.45 + 0.55 * fade(u)), -away * 8 * (1 - fall),
          clamp01((1 - u) / 0.08), '#2f6da8'))
      }
      return list
    },
  },
  fire: {
    duration: 1.85, still: null,
    act(t, end) {
      // a small round breath in, then wide while it burns, then shut
      if (t < BREATH) return { mouth: 0.25, inhale: out(t / BREATH) }
      return { mouth: 0.9 * clamp01((end - t) / BREATH), inhale: clamp01(1 - (t - BREATH) / 0.2) }
    },
    draw(time, a, rnd, total) {
      const t = time - BREATH
      const end = total - BREATH
      const list: Particle[] = []
      if (t <= 0) return list
      // It roars out, holds, and draws back into the mouth.
      const grow = out(clamp01(t / 0.25)) * clamp01((end - t) / 0.35)
      // the art's own anchor, kept on the side the flame travels to
      const x = a.fire ? a.mouth.x + a.side * Math.abs(a.fire.x - a.mouth.x) : a.mouth.x + a.side * 7
      const y = a.fire ? a.fire.y : a.mouth.y + 4
      // degrees, mirrored for the left: always across the screen
      const turn = (deg: number): number => (a.side === 1 ? deg : 180 - deg)
      // slow licking, out of step from tongue to tongue
      const lick = (k: number): number => Math.sin(t * 2 * Math.PI * 2.2 + k * 2.1)
      // embers leave the tip and cool; drawn first, behind the flame
      for (let i = Math.max(0, Math.floor((t - 0.6) / 0.11)); i * 0.11 <= t; i++) {
        const born = i * 0.11
        const u = (t - born) / 0.6
        if (born > end - 0.6 || u >= 1) continue
        const spread = rnd(i, 0) - 0.5
        list.push(part(DOT, rnd(i, 1) < 0.5 ? '#ffb02e' : '#ff7a2a',
          x + a.side * (30 + 55 * out(u)), y + spread * 46 * u - 10 * u * u,
          1.5 * (1 - 0.6 * u), 0, fade(u), 'none'))
      }
      if (grow <= 0) return list
      const tongue = (fill: string, size: number, deg: number, k: number, stroke: string): void => {
        list.push(part(FLAME, fill, x, y, size * grow * (1 + 0.07 * lick(k)), turn(deg + 4 * lick(k + 1)), 1, stroke))
      }
      tongue('#ff6a2a', 1.35, 6, 0, '#c2410c')
      tongue('#ff9a1f', 1.05, 1, 1, 'none')
      tongue('#ffc22e', 0.74, 8, 2, 'none')
      tongue('#fff3a6', 0.42, 5, 3, 'none')
      return list
    },
  },
}

export const EFFECT_NAMES = Object.keys(EFFECTS) as EffectName[]

/** A number in [0,1) fixed by the seed, the particle and which of its traits. */
function noise(seed: number): (i: number, k: number) => number {
  return (i, k) => {
    let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 1, 0xc2b2ae35) ^ Math.imul(k + 7, 0x27d4eb2f)
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
}

/** The particles of `name` at `t` seconds: the whole drawing, as data. */
export function sampleEffect(name: EffectName, t: number, anchors: EffectAnchors, opts: EffectOptions = {}): Particle[] {
  const def = EFFECTS[name]
  return def.draw(t, anchors, noise(opts.seed ?? 1), opts.duration ?? def.duration)
}

const SVG = 'http://www.w3.org/2000/svg'
const running = new WeakMap<EffectTarget, Map<EffectName, (how: EffectEnd) => void>>()
/** hosts whose style was changed to hold a layer, and how many layers they hold */
const held = new WeakMap<HTMLElement, { n: number; position: string; isolation: string }>()

function hold(host: HTMLElement): () => void {
  let h = held.get(host)
  if (!h) {
    h = { n: 0, position: host.style.position, isolation: host.style.isolation }
    held.set(host, h)
    const view = host.ownerDocument.defaultView
    if ((view?.getComputedStyle(host).position || 'static') === 'static') host.style.position = 'relative'
    // so that a layer behind the canvas stays in front of the page
    host.style.isolation = 'isolate'
  }
  h.n++
  const entry = h
  return () => {
    if (--entry.n > 0) return
    held.delete(host)
    host.style.position = entry.position
    host.style.isolation = entry.isolation
  }
}

/**
 * Play an effect on a mounted actor. Starting one that is already running on the
 * same actor replaces it. It holds while the actor is paused, ends when the
 * actor is destroyed, and under reduced motion is a still picture or nothing.
 */
export function effect(target: EffectTarget, name: EffectName, opts: EffectOptions = {}): EffectHandle {
  const def = EFFECTS[name]
  let settle!: (how: EffectEnd) => void
  const done = new Promise<EffectEnd>((resolve) => { settle = resolve })
  const first = def && target.effectAnchors()
  if (!first || (first.reducedMotion && def.still === null)) {
    settle('skipped')
    return { stop() {}, done }
  }

  let found = running.get(target)
  if (!found) running.set(target, (found = new Map()))
  const map = found
  map.get(name)?.('interrupted')

  const length = opts.duration ?? def.duration
  const random = noise(opts.seed ?? 1)
  const doc = first.host.ownerDocument
  const svg = doc.createElementNS(SVG, 'svg')
  svg.setAttribute('class', `ca-fx ca-fx-${name}`)
  svg.setAttribute('viewBox', '0 0 200 200')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.position = 'absolute'
  svg.style.overflow = 'visible'
  svg.style.pointerEvents = 'none'
  const pool: SVGPathElement[] = []
  let host: HTMLElement | null = null
  let release: (() => void) | null = null
  let t = 0
  let last: number | null = null
  let raf = 0
  let over = false

  const end = (how: EffectEnd): void => {
    if (over) return
    over = true
    cancelAnimationFrame(raf)
    svg.remove()
    // only an effect that acts takes a pose off, so it cannot clear another's
    if (def.act) target.effectAnchors()?.act?.(null)
    if (def.mark) target.effectAnchors()?.muteMark?.(def.mark, false)
    release?.()
    if (map.get(name) === end) map.delete(name)
    settle(how)
  }

  const draw = (a: EffectAnchors): void => {
    if (a.host !== host) {
      release?.()
      host = a.host
      release = hold(host)
    }
    // A full redraw of the 2D actor empties its host; this puts the layer back.
    if (svg.parentNode !== host) host.appendChild(svg)
    const rect = host.getBoundingClientRect()
    // The page may scale the host; lay the layer out in the host's own pixels.
    const k = rect.width ? host.offsetWidth / rect.width || 1 : 1
    const s = svg.style
    s.left = `${(a.box.left - rect.left) * k - host.clientLeft}px`
    s.top = `${(a.box.top - rect.top) * k - host.clientTop}px`
    s.width = s.height = `${a.box.size * k}px`
    s.zIndex = a.away && name === 'fire' ? '-1' : '1'
    s.visibility = a.hidden ? 'hidden' : 'visible'
    // Every frame: a redraw of the actor brings its own mark back.
    if (def.mark) a.muteMark?.(def.mark, true)
    const still = a.reducedMotion
    if (def.act) a.act?.(still ? null : def.act(t, length))
    const list = def.draw(still ? def.still ?? 0 : t, a, random, still ? Infinity : length)
    for (let i = 0; i < Math.max(list.length, pool.length); i++) {
      const p = list[i]
      let el = pool[i]
      if (!el) {
        el = pool[i] = doc.createElementNS(SVG, 'path')
        el.setAttribute('stroke-width', '1.2')
        el.setAttribute('stroke-linejoin', 'round')
        svg.appendChild(el)
      }
      if (!p) {
        el.setAttribute('opacity', '0')
        continue
      }
      el.setAttribute('d', p.d)
      el.setAttribute('fill', p.fill)
      el.setAttribute('stroke', p.stroke)
      el.setAttribute('opacity', p.opacity.toFixed(3))
      el.setAttribute('transform',
        `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.rot.toFixed(1)}) scale(${p.scale.toFixed(3)})`)
    }
  }

  const tick = (now: number): void => {
    if (over) return
    const a = target.effectAnchors()
    if (!a) return end('destroyed')
    if (a.reducedMotion && def.still === null) return end('skipped')
    const dt = last === null ? 0 : Math.min(Math.max(now - last, 0), 100) / 1000
    last = now
    if (!target.paused) t += dt
    if (t >= length) return end('done')
    draw(a)
    raf = requestAnimationFrame(tick)
  }

  map.set(name, end)
  draw(first)
  raf = requestAnimationFrame(tick)
  return { stop: () => end('stopped'), done }
}
