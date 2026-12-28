import { ROBO_SCULPT, ROBO_TONE } from './robo3d.js'
import { eyes, brows } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { clapBeats } from '../gestures.js'
import { mirrored, crossed, raised, level } from './arm-poses.js'

const LID = { cover: 0.74, line: 0.15 }
/** the one edge colour, and its width */
const EDGE = 'stroke="#2a2478" stroke-width="1.5" stroke-linejoin="round"'

const wheel = (cx: number): string =>
  `<circle cx="${cx}" cy="171.5" r="8" fill="#c7d2fe" stroke="#17144a" stroke-width="1.5"/><circle cx="${cx}" cy="171.5" r="2.6" fill="#4338ca"/>`

/** A jointed arm ending in a two-finger claw; `side` 1 is the near (right) one. */
function arm(side: 1 | -1): string {
  const x = (v: number): number => 100 + (v - 100) * side
  const tube = `M${x(140)} 122L${x(151)} 138L${x(154)} 153`
  const claw =
    `M${x(149)} 152C${x(142)} 155 ${x(142)} 167 ${x(150)} 170L${x(152)} 165C${x(149)} 163 ${x(149)} 159 ${x(153)} 158` +
    `C${x(157)} 158 ${x(160)} 162 ${x(158)} 165L${x(162)} 169C${x(168)} 163 ${x(164)} 151 ${x(155)} 150Z`
  // polished metal, so the hands stand out against the body when they meet
  const fill = side > 0 ? 'url(#rbM)' : '#b4bdf5'
  return (
    `<path d="${tube}" fill="none" stroke="#2a2478" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${tube}" fill="none" stroke="#818cf8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${x(151)}" cy="138" r="6.5" fill="#4f46e5" ${EDGE}/>` +
    `<path d="${claw}" fill="${fill}" ${EDGE}/>` +
    `<circle cx="${x(140)}" cy="122" r="8" fill="#4f46e5" ${EDGE}/><circle cx="${x(140)}" cy="122" r="2.6" fill="#c7d2fe"/>`
  )
}

/**
 * Robo — a small helper robot: a boxy head with a glass face screen on a drawn
 * neck, a body with a chest light, two jointed arms, and a wheeled base. It is
 * the roster's first machine with a face *and* limbs, so it answers the
 * authoring questions differently from Charkhi:
 *
 * - **A `head` layer, because there is a neck.** The neck is a separate drawn
 *   form (torso art) and the head box sits on it, so the head/body line is the
 *   head box's bottom edge at y=102 — measured off the drawing, the same kind
 *   of answer Ava's collar gives. The neck runs from y=90 to y=112, so it
 *   stays tucked under the head across the posture `headDrop` range in both
 *   directions instead of showing a gap.
 * - **Arm layers on drawn shoulder bolts.** Each arm's `origin` is the centre
 *   of the bolt circle drawn on the body side, `[60, 122]` and `[140, 122]`.
 *   The arms are real joints that swing, so wave/point/clap/shrug use them
 *   rather than falling back to the body.
 * - **`earL`/`earR` reused for twin antennas**, as Charkhi does: `ears` on
 *   `PostureSpec` is documented as "ear / antenna / tuft angle". Each root is
 *   an on-curve point of the head path's flat top edge (`H` from x=72 to
 *   x=128 at y=36), `[82, 36]` and `[118, 36]`. Because the stalks stand up
 *   from a flat edge, it would take a droop near 90° before a tip crossed back
 *   under the edge, far past the posture range below.
 * - **`roll` only.** The base is a wheel housing, static art in `torso` like
 *   Charkhi's wheels. The arms make `fly` structurally drivable, but a robot
 *   flapping its arms to hover is the "structurally capable, semantically
 *   wrong" case `gaits` exists for, so it is not declared.
 */
export const robo: CharacterSpec = {
  slug: 'robo', name: 'Robo', role: 'Questions',
  eyes: { x: [80, 120], y: 68, r: 11 }, lidColor: '#e0f7fa', browColor: '#1e1b4b',
  gaits: ['roll'],
  // Metal does not slump much, so spine travel stays small and the feeling
  // lives in the head, the antennas and the arms instead.
  posture: {
    proud: { headDrop: -3 },
    sad: { spine: 3, sink: 1, headDrop: 4, ears: 16, arms: 14 },
    sleepy: { spine: 1, sink: 2, headTilt: 10, ears: 10, arms: 8 },
    excited: { spine: -2, ears: -14, arms: -20 },
    happy: { ears: -8, arms: -8 },
    thinking: { headTilt: -6, ears: 6 },
    surprised: { ears: -16, arms: -10 },
  },
  // Read off the layers below. The head is a rounded box, so the face is a
  // nearly flat screen: its centre is put far behind it (z −100), which keeps
  // the features looking straight out. The screen's front is at z≈27, so the
  // eyes, brows and mouth sit at z 28.
  // The arms lie over the body so a hug and a clap are seen. A clap brings the
  // claws together on the chest; the raised gestures use the shared poses, which
  // carry these arms beside the head.
  stacking: { front: ['farArm', 'nearArm'] },
  gestureArms: {
    clap: mirrored(clapBeats({ rot: -44, y: -4 }, { rot: -78, y: -8 })),
    hug: crossed,
    wave: raised(23, 9, 0),
    point: level(23, 0, -4, 1.05),
  },
  body3d: {
    layers: {
      farArm: {
        pivot: [60, 122, 0],
        parts: [
          { shape: 'capsule', at: [52, 137, 0], size: [5, 24, 5], rot: [0, 0, 28], color: '#6366f1' },
          { shape: 'torus', at: [44, 160, 0], size: [6, 2.2, 200], rot: [0, 0, 10], color: '#6366f1' },
        ],
      },
      torso: {
        pivot: [100, 162, 0],
        parts: [
          { shape: 'box', at: [100, 136, 0], size: [40, 28, 26], color: '#818cf8' },
          { shape: 'box', at: [100, 101, -2], size: [10, 11, 8], color: '#4338ca' },
          { shape: 'capsule', at: [100, 171, 0], size: [11, 38, 14], rot: [0, 0, 90], color: '#312e81' },
          { shape: 'box', at: [100, 134, 26], size: [20, 14, 1.5], color: '#312e81' },
          { shape: 'sphere', at: [100, 134, 28], size: [8, 8, 3], color: '#22d3ee' },
          { shape: 'sphere', at: [60, 122, 0], size: [6, 6, 6], color: '#4338ca' },
          { shape: 'sphere', at: [140, 122, 0], size: [6, 6, 6], color: '#4338ca' },
        ],
      },
      nearArm: {
        pivot: [140, 122, 0],
        parts: [
          { shape: 'capsule', at: [148, 137, 0], size: [5, 24, 5], rot: [0, 0, -28], color: '#818cf8' },
          { shape: 'torus', at: [156, 160, 0], size: [6, 2.2, 200], rot: [0, 0, 10], color: '#818cf8' },
        ],
      },
      earL: {
        pivot: [82, 36, -2],
        parts: [
          { shape: 'capsule', at: [79, 27, -2], size: [1.75, 15, 1.75], rot: [0, 0, -18], color: '#4338ca' },
          { shape: 'sphere', at: [76, 16, -2], size: [5.5, 5.5, 5.5], color: '#22d3ee' },
        ],
      },
      earR: {
        pivot: [118, 36, -2],
        parts: [
          { shape: 'capsule', at: [121, 27, -2], size: [1.75, 15, 1.75], rot: [0, 0, 18], color: '#4338ca' },
          { shape: 'sphere', at: [124, 16, -2], size: [5.5, 5.5, 5.5], color: '#22d3ee' },
        ],
      },
      head: {
        pivot: [100, 102, 0],
        parts: [
          { shape: 'box', at: [100, 69, 0], size: [50, 33, 26], color: '#818cf8' },
          { shape: 'box', at: [100, 69, 25], size: [40, 25, 2], color: '#e0f7fa' },
          { shape: 'sphere', at: [48, 70, 0], size: [7, 7, 7], color: '#4338ca' },
          { shape: 'sphere', at: [152, 70, 0], size: [7, 7, 7], color: '#4338ca' },
        ],
      },
    },
    face: {
      layer: 'head',
      center: [100, 69, -100],
      eyes: { z: 28, iris: '#312e81' },
      brows: { y: 54, z: 28 },
      mouth: { x: 100, y: 86, z: 28, color: '#3730a3' },
    },
    shadow: 46,
    tone: ROBO_TONE,
    sculpt: ROBO_SCULPT,
  },
  render({ emotion, intensity }) {
    const e = eyes(80, 120, 68, 11, 'rbIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes, LID)
    const b = brows(80, 120, 52, emotion.brow, '#1e1b4b')
    const antenna = (x0: number, tx: number): string =>
      `<path d="M${x0} 36 L${tx} 18" stroke="#2a2478" stroke-width="4.5" stroke-linecap="round"/>` +
      `<circle cx="${tx}" cy="16" r="6" fill="url(#rbL)" ${EDGE}/>` +
      `<circle cx="${tx - 1.8}" cy="14.2" r="1.8" fill="#fff" opacity=".85"/>`
    const head = 'M72 36 H128 C142 36 150 44 150 58 V82 C150 95 142 102 128 102 H72 C58 102 50 95 50 82 V58 C50 44 58 36 72 36 Z'
    const ear = (x: number): string =>
      `<rect x="${x - 7}" y="58" width="14" height="24" rx="6" fill="#4f46e5" ${EDGE}/>` +
      `<path d="M${x - 3} 66h6M${x - 3} 73h6" stroke="#a5b4fc" stroke-width="1.8" stroke-linecap="round"/>`
    const bolt = (x: number, y: number): string =>
      `<circle cx="${x}" cy="${y}" r="2.2" fill="#c7d2fe" stroke="#2a2478" stroke-width="1"/>`
    return {
      grads: `
      <linearGradient id="rbB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4dcff"/><stop offset=".5" stop-color="#818cf8"/><stop offset="1" stop-color="#4f46e5"/></linearGradient>
      <linearGradient id="rbM" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#c7d2fe"/><stop offset="1" stop-color="#8b95e8"/></linearGradient>
      <linearGradient id="rbG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0fdff"/><stop offset="1" stop-color="#b2ebf2"/></linearGradient>
      <radialGradient id="rbL" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#cffafe"/><stop offset=".5" stop-color="#22d3ee"/><stop offset="1" stop-color="#0891b2"/></radialGradient>
      <radialGradient id="rbIris" cx="38%" cy="28%" r="76%"><stop offset="0" stop-color="#5a6fd8"/><stop offset=".55" stop-color="#312e81"/><stop offset="1" stop-color="#14123a"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="188" rx="46" ry="7" fill="#000" opacity=".11"/>` },
        farArm: { origin: [60, 122], art: arm(-1) },
        torso: {
          // Where the body sits on the wheel housing; a spine lean pivots here.
          origin: [100, 162],
          art:
            // tread base with three wheels
            `<rect x="66" y="159" width="68" height="25" rx="12.5" fill="#2f2b78" stroke="#17144a" stroke-width="1.5"/>` +
            wheel(81) + wheel(100) + wheel(119) +
            `<rect x="90" y="96" width="20" height="16" rx="3" fill="#4f46e5" ${EDGE}/>` +
            `<path d="M91 105h18" stroke="#a5b4fc" stroke-width="2"/>` +
            `<rect x="60" y="108" width="80" height="56" rx="16" fill="url(#rbB)" ${EDGE}/>` +
            `<path d="M66 132C66 120 72 113 86 113" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3.5" stroke-linecap="round"/>` +
            `<rect x="77" y="117" width="46" height="34" rx="8" fill="#2f2b78" stroke="#c7d2fe" stroke-width="2"/>` +
            `<circle cx="100" cy="131" r="8.5" fill="url(#rbL)"/><circle cx="97.4" cy="128.4" r="2.4" fill="#fff" opacity=".9"/>` +
            `<circle cx="89" cy="145" r="2.4" fill="#fbbf24"/><circle cx="100" cy="145" r="2.4" fill="#34d399"/><circle cx="111" cy="145" r="2.4" fill="#f472b6"/>` +
            `<path d="M84 157h32" stroke="#3730a3" stroke-width="2.4" stroke-linecap="round"/>` +
            bolt(68, 156) + bolt(132, 156),
        },
        nearArm: { origin: [140, 122], art: arm(1) },
        earL: { origin: [82, 36], art: antenna(82, 76) },
        earR: { origin: [118, 36], art: antenna(118, 124) },
        head: {
          // The bottom edge of the head box, where it sits on the drawn neck.
          origin: [100, 102],
          art:
            ear(48) + ear(152) +
            `<path d="${head}" fill="url(#rbB)" ${EDGE}/>` +
            `<path d="M55 58C55 48 61 41 74 41H92" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="3" stroke-linecap="round"/>` +
            `<rect x="58" y="43" width="84" height="56" rx="17" fill="#3730a3"/>` +
            `<rect x="61" y="46" width="78" height="50.5" rx="14" fill="url(#rbG)"/>` +
            `<path d="M66 60C67 53 72 50 79 50" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>` +
            e + b +
            `<ellipse cx="70" cy="83" rx="5.5" ry="3.5" fill="#f472b6" opacity=".5"/><ellipse cx="130" cy="83" rx="5.5" ry="3.5" fill="#f472b6" opacity=".5"/>` +
            `<g id="mouthG"></g>`,
        },
      },
      mouth: { cx: 100, cy: 86, color: '#3730a3' },
    }
  },
}
