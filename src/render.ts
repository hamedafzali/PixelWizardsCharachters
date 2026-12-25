import type { ActorFrame, CharacterSpec, VisemeSpec, EmotionOverrides, MouthName, RigLayer, RigLayers } from './types.js'
import { resolveEmotion } from './emotions.js'
import { VISEMES } from './visemes.js'
import { sanitizeFrame } from './validate.js'
import { clampFrame } from './interpolate.js'
import { eyeWidenScale, eyeWidenTransform, faceMark } from './draw.js'
import { poseToTransform } from './timing.js'
import { validSize } from './validate.js'
import { defaultFrame } from './types.js'
import { resolveMotion, type MotionOverrides, type MotionTarget } from './motion.js'
import { restState, type RestState } from './rest.js'

/**
 * Each resting mouth: `curve` lifts (+) or drops (-) the corners, `open` is how
 * far it stands open when silent, `w` its width, `skew` lifts one corner only.
 */
const MOUTHS: Record<MouthName, { curve: number; open: number; w: number; skew?: number; dx?: number }> = {
  soft: { curve: 0.6, open: 0, w: 1 },
  big: { curve: 1, open: 0.7, w: 1.25 },
  grin: { curve: 1.1, open: 1.1, w: 1.45 },
  frown: { curve: -1.25, open: 0, w: 1.05 },
  o: { curve: 0, open: 1, w: 1 },
  smirk: { curve: 1.15, open: 0, w: 1.4 },
  wavy: { curve: 0, open: 0, w: 1.3 },
  tiny: { curve: 0.35, open: 0, w: 0.55 },
  yawn: { curve: -0.1, open: 0.95, w: 0.7 },
  side: { curve: 0.55, open: 0, w: 0.6, skew: 0.4, dx: 5 },
}

/** How the current emotion shapes the mouth. */
export interface MouthExpression {
  mouth: MouthName
  /** 0..1, the frame's intensity */
  intensity: number
  /** true between the shapes of a sentence, so `rest` does not reopen a grin */
  speaking?: boolean
  /** mouth size multiplier */
  size?: number
  /** draw the full set of mouth shapes, see `CharacterSpec.mouths` */
  full?: boolean
  /** see `CharacterSpec.lipColor` */
  lip?: string
}

/** Mouth size for a character: it grows with the eyes, within limits. */
export const mouthSize = (spec: CharacterSpec): number => Math.max(1, Math.min(1.45, spec.eyes.r * 0.115))

function drawExpression(
  mouth: { cx: number; cy: number; color: string; beak?: boolean },
  viseme: VisemeSpec,
  mouthOpen: number,
  e: MouthExpression,
): string {
  // The full set's frown is a shallow curve; the older one arches as high as it is wide.
  const soften = !!e.full && !mouth.beak && e.mouth === 'frown'
  const m = soften ? { curve: -0.62, open: 0, w: 0.9 } : MOUTHS[e.mouth] ?? MOUTHS.soft
  const k = Math.max(0, Math.min(1, e.intensity))
  const s = e.size ?? 1
  const silent = !e.speaking && mouthOpen <= 0 && !viseme.closed && viseme.o <= 0.05
  const closed = viseme.closed === true
  const curve = MOUTHS.soft.curve + (m.curve - MOUTHS.soft.curve) * k
  const openness = closed ? 0 : silent ? m.open * k : Math.max(viseme.o, mouthOpen)
  const speechW = (viseme.w ?? 1) / (viseme.r ?? 1)
  const hw = 9.5 * s * (silent ? m.w : speechW * (1 + (m.w - 1) * 0.4)) * (closed ? 0.8 : 1)
  const cx = mouth.cx + (silent ? (m.dx ?? 0) * s : 0)
  const amp = 7 * s * (closed ? 0.5 : 1)
  const lift = curve * amp * 0.5
  const skew = (m.skew ?? 0) * amp * k
  const ly = mouth.cy - lift + skew * 0.5
  const ry = mouth.cy - lift - skew * 0.5
  const mid = mouth.cy + lift
  const h = openness * 13 * s
  const q = (m2: number): number => 2 * m2 - (ly + ry) / 2
  const L = cx - hw
  const R = cx + hw
  const ink = mouth.color
  const round = (viseme.r ?? 1) > 1 || (silent && (e.mouth === 'o' || e.mouth === 'yawn'))

  if (mouth.beak) {
    const bw = Math.max(hw, 7 * s) * 1.3
    const bl = cx - bw
    const br = cx + bw
    const gap = openness * 14
    const line = `Q ${cx} ${q(mid)} ${br} ${ry}`
    const back = `Q ${cx} ${q(mid)} ${bl} ${ly}`
    let out = ''
    if (gap > 0.5) {
      out +=
        `<path d="M${bl} ${ly} ${line} Q ${cx} ${q(mid + gap + 3)} ${bl} ${ly} Z" fill="#6b1d12"/>` +
        (viseme.tongue ? `<ellipse cx="${cx}" cy="${mid + gap * 0.55}" rx="${bw * 0.34}" ry="${gap * 0.25}" fill="#ff7a95"/>` : '') +
        `<path d="M${bl} ${ly} Q ${cx} ${q(mid + gap)} ${br} ${ry} Q ${cx} ${q(mid + gap + 7 * s)} ${bl} ${ly} Z" fill="#e58600" stroke="#8a4a00" stroke-width="1.4" stroke-linejoin="round"/>`
    } else {
      out += `<path d="M${bl} ${ly} ${line} Q ${cx} ${q(mid + 6 * s)} ${bl} ${ly} Z" fill="#e58600" stroke="#8a4a00" stroke-width="1.4" stroke-linejoin="round"/>`
    }
    return (
      out +
      `<path d="M${bl} ${ly} Q ${cx} ${mouth.cy - 16 * s} ${br} ${ry} ${back} Z" fill="#ffb51f" stroke="#8a4a00" stroke-width="1.6" stroke-linejoin="round"/>`
    )
  }

  if (e.full && !silent && !closed) {
    const form = viseme.form ?? (viseme === VISEMES.u ? 'u' : null)
    if (form) return drawForm(form, { cx, y: mouth.cy, hw, ly, ry, mid, lift, s, ink, open: openness, lip: e.lip })
  }

  if (round && !closed) {
    const rx = 6 * s * (silent && e.mouth === 'yawn' ? 0.85 : 1)
    const hh = (2.5 + openness * 6) * s
    return (
      `<ellipse cx="${cx}" cy="${mouth.cy + hh * 0.35}" rx="${rx}" ry="${hh}" fill="${ink}"/>` +
      `<ellipse cx="${cx}" cy="${mouth.cy + hh * 0.8}" rx="${rx * 0.6}" ry="${hh * 0.35}" fill="#ff7a95"/>`
    )
  }
  if (openness < 0.12) {
    const d = silent && e.mouth === 'wavy'
      ? `M${L} ${mouth.cy + 2} q ${hw / 4} ${-7 * s} ${hw / 2} 0 t ${hw / 2} 0 t ${hw / 2} 0 t ${hw / 2} -2`
      : `M${L} ${ly} Q ${cx} ${q(mid)} ${R} ${ry}`
    return `<path d="${d}" stroke="${ink}" stroke-width="${(soften ? (closed ? 3.4 : 2.8) : closed ? 4.4 : 3.4) * Math.min(s, 1.2)}" stroke-linecap="round" fill="none"/>`
  }
  const top = mid - h * 0.15
  const bottom = mid + h * 0.85
  const shape = `M${L} ${ly} Q ${cx} ${q(top)} ${R} ${ry} Q ${cx} ${q(bottom)} ${L} ${ly} Z`
  let out = `<path d="${shape}" fill="${ink}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>`
  if (h > 5) out += `<ellipse cx="${cx}" cy="${bottom - h * 0.24}" rx="${hw * 0.46}" ry="${h * 0.2}" fill="#ff7a95"/>`
  else if (viseme.tongue) out += `<ellipse cx="${cx}" cy="${bottom - h * 0.3}" rx="${hw * 0.4}" ry="${h * 0.25}" fill="#ff7a95"/>`
  if (viseme.tongue && h > 5) out += `<ellipse cx="${cx}" cy="${top + h * 0.3}" rx="${hw * 0.3}" ry="${h * 0.15}" fill="#ff7a95"/>`
  if (h > 4 && curve > -0.3)
    out += `<path d="M${cx - hw * 0.62} ${(ly + q(top)) / 2 + 0.6} Q ${cx} ${q(top) + 0.6} ${cx + hw * 0.62} ${(ry + q(top)) / 2 + 0.6}" stroke="#fff" stroke-width="2.4" fill="none"/>`
  return out
}

/**
 * The shapes only a full set has, and the small pucker of its `u`. Each takes
 * the emotion's corners (`ly`, `ry`) and middle, so a shape said happily or
 * sadly still is. Paths and ellipses only: the 3D face reads nothing else.
 */
function drawForm(
  form: NonNullable<VisemeSpec['form']> | 'u',
  m: { cx: number; y: number; hw: number; ly: number; ry: number; mid: number; lift: number; s: number; ink: string; open: number; lip?: string },
): string {
  const { cx, y, hw, ly, ry, mid, lift, s, ink, open } = m
  // Lips take the muzzle's colour with a thin dark edge: a red ring reads as lipstick.
  const LIP = m.lip ?? '#f6cfae'
  const TONGUE = '#ff7a95'
  const f = (v: number): number => Math.round(v * 100) / 100
  const q = (mid2: number, a: number, b: number): number => f(2 * mid2 - (a + b) / 2)
  /** a mouth from corner to corner, its top and bottom edges passing through `top` and `bottom` */
  const lens = (w: number, top: number, bottom: number, a = ly, b = ry): string =>
    `M${f(cx - w)} ${f(a)} Q ${f(cx)} ${q(top, a, b)} ${f(cx + w)} ${f(b)} Q ${f(cx)} ${q(bottom, a, b)} ${f(cx - w)} ${f(a)} Z`
  const fill = (d: string, color: string): string => `<path d="${d}" fill="${color}"/>`
  const line = (d: string, color: string, width: number): string =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(width)}" stroke-linecap="round" stroke-linejoin="round"/>`
  const h = open * 13 * s

  if (form === 'e') {
    const top = mid - h * 0.2, bottom = mid + h * 0.8
    return (
      `<path d="${lens(hw, top, bottom)}" fill="${ink}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>` +
      fill(lens(hw * 0.78, top + 0.2, top + h * 0.36, (ly + top) / 2 + 0.6, (ry + top) / 2 + 0.6), '#fff') +
      fill(lens(hw * 0.56, bottom - h * 0.27, bottom - 0.6, (ly + bottom) / 2, (ry + bottom) / 2), '#fff')
    )
  }
  if (form === 'i') {
    const top = mid - 1.6 * s, bottom = mid + Math.max(3.6 * s, h)
    return (
      `<path d="${lens(hw, top, bottom)}" fill="#fff" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>` +
      line(`M${f(cx - hw * 0.82)} ${f((ly + mid) / 2 + 1)} Q ${f(cx)} ${q(mid + 1.2 * s, (ly + mid) / 2 + 1, (ry + mid) / 2 + 1)} ${f(cx + hw * 0.82)} ${f((ry + mid) / 2 + 1)}`, ink, 1.1)
    )
  }
  if (form === 's') {
    const top = mid - 2.4 * s, bottom = mid + 4.6 * s
    const a = ly - 0.6, b = ry - 0.6
    const box =
      `M${f(cx - hw)} ${f(a + 1)} Q ${f(cx - hw * 0.8)} ${f(top)} ${f(cx)} ${f(top)} Q ${f(cx + hw * 0.8)} ${f(top)} ${f(cx + hw)} ${f(b + 1)} ` +
      `Q ${f(cx + hw * 0.8)} ${f(bottom)} ${f(cx)} ${f(bottom)} Q ${f(cx - hw * 0.8)} ${f(bottom)} ${f(cx - hw)} ${f(a + 1)} Z`
    return (
      `<path d="${box}" fill="#fff" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>` +
      line(`M${f(cx - hw * 0.9)} ${f((a + 1 + mid) / 2 + 0.6)} Q ${f(cx)} ${f(mid + 1.4)} ${f(cx + hw * 0.9)} ${f((b + 1 + mid) / 2 + 0.6)}`, ink, 1.3) +
      line(`M${f(cx)} ${f(top + 0.5)} L ${f(cx)} ${f(bottom - 0.5)}`, '#b9a9a0', 0.7)
    )
  }
  if (form === 'fv') {
    const top = mid - 1.5 * s
    const under = `M${f(cx - hw * 0.72)} ${f(mid + 2.6 * s)} Q ${f(cx)} ${f(mid + 7 * s)} ${f(cx + hw * 0.72)} ${f(mid + 2.6 * s)}`
    return (
      fill(lens(hw * 0.92, top, mid + 5.4 * s), ink) +
      fill(lens(hw * 0.66, top + 0.7, mid + 4.4 * s, (ly + top) / 2 + 0.8, (ry + top) / 2 + 0.8), '#fff') +
      line(under, ink, 2.6 * s + 1.4) +
      line(under, LIP, 2.6 * s)
    )
  }
  // The three rounded ones: corners drawn in, still lifted or dropped by the mood.
  const cy = y + 1.5 * s - lift * 0.35
  const rounded = (rx: number, rt: number, rb: number, corner: number): string =>
    `M${f(cx - rx)} ${f(corner)} Q ${f(cx - rx)} ${f(cy - rt)} ${f(cx)} ${f(cy - rt)} Q ${f(cx + rx)} ${f(cy - rt)} ${f(cx + rx)} ${f(corner)} ` +
    `Q ${f(cx + rx)} ${f(cy + rb)} ${f(cx)} ${f(cy + rb)} Q ${f(cx - rx)} ${f(cy + rb)} ${f(cx - rx)} ${f(corner)} Z`
  const corner = cy - lift * 0.4
  if (form === 'o') {
    const rx = 7 * s, rb = (3 + open * 6) * s
    return (
      `<path d="${rounded(rx, 4.4 * s, rb, corner)}" fill="${ink}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>` +
      fill(lens(rx * 0.55, cy + rb * 0.35, cy + rb - 0.6, cy + rb * 0.6, cy + rb * 0.6), TONGUE)
    )
  }
  if (form === 'u') {
    const d = rounded(4.4 * s, 3 * s, 4 * s, corner)
    return line(d, ink, 2.4 * s + 1.6) + `<path d="${d}" fill="${ink}" stroke="${LIP}" stroke-width="${f(2.4 * s)}" stroke-linejoin="round"/>`
  }
  // sh: lips pushed forward round a squared opening, teeth just behind
  const rx = 6.4 * s
  const d = rounded(rx, 4.4 * s, 5.4 * s, corner)
  return (
    line(d, ink, 3 * s + 1.6) +
    `<path d="${d}" fill="#fff" stroke="${LIP}" stroke-width="${f(3 * s)}" stroke-linejoin="round"/>` +
    fill(lens(rx * 0.86, cy - 1.2 * s, cy + 2.4 * s, corner, corner), ink)
  )
}

/**
 * Build the mouth `<path>`/`<g>` markup for a viseme + explicit openness. The
 * rig calls this every frame and swaps it into `#mouthG`, so lip-sync is a
 * cheap innerHTML update rather than a full re-render.
 *
 * `beak` characters (owls) draw a two-tone beak instead of lips.
 */
export function drawMouth(
  mouth: { cx: number; cy: number; color: string; beak?: boolean },
  viseme: VisemeSpec,
  mouthOpen: number,
  expression?: MouthExpression,
): string {
  // A character without the full set shows the nearest of the five basic shapes.
  if (viseme.as && !(expression?.full && !mouth.beak)) viseme = VISEMES[viseme.as]
  if (expression) return drawExpression(mouth, viseme, mouthOpen, expression)
  const { cx, cy, color, beak } = mouth
  const o = Math.max(viseme.o, mouthOpen)
  const w = (viseme.w ?? 1) / (viseme.r ?? 1)

  if (beak) {
    // The beak used to map all eleven visemes onto one scalar, `3 + o * 9`,
    // dropping `closed`, `tongue` and `tuck` on the floor. Eleven shapes into
    // nine art units collides by arithmetic, and the pair sweep found three:
    // rest/mbp at 0.45 units apart, rest/f at 0.99, e/l at 0.88. Distinct
    // strings, one picture — an owl's mouth carried less information than a
    // fox's while claiming the same table.
    //
    // Three changes, each measured against the full pair sweep rather than
    // picked: `closed` shuts the beak outright, the open range widens from
    // 3–12 to 1.5–15.5, and `tongue` draws, which is what separates `l` from
    // `e` structurally instead of by a 0.88-unit width difference.
    const open = viseme.closed ? 0 : 1.5 + o * 14
    const parts = [
      `<path d="M${cx - 11 * w} ${cy} Q ${cx} ${cy - 6} ${cx + 11 * w} ${cy} Q ${cx} ${cy + 2} ${cx - 11 * w} ${cy} Z" fill="#f19100"/>`,
      `<path d="M${cx - 9 * w} ${cy + 1} Q ${cx} ${cy + 2 + open} ${cx + 9 * w} ${cy + 1} Q ${cx} ${cy + open} ${cx - 9 * w} ${cy + 1} Z" fill="#d97a00"/>`,
    ]
    if (viseme.tongue && o > 0.3) {
      parts.push(`<ellipse cx="${cx}" cy="${cy + 1 + open * 0.45}" rx="${4 * w}" ry="${open * 0.28}" fill="#ff7a95"/>`)
    }
    return parts.join('')
  }

  if (viseme.closed || o < 0.06) {
    // Two closed mouths reach this branch and they must not draw the same
    // line. A rest is a relaxed smile; an /m/ is a lip *press* — flatter,
    // narrower, and heavier where the lips compress.
    //
    // Before the split, `rest` (o 0.05, under the threshold) and `mbp`
    // (closed, same w) produced byte-identical markup: a closure on "m" and
    // silence were the same picture, and `speak()` pins mouthOpen to 0 so
    // nothing rescued it at playback. A viseme table is a set of
    // distinctions — two entries that render alike are one entry.
    const press = viseme.closed === true
    const half = (press ? 7 : 9) * w
    return `<path d="M${cx - half} ${cy} Q ${cx} ${cy + (press ? 0.5 : 5)} ${cx + half} ${cy}" stroke="${color}" stroke-width="${press ? 3.6 : 3}" stroke-linecap="round" fill="none"/>`
  }

  const rx = 9 * w
  const ry = 2 + o * 7
  const parts = [
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}"/>`,
  ]
  if (viseme.tongue && o > 0.3) {
    parts.push(`<ellipse cx="${cx}" cy="${cy + ry * 0.4}" rx="${rx * 0.5}" ry="${ry * 0.5}" fill="#ff7a95"/>`)
  }
  if (viseme.tuck) {
    parts.push(`<rect x="${cx - rx}" y="${cy}" width="${rx * 2}" height="${ry + 1}" rx="1.5" fill="#f4f4f7" opacity=".9"/>`)
  } else if (o > 0.25) {
    // Upper teeth.
    parts.push(`<rect x="${cx - rx * 0.86}" y="${cy - ry}" width="${rx * 1.72}" height="${Math.min(ry * 0.7, 3)}" rx="1.2" fill="#fff"/>`)
  }
  return parts.join('')
}

/**
 * The pivots of the two outer transform carriers. The rig sets them in its
 * stylesheet; a static SVG has no stylesheet, so it carries them inline
 * wherever it bakes a transform onto either.
 *
 * @internal
 */
export const CARRIER_ORIGIN = { root: '100px 190px', body: '100px 188px' } as const

/** A layer's baked transform, or '' for none. */
type PoseOf = (t: MotionTarget) => string

const noPose: PoseOf = () => ''

/** A `style` attribute from declarations, or '' when there are none. */
function styleAttr(...decls: string[]): string {
  const d = decls.filter(Boolean)
  return d.length ? ` style="${d.join(';')}"` : ''
}

/** One layer group, carrying its own pivot so transforms on it turn correctly. */
function layerG(cls: string, layer: RigLayer | undefined, inner = '', pose = ''): string {
  if (!layer && !inner) return ''
  const o = layer?.origin
  const style = styleAttr(o ? `transform-origin:${o[0]}px ${o[1]}px` : '', pose)
  // `inner` paints *behind* this layer's own art. The only caller that passes it
  // is the head, whose ears must sit behind the skull exactly as they did in the
  // original flat art — painting them after put the base of every ear triangle
  // on top of the forehead.
  return `<g class="${cls}"${style}>${inner}${layer?.art ?? ''}</g>`
}

/**
 * Assemble the articulated tree from a character's layers.
 *
 * Far limbs are painted before the torso art and near limbs after it, so depth
 * reads correctly while every limb stays independently rotatable. The head is a
 * *child* of the torso — bow the spine and the head follows, as it should.
 */
function buildLayers(l: RigLayers, pose: PoseOf = noPose, stacking: CharacterSpec['stacking'] = {}): string {
  // Ears sit behind the head art and ride it: tilt the head, the ears go too.
  const ears = layerG('lyr-earL', l.earL, '', pose('earL')) + layerG('lyr-earR', l.earR, '', pose('earR'))
  // A character with no visible neck declares no head layer, and its face rides
  // the torso. The ears must then hang off the torso directly — wrapping them in
  // an implicit `.lyr-head` would resurrect the layer with *no* origin, so it
  // would pivot about its own bounding-box centre and posture's headDrop would
  // land on it after all. That is exactly the improvised pivot the no-head rule
  // exists to prevent.
  const head = l.head ? layerG('lyr-head', l.head, ears, pose('head')) : ears
  const nearArm = layerG('lyr-nearArm', l.nearArm, '', pose('nearArm'))
  const farArm = layerG('lyr-farArm', l.farArm, '', pose('farArm'))
  const nearLeg = layerG('lyr-nearLeg', l.nearLeg, '', pose('nearLeg'))
  const nearArmFront = !!stacking.front?.includes('nearArm')
  const farArmFront = !!stacking.front?.includes('farArm')
  const nearLegBehind = !!stacking.behind?.includes('nearLeg')
  const torsoInner =
    layerG('lyr-tail', l.tail, '', pose('tail')) +
    (farArmFront ? '' : farArm) +
    layerG('lyr-farLeg', l.farLeg, '', pose('farLeg')) +
    (nearLegBehind ? nearLeg : '')
  // `torsoFront` is torso art that must occlude the head: a shell rim, a collar,
  // a scarf. It is *inside* `.lyr-torso`, so it leans with the spine and stays
  // registered with the rest of the body — an outer sibling would slide off the
  // torso the moment posture moved it. It is the only way a head can tuck
  // *behind* the body without inverting the order for every other character,
  // which needs the head in front.
  const torsoAfter =
    (nearLegBehind ? '' : nearLeg) +
    (farArmFront ? farArm : '') +
    (nearArmFront ? '' : nearArm) +
    head +
    layerG('lyr-torsoFront', l.torsoFront, '', pose('torsoFront')) +
    (nearArmFront ? nearArm : '')
  const o = l.torso?.origin
  const torsoStyle = styleAttr(o ? `transform-origin:${o[0]}px ${o[1]}px` : '', pose('torso'))
  const torso =
    `<g class="lyr-torso"${torsoStyle}>` +
    `${torsoInner}${l.torso?.art ?? ''}${torsoAfter}` +
    `</g>`
  return layerG('lyr-accBack', l.accBack, '', pose('accBack')) + torso + layerG('lyr-accFront', l.accFront, '', pose('accFront'))
}

/** Options for {@link renderActorSVG}. */
export interface RenderOptions {
  /**
   * Motion-engine settings, layered over the character's own — pass the rig's
   * `motion` option so a server render matches the client rig that takes over.
   */
  motion?: MotionOverrides
  /**
   * Appended to every id in the SVG. Pass one, different for each copy, when a
   * page holds more than one static render of a character: otherwise their
   * gradient and clip ids collide, and a hidden first copy takes the others'
   * fills with it. Use a value that is the same on server and client, such as
   * React's `useId()`. Without it the output is as before.
   */
  idSuffix?: string
}

/**
 * Give every id a suffix, and every reference to it.
 *
 * Ids are authored per character (`fxH`, `avS`, `mouthG`) or derived from eye
 * geometry (`cl84_82`), so two SVGs showing the same character put two
 * identical ids in one document, and `url(#fxH)` resolves to whichever came
 * first — harmless while both were identical, wrong the moment depth shading
 * moves one of them, and blank when the first is `display:none`.
 *
 * @internal
 */
export function namespaceIds(html: string, suffix: string): string {
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) {
    const id = m[1]!
    const to = `${id}-${suffix}`
    html = html
      .split(`id="${id}"`).join(`id="${to}"`)
      .split(`url(#${id})`).join(`url(#${to})`)
      .split(`href="#${id}"`).join(`href="#${to}"`)
  }
  return html
}

/**
 * Render a complete, self-contained `<svg>` for one frame. This is the pure /
 * stateless path — handy for SSR, thumbnails and tests.
 *
 * The art space is 200×200; pass `size` for the pixel box.
 *
 * Three nested transform carriers sit between the flip and the art —
 * `.rig-root` (locomotion), `.rig-body` (gesture + squash/stretch) and
 * `.rig-mood` (emotion idle). They exist so those three channels compose
 * instead of overwriting one shared `transform`, and they are emitted for
 * layered and unlayered characters alike.
 *
 * The frame's live channels are baked in at rest — gaze (the irises, and the
 * head turning after them), `browRaise`, `yaw`, the emotion's posture and a
 * locomotion's lean — so the SVG matches what a mounted {@link ActorRig} shows
 * once it settles on the same frame. What only exists over time is not: blinks,
 * breathing, the gait cycle, gestures and the emotion's idle loop.
 *
 * `emotions` (optional) tunes the emotion presets per character — an editor can
 * override any channel of any emotion.
 */
export function renderActorSVG(
  spec: CharacterSpec,
  frame: ActorFrame,
  size = 120,
  emotions?: EmotionOverrides,
  opts: RenderOptions = {},
): string {
  const svg = buildSVG(spec, frame, size, emotions, opts.motion ?? {})
  const suffix = String(opts.idSuffix ?? '').replace(/[^\w-]/g, '')
  return suffix ? namespaceIds(svg, suffix) : svg
}

/**
 * The bare art, every live channel at its neutral value — what {@link ActorRig}
 * mounts and then drives. Baking the rest pose in there would leave stale
 * transforms on hooks the rig only writes while they move.
 *
 * @internal
 */
export function renderArtSVG(
  spec: CharacterSpec,
  frame: ActorFrame,
  size = 120,
  emotions?: EmotionOverrides,
): string {
  return buildSVG(spec, frame, size, emotions, null)
}

function buildSVG(
  spec: CharacterSpec,
  frame: ActorFrame,
  size: number,
  emotions: EmotionOverrides | undefined,
  motion: MotionOverrides | null,
): string {
  // The static path has no previous frame to keep, so an unknown name lands on
  // the documented default. There is no hook here either: this function is a
  // pure string builder that a server may call thousands of times, and a
  // callback parameter would be observability nobody asked for. Callers that
  // want to know can validate first — `sanitizeFrame` is exported.
  const given = { ...defaultFrame(spec.slug), ...sanitizeFrame(frame) }
  given.gaze ??= { x: 0, y: 0 }
  frame = clampFrame(given)
  size = validSize(size, 120)
  const emotion = resolveEmotion(frame.emotion, emotions)
  const { grads, art, layers, mouth } = spec.render({ emotion, intensity: frame.intensity })
  if (!layers && !art) return ''
  const viseme = VISEMES[frame.viseme]
  const mouthMarkup = drawMouth(mouth, viseme, frame.mouthOpen, {
    mouth: emotion.mouth, intensity: frame.intensity, size: mouthSize(spec), full: spec.mouths === 'full', lip: spec.lipColor,
  })
  const mark = faceMark(emotion.mark, spec.eyes.x[0], spec.eyes.x[1], spec.eyes.y, spec.eyes.r)

  const settings = motion && resolveMotion(spec.motion, motion)
  const rest = settings && restState(frame, {
    has: (l) => !!layers?.[l],
    eyeRadius: spec.eyes.r,
    motion: settings,
    posture: spec.posture,
    emotions,
  })
  const pose: PoseOf = (t) => {
    const p = rest?.poses[t]
    const tf = p ? poseToTransform(p) : 'none'
    return tf === 'none' ? '' : `transform:${tf}`
  }

  const shadow = layers ? layerG('lyr-shadow', layers.shadow, '', pose('shadow')) : ''
  const inner = layers ? buildLayers(layers, pose, spec.stacking) : art
  let body =
    `${shadow}<g class="rig-root"${carrier('root', pose)}><g class="rig-body"${carrier('body', pose)}>` +
    `<g class="rig-mood">${inner}</g></g></g>`
  let defs = grads
  // The class is what a mounted rig finds it by: there the id is made unique.
  let mouthAttr = ' class="mouthG"'
  if (rest) {
    body = bakeFace(body, rest, emotion.wide * Math.max(0, Math.min(1, frame.intensity)))
    defs = bakeShade(grads, rest.shade * (settings.depth ? settings.depth.shade : 0))
    if (rest.faceX) mouthAttr += styleAttr(`transform:translate(${rest.faceX.toFixed(3)}px,0px)`)
  }
  const mounted = body.replace('<g id="mouthG"></g>', `<g id="mouthG"${mouthAttr}>${mouthMarkup}</g>${mark}`)
  const flip = frame.facing === 'left' ? ' transform="scale(-1,1) translate(-200,0)"' : ''
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" ` +
    `style="--lidfill:${spec.lidColor}" data-character="${spec.slug}">` +
    `<defs>${defs}</defs>` +
    `<g class="rig-flip"${flip}>${mounted}</g>` +
    `</svg>`
  )
}

/** A posed outer carrier's style, its pivot with it. */
function carrier(t: 'root' | 'body', pose: PoseOf): string {
  const tf = pose(t)
  return tf ? styleAttr(`transform-origin:${CARRIER_ORIGIN[t]}`, tf) : ''
}

/**
 * The face's hooks, as the rig writes them: the irises look, the brows lift,
 * and when the head turns the eyes and brows slide across it with the mouth.
 * `wide` is the eye widen already scaled by intensity, which the slide has to
 * be composed with.
 */
function bakeFace(svg: string, rest: RestState, wide: number): string {
  const { iris, browY, faceX } = rest
  if (iris.x || iris.y) {
    svg = svg.split('<g class="iris"').join(`<g class="iris" style="transform:translate(${iris.x}px,${iris.y}px)"`)
  }
  if (browY || faceX) {
    const slide = faceX ? `translateX(${faceX.toFixed(3)}px) ` : ''
    svg = svg.split('<g class="browsG"').join(`<g class="browsG" style="transform:${slide}translateY(${browY}px)"`)
  }
  if (faceX) {
    const s = eyeWidenScale(wide)
    svg = svg.replace(
      /<g class="eyeG" data-cx="([^"]*)" data-cy="([^"]*)"(?: transform="[^"]*")?( data-shut="1")?>/g,
      (tag, cx: string, cy: string, shut?: string) => {
        const x = Number(cx)
        const y = Number(cy)
        if (!Number.isFinite(x) || !Number.isFinite(y)) return tag
        return `<g class="eyeG" data-cx="${cx}" data-cy="${cy}" transform="translate(${faceX.toFixed(3)} 0) ${eyeWidenTransform(x, y, s)}"${shut ?? ''}>`
      })
  }
  return svg
}

/**
 * Slide each radial gradient's highlight against the turn by `v` percent, as
 * the rig does: only a percentage (or default 50%) centre moves.
 */
function bakeShade(defs: string, amount: number): string {
  const v = Math.round(amount * 100) / 100
  if (v === 0) return defs
  return defs.replace(/<radialGradient\b[^>]*>/g, (tag) => {
    const m = /\scx="([^"]*)"/.exec(tag)
    if (!m) return tag.replace('<radialGradient', `<radialGradient cx="${(50 - v).toFixed(2)}%"`)
    const pct = /^(-?[\d.]+)%$/.exec(m[1] ?? '')
    return pct ? tag.replace(m[0], ` cx="${(Number(pct[1]) - v).toFixed(2)}%"`) : tag
  })
}
