import { eyes, brows } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { clapBeats } from '../gestures.js'

const LID = { cover: 0.74, line: 0.15 }
/** the one edge colour, and its width */
const EDGE = 'stroke="#8a3a06" stroke-width="1.5" stroke-linejoin="round"'

const BODY = 'M100 100C126 100 141 119 141 143C141 167 123 182 100 182C77 182 59 167 59 143C59 119 74 100 100 100Z'
/** the head with its cheek tufts, closed for the fill; the edge leaves the chin open */
const HEAD = 'M100 38C124 38 142 56 142 80C142 88 140 93 137 98L148 102Q140 111 129 109C121 118 111 122 100 122C89 122 79 118 71 109Q60 111 52 102L63 98C60 93 58 88 58 80C58 56 76 38 100 38Z'
const CROWN = 'M71 109Q60 111 52 102L63 98C60 93 58 88 58 80C58 56 76 38 100 38C124 38 142 56 142 80C142 88 140 93 137 98L148 102Q140 111 129 109'

/** One crest plume with its quill. */
const plume = (d: string, quill: string, fill: string): string =>
  `<path d="${d}" fill="url(#${fill})" ${EDGE}/><path d="${quill}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>`

/** One tail feather from its root at (100, 138), swung `rot` degrees from straight down. */
function tailFeather(rot: number, len: number, fill: string): string {
  const y = (f: number): number => Math.round(138 + len * f)
  return (
    `<g transform="rotate(${rot} 100 138)">` +
    `<path d="M100 138C112 ${y(0.3)} 120 ${y(0.74)} 100 ${y(1)}C80 ${y(0.74)} 88 ${y(0.3)} 100 138Z" fill="url(#${fill})" ${EDGE}/>` +
    `<ellipse cx="100" cy="${y(0.78)}" rx="4" ry="6" fill="#fff3d6"/>` +
    `</g>`
  )
}

/**
 * A wing: three long flight feathers under an orange covert. `side` 1 is the
 * near (right) one.
 */
function wing(side: 1 | -1): string {
  const x = (v: number): number => 100 + (v - 100) * side
  const teal =
    `M${x(126)} 129C${x(138)} 132 ${x(154)} 142 ${x(158)} 160C${x(144)} 159 ${x(130)} 150 ${x(124)} 138Z`
  const gold =
    `M${x(128)} 125C${x(146)} 126 ${x(168)} 136 ${x(172)} 156C${x(157)} 157 ${x(137)} 147 ${x(127)} 135Z`
  const red =
    `M${x(128)} 122C${x(150)} 117 ${x(176)} 126 ${x(182)} 145C${x(170)} 149 ${x(148)} 142 ${x(130)} 132Z`
  const covert =
    `M${x(124)} 126C${x(126)} 116 ${x(144)} 115 ${x(155)} 122C${x(162)} 126 ${x(166)} 132 ${x(167)} 138` +
    `Q${x(158)} 136 ${x(154)} 139Q${x(152)} 144 ${x(143)} 144Q${x(142)} 139 ${x(135)} 139C${x(128)} 136 ${x(124)} 132 ${x(124)} 126Z`
  return (
    `<path d="${teal}" fill="url(#smT)" ${EDGE}/>` +
    `<path d="${gold}" fill="url(#smY)" ${EDGE}/>` +
    `<path d="${red}" fill="url(#smR)" ${EDGE}/>` +
    `<path d="${covert}" fill="url(#smW)" ${EDGE}/>` +
    `<path d="M${x(131)} 122Q${x(142)} 118 ${x(152)} 122M${x(137)} 129Q${x(147)} 129 ${x(156)} 133" fill="none" stroke="#ffd9a0" stroke-width="2.4" stroke-linecap="round"/>`
  )
}

/** A bird's foot, three toes forward. */
function talon(x: number): string {
  const d = `M${x} 178v8M${x} 183q-7 1 -10 8M${x} 183v10M${x} 183q7 1 10 8`
  return (
    `<path d="${d}" fill="none" stroke="#8a4a00" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="#f5a400" stroke-width="4.4" stroke-linecap="round"/>`
  )
}

/**
 * Simorgh, a young phoenix and the roster's guide. It reads at 64 px by three
 * crest plumes, two layered wings held out with red, gold and teal tips, and a
 * fan of tail feathers. Every feather is opaque, so the outline is solid.
 *
 * - The crest stays inside `head`, not `earL`/`earR`: three plumes are not a
 *   mirrored pair.
 * - The tail pivot is `[100, 132]`, level with the wings, not at the feathers'
 *   centre: `pet.ts` reads the `back` and `tail` zones off these origins and
 *   they must stay 40 units apart.
 * - The head turns over the body on one shared fill, so no neck line shows.
 */
export const simorgh: CharacterSpec = {
  slug: 'simorgh', name: 'Simorgh', role: 'Guide',
  eyes: { x: [81, 119], y: 76, r: 12.5 }, lidColor: '#fbb26a', browColor: '#9a3f06',
  lid: LID,
  // `nearArm`/`farArm` satisfy `GAITS.fly.requires`, so this is no longer the
  // CSS fallback — it is phase-driven like Boomi. No `walk`: there is still no
  // `farLeg`/`nearLeg` layer (a phoenix does not walk in this rig), so that
  // gait keeps taking the CSS body animation, unchanged from before.
  gaits: ['fly'],
  // Read off the layers below. The head is a 42-radius ball at (100, 80): the
  // eyes at (±19, −4) sit at z≈33, the brows 22 higher at z≈27 and the beak
  // 20 lower at z≈34. The tail fans out behind the body and the crest
  // feathers rise from the back of the crown.
  // The long crest and tail leave the frame at the shared preset's extremes.
  posture: {
    sad: { spine: 6, tail: 10 },
    sleepy: { sink: 4, tail: 6 },
    proud: { headDrop: -3 },
  },
  // Both wings pivot at the edge of the body and pass behind the head, so a
  // raised wing never covers the face; the far one still lies over the body,
  // which is what shows a hug and a clap. Long wings held out need smaller
  // raises than the shared arm poses, and meeting poses that swing further in.
  stacking: { front: ['farArm'] },
  gestureArms: {
    clap: {
      'lyr-farArm': clapBeats({ rot: -110 }, { rot: -80 }),
      'lyr-nearArm': clapBeats({ rot: 110 }, { rot: 80 }),
    },
    hug: {
      'lyr-farArm': [{ rot: 30 }, { rot: 28 }, { rot: -104 }, { rot: -110 }, { rot: -106 }, { rot: -110 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -30 }, { rot: -28 }, { rot: 104 }, { rot: 110 }, { rot: 106 }, { rot: 110 }, { rot: 0 }],
    },
    wave: {
      'lyr-nearArm': [{ rot: -70 }, { rot: -42 }, { rot: -76 }, { rot: -46 }, { rot: 0 }],
    },
    cheer: {
      'lyr-farArm': [{ rot: 66 }, { rot: 44 }, { rot: 72 }, { rot: 46 }, { rot: 66 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -66 }, { rot: -44 }, { rot: -72 }, { rot: -46 }, { rot: -66 }, { rot: 0 }],
    },
    stretch: {
      'lyr-farArm': [{ rot: 30 }, { rot: 66 }, { rot: 72 }, { rot: 68 }, { rot: 28 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -30 }, { rot: -66 }, { rot: -72 }, { rot: -68 }, { rot: -28 }, { rot: 0 }],
    },
    highfive: {
      'lyr-nearArm': [{ rot: -56 }, { rot: -64 }, { rot: -72 }, { rot: -60 }, { rot: -64 }, { rot: 0 }],
    },
  },
  body3d: {
    layers: {
      tail: {
        pivot: [100, 132, -16],
        parts: [
          { shape: 'sphere', at: [54, 152, -18], size: [30, 12, 5], rot: [0, 0, -32], color: '#ef4444' },
          { shape: 'sphere', at: [74, 162, -17], size: [30, 11, 5], rot: [0, 0, -16], color: '#f97316' },
          { shape: 'sphere', at: [100, 166, -16], size: [30, 11, 5], color: '#eab308' },
          { shape: 'sphere', at: [126, 162, -17], size: [30, 11, 5], rot: [0, 0, 16], color: '#22c55e' },
          { shape: 'sphere', at: [146, 152, -18], size: [30, 12, 5], rot: [0, 0, 32], color: '#3b82f6' },
        ],
      },
      farArm: {
        pivot: [69, 128, -10],
        parts: [
          { shape: 'sphere', at: [52, 128, -10], size: [24, 13, 8], rot: [0, 0, -20], color: '#fb923c' },
          { shape: 'sphere', at: [54, 126, -5], size: [17, 9, 3], rot: [0, 0, -20], color: '#fdba74', noOutline: true },
        ],
      },
      torso: {
        pivot: [100, 176, 0],
        parts: [
          { shape: 'sphere', at: [100, 140, 0], size: [40, 42, 34], color: '#f4820f' },
          { shape: 'sphere', at: [100, 146, 18], size: [26, 30, 16], color: '#ffe8bd' },
          { shape: 'capsule', at: [84, 186, 4], size: [2, 8, 2], color: '#d97706' },
          { shape: 'capsule', at: [116, 186, 4], size: [2, 8, 2], color: '#d97706' },
        ],
      },
      nearArm: {
        pivot: [131, 128, 10],
        parts: [
          { shape: 'sphere', at: [148, 128, 10], size: [24, 13, 8], rot: [0, 0, 20], color: '#fb923c' },
          { shape: 'sphere', at: [146, 126, 15], size: [17, 9, 3], rot: [0, 0, 20], color: '#fdba74', noOutline: true },
        ],
      },
      head: {
        pivot: [100, 112, 0],
        parts: [
          { shape: 'sphere', at: [100, 80, 0], size: [42, 42, 38], color: '#f9852f' },
          { shape: 'sphere', at: [84, 30, -8], size: [7, 18, 5], rot: [0, 0, -16], color: '#ef4444' },
          { shape: 'sphere', at: [100, 26, -8], size: [7, 20, 5], color: '#eab308' },
          { shape: 'sphere', at: [116, 30, -8], size: [7, 18, 5], rot: [0, 0, 16], color: '#3b82f6' },
          { shape: 'sphere', at: [72, 94, 30], size: [8, 5, 1.2], rot: [0, -40, 0], color: '#fca5a5', flat: true, opacity: 0.5, noOutline: true },
          { shape: 'sphere', at: [128, 94, 30], size: [8, 5, 1.2], rot: [0, 40, 0], color: '#fca5a5', flat: true, opacity: 0.5, noOutline: true },
        ],
      },
    },
    face: {
      layer: 'head',
      center: [100, 80, 0],
      eyes: { z: 33, iris: '#3a2410' },
      brows: { y: 58, z: 27 },
      mouth: { x: 100, y: 100, z: 34, color: '#e0850e' },
    },
    shadow: 52,
  },
  render({ emotion, intensity }) {
    const e = eyes(81, 119, 76, 12.5, 'smIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes, LID)
    const b = brows(81, 119, 56, emotion.brow, '#9a3f06')
    return {
      grads: `
      <radialGradient id="smB" gradientUnits="userSpaceOnUse" cx="80" cy="62" r="136"><stop offset="0" stop-color="#ffd9a0"/><stop offset=".42" stop-color="#f9852f"/><stop offset=".82" stop-color="#e86d12"/><stop offset="1" stop-color="#c05a0c"/></radialGradient>
      <linearGradient id="smC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6de"/><stop offset="1" stop-color="#fdd58f"/></linearGradient>
      <linearGradient id="smR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a5c"/><stop offset="1" stop-color="#c81e1e"/></linearGradient>
      <linearGradient id="smY" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe45c"/><stop offset="1" stop-color="#e79a06"/></linearGradient>
      <linearGradient id="smT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fd8b6"/><stop offset="1" stop-color="#0e7f72"/></linearGradient>
      <linearGradient id="smU" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6aa8ff"/><stop offset="1" stop-color="#1d4fc4"/></linearGradient>
      <linearGradient id="smW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb45e"/><stop offset="1" stop-color="#e05f0a"/></linearGradient>
      <radialGradient id="smIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#8a5a2a"/><stop offset=".6" stop-color="#3a2410"/><stop offset="1" stop-color="#1a0e04"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="188" rx="52" ry="8" fill="#000" opacity=".10"/>` },
        tail: {
          origin: [100, 132],
          art:
            tailFeather(55, 68, 'smR') + tailFeather(-55, 68, 'smU') +
            tailFeather(29, 58, 'smY') + tailFeather(-29, 58, 'smT'),
        },
        farArm: { origin: [69, 128], art: wing(-1) },
        torso: {
          origin: [100, 176],
          art:
            talon(85) + talon(115) +
            `<path d="${BODY}" fill="url(#smB)" ${EDGE}/>` +
            `<path d="M100 120C118 120 126 138 124 154C122 170 112 178 100 178C88 178 78 170 76 154C74 138 82 120 100 120Z" fill="url(#smC)"/>` +
            `<path d="M87 143q6 6 13 0q7 6 13 0M84 155q8 7 16 0q8 7 16 0M90 167q5 5 10 0q5 5 10 0" fill="none" stroke="#eda34a" stroke-width="2" stroke-linecap="round"/>`,
        },
        nearArm: { origin: [131, 128], art: wing(1) },
        head: {
          origin: [100, 112],
          art:
            plume('M93 44C80 34 74 20 77 12C90 15 100 26 100 42Z', 'M81 15Q90 26 95 39', 'smR') +
            plume('M107 44C120 34 126 20 123 12C110 15 100 26 100 42Z', 'M119 15Q110 26 105 39', 'smU') +
            plume('M91 43C88 26 94 15 104 7C112 16 112 30 108 43Z', 'M102 14Q98 24 99 39', 'smY') +
            `<path d="${HEAD}" fill="url(#smB)"/>` +
            `<path d="${CROWN}" fill="none" ${EDGE} stroke-linecap="round"/>` +
            `<path d="M68 60Q78 47 93 44" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3.5" stroke-linecap="round"/>` +
            `<ellipse cx="100" cy="99" rx="25" ry="17" fill="url(#smC)"/>` +
            e + b +
            `<ellipse cx="70" cy="94" rx="7.5" ry="4.8" fill="#ff6b6b" opacity=".45"/><ellipse cx="130" cy="94" rx="7.5" ry="4.8" fill="#ff6b6b" opacity=".45"/>` +
            `<g id="mouthG"></g>`,
        },
      },
      mouth: { cx: 100, cy: 100, color: '#e0850e', beak: true },
    }
  },
}
