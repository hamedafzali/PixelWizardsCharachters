import type { CharacterSpec } from './types.js'
import type { BrowKey, EyeStyle, FaceMark } from './types.js'

const INK = '#2a1a12'

/**
 * Sculpted eye pair — the single biggest appeal lever. A white sclera + a
 * gradient iris/pupil that the rig can translate (gaze) + fixed corneal
 * catchlights + an upper-lid shadow + a lower lid that rises for a squint.
 *
 * Rig hooks: each eye is a `<g class="eyeG">` the rig scales for widen; inside
 * it each iris is a `<g class="iris" data-r="R">` the rig translates, and the
 * lower lid carries `.lidLo`. `squint`/`wide` are 0..1 (already scaled by
 * emotion intensity by the caller).
 *
 * **All geometry is drawn at the unscaled radius `r`.** Widen is a transform on
 * the wrapper, never baked into the drawn shapes — that is what lets the rig
 * retarget it live from interpolated intensity without a re-render, and keeps
 * the lid and the sclera locked to each other by construction rather than by
 * two formulas that have to be kept in agreement.
 */
export function eyes(
  x1: number,
  x2: number,
  y: number,
  r: number,
  irisId: string,
  squint = 0,
  wide = 0,
  style: EyeStyle = 'open',
  soft?: CharacterSpec['lid'],
): string {
  const s = eyeWidenScale(wide)
  const one = (cx: number, i: number): string => {
    const look: EyeStyle =
      style === 'wink' ? (i === 1 ? 'joy' : 'open')
      : style === 'half' ? (i === 1 ? 'heavy' : 'open')
      : style
    const shut = look === 'joy' || look === 'content'
    const id = `cl${Math.round(cx)}_${Math.round(y)}`
    // Emitted so a static render (contact sheet, SSR, no rig attached) still
    // shows a widened eye; the rig overwrites it every tick once mounted.
    const tf = s === 1 ? '' : ` transform="${eyeWidenTransform(cx, y, s)}"`
    const open = `<g class="eyeG" data-cx="${cx}" data-cy="${y}"${tf}${shut ? ' data-shut="1"' : ''}>`
    if (shut) {
      const dir = look === 'joy' ? -1 : 1
      return (
        open +
        `<path d="M${cx - r * 1.05} ${y - dir * r * 0.25} Q ${cx} ${y + dir * r * 1.25} ${cx + r * 1.05} ${y - dir * r * 0.25}" ` +
        `stroke="${INK}" stroke-width="${r * 0.36}" stroke-linecap="round" fill="none"/><g class="iris" data-r="${r}"></g></g>`
      )
    }
    if (look === 'heart') {
      const k = r * Math.min(1.45, Math.abs(x2 - x1) / (r * 2) * 0.82)
      return (
        open +
        `<path d="M${cx} ${y + k} C ${cx - k * 1.7} ${y - k * 0.1} ${cx - k * 0.75} ${y - k * 1.25} ${cx} ${y - k * 0.4} ` +
        `C ${cx + k * 0.75} ${y - k * 1.25} ${cx + k * 1.7} ${y - k * 0.1} ${cx} ${y + k} Z" fill="#ee2f62" stroke="#8c0f35" stroke-width="${r * 0.14}"/>` +
        `<circle cx="${cx - k * 0.45}" cy="${y - k * 0.4}" r="${r * 0.28}" fill="#fff"/><g class="iris" data-r="${r}"></g></g>`
      )
    }
    const iris = look === 'wide' ? 0.6 : look === 'star' ? 0.98 : 0.82
    // upper lid: how far down it comes, and how much lower its outer end sits
    const lid = look === 'heavy' ? [0.56, 0] : look === 'sad' ? [0.3, 0.22] : look === 'low' ? [0.24, 0.06] : look === 'side' ? [0.2, -0.06] : null
    let upper = ''
    if (lid) {
      const top = y - r * 1.28
      const edge = top + lid[0]! * (soft?.cover ?? 1) * r * 2.56
      const tilt = lid[1]! * r * 2.2 * (i === 0 ? 1 : -1)
      const line = `M${cx - r * 1.15} ${edge + tilt / 2} Q ${cx} ${edge - r * 0.12} ${cx + r * 1.15} ${edge - tilt / 2}`
      upper =
        `<path d="${line} L ${cx + r * 1.3} ${top - r} L ${cx - r * 1.3} ${top - r} Z" fill="var(--lidfill)"/>` +
        `<path d="${line}" stroke="${INK}" stroke-width="${r * (soft?.line ?? 0.24)}" fill="none"/>`
    }
    const star = look === 'star'
      ? `<path d="M${cx + r * 0.3} ${y - r * 0.02} l${r * 0.12} ${r * 0.3} l${r * 0.3} ${r * 0.12} l${-r * 0.3} ${r * 0.12} l${-r * 0.12} ${r * 0.3} l${-r * 0.12} ${-r * 0.3} l${-r * 0.3} ${-r * 0.12} l${r * 0.3} ${-r * 0.12} z" fill="#fff"/>`
      : ''
    return (
      open +
        `<clipPath id="${id}"><ellipse cx="${cx}" cy="${y}" rx="${r * 1.1}" ry="${r * 1.28}"/></clipPath>` +
        `<ellipse cx="${cx}" cy="${y}" rx="${r * 1.1}" ry="${r * 1.28}" fill="#fdfdff"/>` +
        `<g clip-path="url(#${id})">` +
          `<g class="iris" data-r="${r}"><circle cx="${cx}" cy="${y}" r="${r * iris}" fill="url(#${irisId})"/>` +
          `<circle cx="${cx}" cy="${y + r * 0.05}" r="${r * iris * 0.58}" fill="#140c05"/></g>` +
          `<ellipse cx="${cx}" cy="${y - r * 1.02}" rx="${r * 1.32}" ry="${r * 0.82}" fill="#2a1e12" opacity="0.15"/>` +
          // `data-lr` carries the unscaled eye radius so the rig can recompute
          // this lid live. Squint closes it; widen *retracts* it, which is what
          // widening an eye physically is.
          `<ellipse class="lidLo" data-lr="${r}" cx="${cx}" cy="${y + r * 1.32}" rx="${r * 1.32}" ry="${eyeLidRy(r, squint, wide)}" fill="var(--lidfill)"/>` +
          upper +
        `</g>` +
        (look === 'heavy' ? '' :
          `<circle cx="${cx - r * 0.32}" cy="${y - r * 0.36}" r="${r * 0.3}" fill="#fff"/>` +
          `<circle cx="${cx + r * 0.28}" cy="${y + r * 0.3}" r="${r * 0.14}" fill="#fff" opacity="0.85"/>`) +
        star +
        `<ellipse cx="${cx}" cy="${y}" rx="${r * 1.1}" ry="${r * 1.28}" fill="none" stroke="${INK}" stroke-opacity="0.4" stroke-width="1.2"/>` +
      `</g>`
    )
  }
  return one(x1, 0) + one(x2, 1)
}

/**
 * The three bits of eye geometry that depend on intensity, shared by the static
 * renderer and the live rig hook so the two can never disagree.
 */
export const eyeWidenScale = (wide: number): number => 1 + wide * 0.12

/** Scale-about-centre transform string for widening the eye by `s` (from `eyeWidenScale`) around `(cx, cy)`. */
export const eyeWidenTransform = (cx: number, cy: number, s: number): string =>
  `translate(${cx} ${cy}) scale(${s.toFixed(4)}) translate(${-cx} ${-cy})`

/** The lower lid's ry: shrinks with squint, grows with wide, never below 0. */
export const eyeLidRy = (r: number, squint: number, wide: number): number =>
  Math.max(0, r * (0.5 + squint - wide * 0.35))

/**
 * Brow poses as `[inner, outer, arch]`, art units, positive = up. `[left, right]`
 * eye. Inner lower than outer reads as anger, so no preset does that.
 */
export const BROW_POSES: Record<BrowKey, [[number, number, number], [number, number, number]]> = {
  idle: [[0, 0, 2], [0, 0, 2]],
  happy: [[3, 2, 4], [3, 2, 4]],
  excited: [[7, 5, 6], [7, 5, 6]],
  thinking: [[9, 8, 6], [3, 3, 3]],
  encouraging: [[5, 4, 4], [5, 4, 4]],
  sad: [[6, -4, -1], [6, -4, -1]],
  surprised: [[9, 8, 8], [9, 8, 8]],
  sleepy: [[-2, -3, 0], [-2, -3, 0]],
  confused: [[8, 6, 5], [1, -2, 1]],
  proud: [[5, 5, 1], [5, 5, 1]],
  shy: [[5, -1, 1], [5, -1, 1]],
}

/**
 * Eyebrow pair, wrapped in a single `<g class="browsG">` the rig can translate
 * for the independent `browRaise` channel.
 */
export function brows(
  x1: number,
  x2: number,
  y: number,
  browKey: BrowKey,
  color: string,
  /** `arch` is added to every pose's own, for a face whose flat brows look stern. */
  { thick = 3.6, arch: round = 0 }: { thick?: number; arch?: number } = {},
): string {
  const w = 9
  const one = (cx: number, i: number): string => {
    const [inner, outer, arch] = (BROW_POSES[browKey] ?? BROW_POSES.idle)[i]!
    const l = y - 1 - (i === 0 ? outer : inner)
    const r = y - 1 - (i === 0 ? inner : outer)
    return `<path d="M${cx - w} ${l} Q ${cx} ${(l + r) / 2 - arch - round} ${cx + w} ${r}" stroke="${color}" stroke-width="${thick}" stroke-linecap="round" fill="none"/>`
  }
  return `<g class="browsG">${one(x1, 0)}${one(x2, 1)}</g>`
}

/** The cartoon mark beside the face, in the face's own art space. */
export function faceMark(mark: FaceMark | undefined, x1: number, x2: number, y: number, r: number): string {
  const s = r / 11
  /** A stroked glyph with a white rim, so it reads on any background. */
  const glyph = (d: string, w: number): string =>
    ['#ffffff', '#4f7df0'].map((c, i) =>
      `<path d="${d}" stroke="${c}" stroke-width="${w + (i ? 0 : 3)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`).join('')
  const zed = (x: number, y: number, k: number): string => glyph(`M${x} ${y} L${x + k} ${y} L${x} ${y + k} L${x + k} ${y + k}`, k * 0.24)
  const dot = (x: number, y: number, k: number): string =>
    `<ellipse cx="${x}" cy="${y}" rx="${k}" ry="${k}" fill="#4f7df0" stroke="#ffffff" stroke-width="1.5"/>`
  const spark = (x: number, sy: number, k: number): string =>
    `<path d="M${x} ${sy - k} Q ${x} ${sy} ${x + k} ${sy} Q ${x} ${sy} ${x} ${sy + k} Q ${x} ${sy} ${x - k} ${sy} Q ${x} ${sy} ${x} ${sy - k} Z" fill="#ffc31f" stroke="#c98a00" stroke-width="1"/>`
  let a = ''
  if (mark === 'tear') {
    const tx = x2 + r * 0.6
    const ty = y + r * 1.2
    a = `<path d="M${tx} ${ty} Q ${tx + 6 * s} ${ty + 9 * s} ${tx + 5 * s} ${ty + 13 * s} C ${tx + 5 * s} ${ty + 20 * s} ${tx - 5 * s} ${ty + 20 * s} ${tx - 5 * s} ${ty + 13 * s} Q ${tx - 6 * s} ${ty + 9 * s} ${tx} ${ty} Z" fill="#5cc4ff" stroke="#1b7fc4" stroke-width="1.2"/>`
  } else if (mark === 'question') {
    const x = x2 + r * 2
    const y0 = y - r * 3.6
    a = glyph(`M${x - 6 * s} ${y0 + 6 * s} C ${x - 6 * s} ${y0 - 3 * s} ${x + 9 * s} ${y0 - 3 * s} ${x + 8 * s} ${y0 + 7 * s} C ${x + 7 * s} ${y0 + 13 * s} ${x} ${y0 + 12 * s} ${x} ${y0 + 19 * s}`, 5.5 * s) + dot(x, y0 + 27 * s, 3.4 * s)
  } else if (mark === 'zzz') a = zed(x2 + r * 1.5, y - r * 2.1, 8 * s) + zed(x2 + r * 2.3, y - r * 3.4, 12 * s)
  // three rising thought bubbles: "I am working it out"
  else if (mark === 'dots') a = dot(x2 + r * 1.5, y - r * 1.6, 3 * s) + dot(x2 + r * 2.2, y - r * 2.5, 4.5 * s) + dot(x2 + r * 2.8, y - r * 3.7, 6.5 * s)
  // short bursts either side of the face: "go on, you can do it"
  else if (mark === 'cheer')
    a = [[x1 - r * 1.9, -1], [x2 + r * 1.9, 1]].map(([x, k]) =>
      [[-12, -9], [-2, -12], [8, -9]].map(([dy, dx]) => {
        const sy = y - r * 0.6 + dy! * s * (dy === -2 ? 1 : 1.3)
        return `<path d="M${x!} ${sy} L${x! + k! * -dx! * s} ${sy + (dy! + 2) * s * 0.5}" stroke="#ff9d00" stroke-width="${3.6 * s}" stroke-linecap="round" fill="none"/>`
      }).join('')).join('')
  else if (mark === 'sparkle') a = spark(x2 + r * 2.3, y - r * 1.9, 10 * s) + spark(x1 - r * 2.3, y - r * 1.2, 7 * s)
  else if (mark === 'blush')
    a = [x1 - r * 0.7, x2 + r * 0.7].map((x) =>
      `<ellipse cx="${x}" cy="${y + r * 1.75}" rx="${10 * s}" ry="${5.6 * s}" fill="#ff4f7d" opacity=".55"/>` +
      `<path d="M${x - 4 * s} ${y + r * 1.75 + 3 * s} l${3 * s} ${-6 * s} M${x + s} ${y + r * 1.75 + 3 * s} l${3 * s} ${-6 * s}" stroke="#c4224f" stroke-width="1.3" stroke-linecap="round"/>`).join('')
  return a ? `<g class="faceFx">${a}</g>` : ''
}

/**
 * A path with each of its points moved by `to`, so art can be mirrored, shifted
 * or leaned without a `transform`: what measures a layer's outline reads the
 * path data itself. Absolute `M L C Q Z` only, written as `x y` pairs.
 */
export function mapPath(d: string, to: (x: number, y: number) => [number, number]): string {
  return d.replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (_, x: string, y: string) =>
    to(Number(x), Number(y)).map((v) => Math.round(v * 100) / 100).join(' '))
}
