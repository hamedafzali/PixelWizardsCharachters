import { eyes, brows } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { clapBeats } from '../gestures.js'
import { raised, level } from './arm-poses.js'
import { PASHMAK_SCULPT, PASHMAK_TONE } from './pashmak3d.js'

const LID = { cover: 0.74, line: 0.15 }
/** the one edge colour, and its width */
const EDGE = 'stroke="#8294ad" stroke-width="1.5" stroke-linejoin="round"'

const HEAD =
  'M100 40C125 40 142 56 142 78C142 83 141 86 140 89Q148 92 147 97Q143 98 139 98Q144 103 141 107Q135 107 130 108' +
  'C122 116 112 119 100 119C88 119 78 116 70 108Q65 107 59 107Q56 103 61 98Q57 98 53 97Q52 92 60 89C59 86 58 83 58 78C58 56 75 40 100 40Z'
const BODY = 'M100 104C124 104 139 123 142 144C145 167 128 179 100 179C72 179 55 167 58 144C61 123 76 104 100 104Z'

/**
 * A front paw on its arm; `side` 1 is the near (right) one. The shoulder has no
 * edge and takes the torso's own fill in user space, so it belongs to the body
 * at rest and turns about a point inside it when the paw lifts.
 */
function arm(side: 1 | -1, paw: string): string {
  const x = (v: number): number => 100 + (v - 100) * side
  const fur =
    `M${x(116)} 129C${x(117)} 121 ${x(128)} 120 ${x(133)} 127C${x(135)} 130 ${x(136)} 132 ${x(137)} 135L${x(143)} 150C${x(147)} 160 ${x(141)} 166 ${x(134)} 165` +
    `C${x(126)} 165 ${x(123)} 158 ${x(125)} 150C${x(124)} 143 ${x(120)} 137 ${x(117)} 134C${x(116)} 132 ${x(116)} 130 ${x(116)} 129Z`
  return (
    `<path d="${fur}" fill="url(#pkB)"/><path d="${fur}" fill="url(#pkCo)"/>` +
    // the far one a shade darker, from nothing at the shoulder
    (side < 0 ? `<path d="${fur}" fill="url(#pkFar)"/>` : '') +
    `<path d="M${x(134)} 128.5C${x(135.5)} 131 ${x(136)} 133 ${x(137)} 135L${x(143)} 150C${x(147)} 160 ${x(141)} 166 ${x(134)} 165C${x(126)} 165 ${x(123)} 158 ${x(125)} 150C${x(124.5)} 145 ${x(123)} 141.5 ${x(121)} 138.5" fill="none" ${EDGE} stroke-linecap="round"/>` +
    `<path d="M${x(125)} 150C${x(131)} 147 ${x(138)} 147 ${x(143)} 150C${x(147)} 160 ${x(141)} 166 ${x(134)} 165C${x(126)} 165 ${x(123)} 158 ${x(125)} 150Z" fill="${paw}" ${EDGE}/>` +
    `<path d="M${x(131)} 159v5M${x(137)} 159v5" stroke="#8294ad" stroke-width="1.1" stroke-linecap="round"/>`
  )
}

/** A hind foot peeping out under the body. */
function foot(cx: number, fill: string): string {
  return (
    `<ellipse cx="${cx}" cy="178" rx="14" ry="8.5" fill="${fill}" ${EDGE}/>` +
    `<path d="M${cx - 4} 181v4.5M${cx + 4} 181v4.5" stroke="#8294ad" stroke-width="1.1" stroke-linecap="round"/>`
  )
}

/**
 * Pashmak, a fluffy grey-blue kitten. Three things read it at 64 px: the two
 * pink-lined ears, the round head and the white-tipped plume of a tail.
 * The head is one round mass with short cheek fluff over a small body, with front paws that meet for a
 * clap or a hug and two hind feet.
 */
export const pashmak: CharacterSpec = {
  slug: 'pashmak', name: 'Pashmak', role: 'Stories',
  eyes: { x: [82, 118], y: 76, r: 11 }, lidColor: '#d9e2ee', browColor: '#5a6b80',
  lid: LID,
  // A kitten walks. Its front paws sit in the arm slots, which would satisfy the
  // wingbeat's structural check, so `fly` is withheld here.
  gaits: ['walk'],
  posture: {
    sad: { spine: 4, sink: 4, ears: 34, tail: 12 },
    sleepy: { spine: 2, sink: 7, ears: 20 },
    excited: { spine: -2, ears: -20, tail: -20 },
    surprised: { spine: -3, ears: -18, headDrop: -1 },
    proud: { spine: -4, sink: -3, headDrop: -2 },
    happy: { ears: -10, tail: -14 },
  },
  // Both paws come in front of the belly, so a clap and a hug are seen.
  stacking: { front: ['farArm', 'nearArm'] },
  gestureArms: {
    clap: {
      'lyr-farArm': clapBeats({ rot: -70 }, { rot: -36 }),
      'lyr-nearArm': clapBeats({ rot: 70 }, { rot: 36 }),
    },
    hug: {
      'lyr-farArm': [{ rot: 30 }, { rot: 28 }, { rot: -90 }, { rot: -96 }, { rot: -92 }, { rot: -96 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -30 }, { rot: -28 }, { rot: 90 }, { rot: 96 }, { rot: 92 }, { rot: 96 }, { rot: 0 }],
    },
    wave: raised(27, 12, 0, 1.18),
    point: level(27),
  },
  body3d: {
    layers: {
      tail: {
        pivot: [148, 154, -14],
        parts: [{ shape: 'sphere', at: [166, 132, -16], size: [12, 27, 12], rot: [0, 0, 40], color: '#c1cddc' }],
      },
      farArm: {
        pivot: [77, 130, 12],
        parts: [
          { shape: 'capsule', at: [69, 142, 28], size: [7.5, 18, 7.5], rot: [0, 0, -18], color: '#a9b9cd' },
          { shape: 'sphere', at: [64, 156, 32], size: [9, 7, 8], color: '#e3eaf3' },
        ],
      },
      farLeg: {
        pivot: [86, 164, 2],
        parts: [{ shape: 'sphere', at: [82, 179, 6], size: [13, 8, 15], color: '#dde5ef' }],
      },
      torso: {
        pivot: [100, 176, 0],
        parts: [
          { shape: 'sphere', at: [100, 142, 0], size: [45, 36, 34], color: '#c1cddc' },
          { shape: 'sphere', at: [100, 152, 18], size: [28, 20, 15], color: '#f6f9fc' },
        ],
      },
      nearLeg: {
        pivot: [114, 164, 2],
        parts: [{ shape: 'sphere', at: [118, 179, 10], size: [13, 8, 15], color: '#f6f9fc' }],
      },
      nearArm: {
        pivot: [123, 130, 12],
        parts: [
          { shape: 'capsule', at: [131, 142, 28], size: [7.5, 18, 7.5], rot: [0, 0, 18], color: '#c9d5e4' },
          { shape: 'sphere', at: [136, 156, 32], size: [9, 7, 8], color: '#f6f9fc' },
        ],
      },
      earL: {
        pivot: [79, 45, -2],
        parts: [
          { shape: 'cone', at: [71, 33, -4], size: [14, 34, 8], rot: [0, 0, -22], color: '#c9d5e4' },
          { shape: 'cone', at: [73, 36, 2], size: [8, 26, 3], rot: [0, 0, -22], color: '#f37cb9', noOutline: true },
        ],
      },
      earR: {
        pivot: [121, 45, -2],
        parts: [
          { shape: 'cone', at: [129, 33, -4], size: [14, 34, 8], rot: [0, 0, 22], color: '#c9d5e4' },
          { shape: 'cone', at: [127, 36, 2], size: [8, 26, 3], rot: [0, 0, 22], color: '#f37cb9', noOutline: true },
        ],
      },
      head: {
        pivot: [100, 114, 0],
        parts: [
          { shape: 'sphere', at: [100, 80, 0], size: [43, 41, 38], color: '#c9d5e4' },
          // cheek tufts, out and down like the drawing's
          { shape: 'cone', at: [62, 94, 6], size: [9, 15, 8], rot: [0, 0, -120], color: '#c9d5e4' },
          { shape: 'cone', at: [138, 94, 6], size: [9, 15, 8], rot: [0, 0, 120], color: '#c9d5e4' },
          { shape: 'sphere', at: [100, 94, 26], size: [22, 15, 13], color: '#f6f9fc' },
          { shape: 'sphere', at: [101, 92, 38], size: [6, 4, 3], color: '#ff6f9d' },
          { shape: 'sphere', at: [76, 90, 30], size: [6.5, 4.2, 1.2], rot: [0, -38, 0], color: '#fb6f92', flat: true, opacity: 0.4, noOutline: true },
          { shape: 'sphere', at: [124, 90, 30], size: [6.5, 4.2, 1.2], rot: [0, 38, 0], color: '#fb6f92', flat: true, opacity: 0.4, noOutline: true },
        ],
      },
    },
    face: {
      layer: 'head',
      center: [100, 80, 0],
      eyes: { z: 34, iris: '#3f8f78' },
      brows: { y: 60, z: 29 },
      mouth: { x: 100, y: 104, z: 40, color: '#3a4a5e' },
    },
    shadow: 50,
    sculpt: PASHMAK_SCULPT,
    tone: PASHMAK_TONE,
  },
  render({ emotion, intensity }) {
    const e = eyes(82, 118, 76, 11, 'pkIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes, LID)
      .replace(/(class="lidLo"[^>]*? cy=")[^"]*"/g, `$1${76 + 11 * 1.55}"`)
    const b = brows(82, 118, 59, emotion.brow, '#5a6b80')
    return {
      grads: `
      <radialGradient id="pkH" cx="40%" cy="26%" r="80%"><stop offset="0" stop-color="#f4f8fd"/><stop offset=".5" stop-color="#c9d5e4"/><stop offset="1" stop-color="#93a6be"/></radialGradient>
      <radialGradient id="pkB" gradientUnits="userSpaceOnUse" cx="92" cy="125" r="68"><stop offset="0" stop-color="#dfe7f1"/><stop offset=".55" stop-color="#c1cddc"/><stop offset="1" stop-color="#8b9db3"/></radialGradient>
      <radialGradient id="pkT" cx="42%" cy="28%" r="82%"><stop offset="0" stop-color="#dfe7f1"/><stop offset=".55" stop-color="#c1cddc"/><stop offset="1" stop-color="#8b9db3"/></radialGradient>
      <linearGradient id="pkFar" gradientUnits="userSpaceOnUse" x1="77" y1="130" x2="66" y2="154"><stop offset="0" stop-color="#5f7290" stop-opacity="0"/><stop offset="1" stop-color="#5f7290" stop-opacity=".14"/></linearGradient>
      <linearGradient id="pkC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e6eef8"/></linearGradient>
      <radialGradient id="pkEar" cx="50%" cy="24%" r="82%"><stop offset="0" stop-color="#ffb0da"/><stop offset="1" stop-color="#e94f9e"/></radialGradient>
      <radialGradient id="pkIris" cx="36%" cy="26%" r="80%"><stop offset="0" stop-color="#8fd6c0"/><stop offset=".55" stop-color="#3f8f78"/><stop offset="1" stop-color="#1e4a3c"/></radialGradient>
      <radialGradient id="pkCo" gradientUnits="userSpaceOnUse" cx="100" cy="134" r="52"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a4a5e" stop-opacity=".18"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="188" rx="50" ry="8" fill="#000" opacity=".10"/>` },
        // A plume that leaves the body low, swells and curls in at its white tip.
        tail: {
          origin: [148, 154],
          art:
            `<path d="M130 156C153 164 169.8 156 171.5 138C173.2 126 166.5 122 166.5 112C166.5 100 174.9 94 183.3 98C179.9 101 179.9 104 181.6 108C186.6 116 189.2 128 187.5 140C185 165 164.8 180 134 172Z" fill="url(#pkT)" ${EDGE}/>` +
            `<path d="M166.5 112C166.5 100 174.9 94 183.3 98C179.9 101 179.9 104 181.6 108C183.3 111 185 115 185.8 120L179.9 117L177.4 123L173.2 116L168.2 119C167.3 117 166.5 115 166.5 112Z" fill="url(#pkC)" ${EDGE}/>`,
        },
        farArm: { origin: [77, 130], art: arm(-1, '#e3eaf3') },
        farLeg: { origin: [86, 164], art: foot(82, '#dde5ef') },
        torso: {
          origin: [100, 176],
          art:
            `<path d="${BODY}" fill="url(#pkB)" ${EDGE}/>` +
            // the chest ruff, ending in points of fur
            `<path d="M100 112C112 112 119 128 119 147C119 156 117 162 114 165L111 161L106 171L100 165L94 171L89 161L86 165C83 162 81 156 81 147C81 128 88 112 100 112Z" fill="url(#pkC)"/>` +
            `<path d="${BODY}" fill="url(#pkCo)"/>`,
        },
        nearLeg: { origin: [114, 164], art: foot(118, '#f6f9fc') },
        nearArm: { origin: [123, 130], art: arm(1, '#f6f9fc') },
        // Each ear pivots at the middle of its own base.
        earL: {
          origin: [79, 45],
          art:
            `<path d="M62 68C57 52 57 36 62 26Q64 22 69 24C80 29 89 36 96 43Z" fill="url(#pkH)" ${EDGE}/>` +
            `<path d="M66 56C63 46 63 39 65 32C72 36 79 40 85 45C78 47 72 51 66 56Z" fill="url(#pkEar)"/>`,
        },
        earR: {
          origin: [121, 45],
          art:
            `<path d="M138 68C143 52 143 36 138 26Q136 22 131 24C120 29 111 36 104 43Z" fill="url(#pkH)" ${EDGE}/>` +
            `<path d="M134 56C137 46 137 39 135 32C128 36 121 40 115 45C122 47 128 51 134 56Z" fill="url(#pkEar)"/>`,
        },
        head: {
          origin: [100, 114],
          art: `<path d="${HEAD}" fill="url(#pkH)" ${EDGE}/>
      <path d="M97 39C98 47 99 53 100 57C101 53 102 47 103 39ZM86 42C87 47 89 51 92 54C92 49 91 45 91 40ZM114 42C113 47 111 51 108 54C108 49 109 45 109 40Z" fill="#8ba0bb"/>
      <ellipse cx="100" cy="101" rx="25" ry="15" fill="url(#pkC)"/>
      <ellipse cx="73" cy="92" rx="8" ry="5" fill="#fb6f92" opacity=".42"/><ellipse cx="127" cy="92" rx="8" ry="5" fill="#fb6f92" opacity=".42"/>
      ${e}
      ${b}
      <path d="M94 90.5Q100 87 106 90.5Q105 95 100 97Q95 95 94 90.5Z" fill="#ff6f9d" stroke="#c2416c" stroke-width="1" stroke-linejoin="round"/><ellipse cx="97.6" cy="90.6" rx="1.8" ry="1.1" fill="#fff" opacity=".7"/>
      <path d="M100 97v3" stroke="#5a6b80" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>
      <g id="mouthG"></g>
      <path d="M80 98Q68 95 53 93M80 102Q69 103 57 106M120 98Q132 95 147 93M120 102Q131 103 143 106" stroke="#7e93af" stroke-width="1.2" stroke-linecap="round" fill="none"/>`,
        },
      },
      mouth: { cx: 100, cy: 104, color: '#3a4a5e' },
    }
  },
}
