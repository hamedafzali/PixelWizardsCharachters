import { eyes, brows } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { clapBeats } from '../gestures.js'
import { raised, level } from './arm-poses.js'
import { TONDPA_SCULPT, TONDPA_TONE } from './tondpa3d.js'

const LID = { cover: 0.74, line: 0.15 }
/** the one edge colour, and its width */
const EDGE = 'stroke="#8c9bb6" stroke-width="1.5" stroke-linejoin="round"'

/** A small front paw on its arm; `side` 1 is the near (right) one. */
function arm(side: 1 | -1): string {
  const x = (v: number): number => 100 + (v - 100) * side
  const fur =
    `M${x(116)} 131C${x(117)} 123 ${x(128)} 122 ${x(133)} 129L${x(143)} 153C${x(147)} 162 ${x(142)} 170 ${x(135)} 169` +
    `C${x(127)} 169 ${x(124)} 163 ${x(126)} 154C${x(125)} 148 ${x(119)} 140 ${x(117)} 136Z`
  return (
    `<path d="${fur}" fill="url(#tpB)"/><path d="${fur}" fill="url(#tpCo)"/>` +
    (side < 0 ? `<path d="${fur}" fill="url(#tpFar)"/>` : '') +
    `<path d="M${x(133)} 129L${x(143)} 153C${x(147)} 162 ${x(142)} 170 ${x(135)} 169C${x(127)} 169 ${x(124)} 163 ${x(126)} 154C${x(125.5)} 149.5 ${x(123.5)} 145.5 ${x(121)} 142.5" fill="none" ${EDGE} stroke-linecap="round"/>` +
    `<path d="M${x(132)} 164v5M${x(138)} 163v5" stroke="#8c9bb6" stroke-width="1.1" stroke-linecap="round"/>`
  )
}

/** One long hind foot, turned outward; `side` 1 is the near (right) one. */
function foot(side: 1 | -1): string {
  const x = (v: number): number => 100 + (v - 100) * side
  return (
    `<path d="M${x(108)} 170C${x(112)} 163 ${x(126)} 165 ${x(140)} 170C${x(154)} 172 ${x(156)} 183 ${x(146)} 185C${x(132)} 188 ${x(112)} 187 ${x(108)} 180C${x(106)} 177 ${x(106)} 173 ${x(108)} 170Z" fill="url(#tpF)" ${EDGE}/>` +
    `<path d="M${x(143)} 177v7M${x(136)} 178v7" stroke="#8c9bb6" stroke-width="1.1" stroke-linecap="round"/>`
  )
}

/**
 * Tondpa, a white rabbit that is quick off the mark. It reads at 64 px by its
 * ears, one straight and one folded at the tip, with a cotton tail on one side
 * and two long hind feet.
 */
export const tondpa: CharacterSpec = {
  // Long ears set close together: less swing, or a landing throws one across the other.
  motion: { secondary: { layers: { earL: { limit: 9 }, earR: { limit: 9 } } } },
  slug: 'tondpa', name: 'Tondpa', role: 'Games',
  eyes: { x: [83, 117], y: 82, r: 11 }, lidColor: '#e4eaf1', browColor: '#8a93a8',
  lid: LID,
  // Long feet and short front paws: it shuffles along on the walk. No wingbeat.
  gaits: ['walk'],
  // A rabbit is ears. They carry nearly all of the silhouette, so they get the
  // widest travel on the roster while the spine gets very little.
  posture: {
    sad: { spine: 4, sink: 5, ears: 44, headDrop: 2 },
    sleepy: { spine: 3, sink: 6, ears: 28, headTilt: 12, headDrop: 2 },
    excited: { spine: -3, sink: -2, ears: -4, headDrop: -2 },
    surprised: { spine: -4, ears: -10, headDrop: -3 },
    thinking: { spine: 1, ears: 14, headTilt: 10 },
    // the shared -5 headDrop pulls the head clear of this small body
    proud: { headDrop: -2, sink: -5, ears: -8 },
    // The shared perk tips the ears inward, and these two sit close enough to cross.
    happy: { spine: -2, headDrop: -1, ears: -3, tail: -14 },
    encouraging: { spine: -3, headDrop: -2, ears: -3, tail: -18 },
  },
  stacking: { front: ['farArm', 'nearArm'] },
  // The head is wider than the shoulders, so raised paws are held out beside it
  // rather than lifted over it.
  gestureArms: {
    clap: {
      'lyr-farArm': clapBeats({ rot: -65 }, { rot: -36 }),
      'lyr-nearArm': clapBeats({ rot: 65 }, { rot: 36 }),
    },
    hug: {
      'lyr-farArm': [{ rot: 30 }, { rot: 28 }, { rot: -80 }, { rot: -86 }, { rot: -82 }, { rot: -86 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -30 }, { rot: -28 }, { rot: 80 }, { rot: 86 }, { rot: 82 }, { rot: 86 }, { rot: 0 }],
    },
    wave: raised(22, 13, 0, 1.18),
    point: level(22),
    cheer: {
      'lyr-farArm': [{ rot: 108 }, { rot: 88 }, { rot: 112 }, { rot: 90 }, { rot: 108 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -108 }, { rot: -88 }, { rot: -112 }, { rot: -90 }, { rot: -108 }, { rot: 0 }],
    },
    stretch: {
      'lyr-farArm': [{ rot: 60 }, { rot: 102 }, { rot: 108 }, { rot: 106 }, { rot: 52 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -60 }, { rot: -102 }, { rot: -108 }, { rot: -106 }, { rot: -52 }, { rot: 0 }],
    },
  },
  body3d: {
    layers: {
      tail: {
        pivot: [138, 158, -18],
        parts: [{ shape: 'sphere', at: [144, 156, -22], size: [14, 14, 13], color: '#ffffff' }],
      },
      farArm: {
        pivot: [77, 130, 10],
        parts: [
          { shape: 'capsule', at: [70, 146, 17], size: [6.5, 19, 6.5], rot: [0, 0, -22], color: '#d6dde8' },
          { shape: 'sphere', at: [65, 160, 20], size: [8, 7, 7], color: '#eef2f7' },
        ],
      },
      farLeg: {
        pivot: [86, 172, 6],
        parts: [{ shape: 'sphere', at: [73, 178, 14], size: [21, 8, 14], color: '#dbe2ec' }],
      },
      torso: {
        pivot: [100, 176, 0],
        parts: [
          { shape: 'sphere', at: [100, 150, 0], size: [40, 34, 32], color: '#e4eaf1' },
          { shape: 'sphere', at: [100, 158, 16], size: [23, 21, 15], color: '#fdfdff' },
        ],
      },
      nearLeg: {
        pivot: [114, 172, 8],
        parts: [{ shape: 'sphere', at: [127, 178, 14], size: [21, 8, 14], color: '#eef2f7' }],
      },
      nearArm: {
        pivot: [123, 130, 10],
        parts: [
          { shape: 'capsule', at: [130, 146, 17], size: [6.5, 19, 6.5], rot: [0, 0, 22], color: '#e4eaf1' },
          { shape: 'sphere', at: [135, 160, 20], size: [8, 7, 7], color: '#fdfdff' },
        ],
      },
      earL: {
        pivot: [84, 58, -4],
        parts: [
          { shape: 'capsule', at: [81, 38, -4], size: [9, 29, 5], rot: [0, 0, -10], color: '#e4eaf1' },
          { shape: 'capsule', at: [81, 40, 0], size: [4.5, 24, 1.5], rot: [0, 0, -10], color: '#f78cbf', noOutline: true },
        ],
      },
      earR: {
        pivot: [116, 58, -4],
        parts: [
          { shape: 'capsule', at: [117, 43, -4], size: [9, 23, 5], rot: [0, 0, 8], color: '#e4eaf1' },
          { shape: 'capsule', at: [117, 45, 0], size: [4.5, 19, 1.5], rot: [0, 0, 8], color: '#f78cbf', noOutline: true },
          // the folded tip
          { shape: 'capsule', at: [133, 24, 2], size: [8, 17, 4], rot: [0, 0, 112], color: '#e4eaf1' },
        ],
      },
      head: {
        pivot: [100, 121, 0],
        parts: [
          { shape: 'sphere', at: [100, 86, 0], size: [41, 41, 37], color: '#e4eaf1' },
          { shape: 'sphere', at: [68, 98, 8], size: [13, 11, 11], color: '#e4eaf1' },
          { shape: 'sphere', at: [132, 98, 8], size: [13, 11, 11], color: '#e4eaf1' },
          { shape: 'sphere', at: [100, 98, 33], size: [6, 3.5, 3], color: '#ff6f9d' },
          { shape: 'sphere', at: [74, 98, 30], size: [6.5, 4.2, 1.2], rot: [0, -36, 0], color: '#fb6f92', flat: true, opacity: 0.6, noOutline: true },
          { shape: 'sphere', at: [126, 98, 30], size: [6.5, 4.2, 1.2], rot: [0, 36, 0], color: '#fb6f92', flat: true, opacity: 0.6, noOutline: true },
        ],
      },
    },
    face: {
      layer: 'head',
      center: [100, 86, 0],
      eyes: { z: 33, iris: '#3f4a68' },
      brows: { y: 66, z: 28 },
      mouth: { x: 100, y: 109, z: 31, color: '#a01a52' },
    },
    shadow: 54,
    sculpt: TONDPA_SCULPT,
    tone: TONDPA_TONE,
  },
  render({ emotion, intensity }) {
    const e = eyes(83, 117, 82, 11, 'tpIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes, LID)
      .replace(/(class="lidLo"[^>]*? cy=")[^"]*"/g, `$1${82 + 11 * 1.55}"`)
    const b = brows(83, 117, 65, emotion.brow, '#8a93a8')
    return {
      grads: `
      <radialGradient id="tpH" cx="42%" cy="26%" r="82%"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e8edf4"/><stop offset="1" stop-color="#bcc8d9"/></radialGradient>
      <radialGradient id="tpB" gradientUnits="userSpaceOnUse" cx="90" cy="128" r="66"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e0e6ef"/><stop offset="1" stop-color="#b6c2d5"/></radialGradient>
      <radialGradient id="tpCo" gradientUnits="userSpaceOnUse" cx="100" cy="138" r="50"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a4560" stop-opacity=".12"/></radialGradient>
      <linearGradient id="tpFar" gradientUnits="userSpaceOnUse" x1="77" y1="130" x2="64" y2="161"><stop offset="0" stop-color="#4a5a7e" stop-opacity="0"/><stop offset="1" stop-color="#4a5a7e" stop-opacity=".12"/></linearGradient>
      <linearGradient id="tpF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dbe2ec"/></linearGradient>
      <radialGradient id="tpEar" cx="50%" cy="22%" r="82%"><stop offset="0" stop-color="#ffd0e6"/><stop offset="1" stop-color="#f78cbf"/></radialGradient>
      <radialGradient id="tpIris" cx="36%" cy="26%" r="80%"><stop offset="0" stop-color="#7a86a8"/><stop offset=".55" stop-color="#3f4a68"/><stop offset="1" stop-color="#1c2338"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="188" rx="54" ry="8" fill="#000" opacity=".10"/>` },
        // a cotton puff low on one side
        tail: {
          origin: [138, 158],
          art: `<path d="M134 148Q137 139 145 143Q154 139 156 149Q165 152 160 160Q164 170 153 170Q149 178 141 172Q132 174 133 165Z" fill="url(#tpH)" ${EDGE}/>`,
        },
        farArm: { origin: [77, 130], art: arm(-1) },
        farLeg: { origin: [86, 172], art: foot(-1) },
        torso: {
          origin: [100, 176],
          art:
            `<ellipse cx="100" cy="150" rx="40" ry="34" fill="url(#tpB)" ${EDGE}/>` +
            `<ellipse cx="100" cy="153" rx="20" ry="21" fill="#fdfdff"/>` +
            `<ellipse cx="100" cy="150" rx="40" ry="34" fill="url(#tpCo)"/>`,
        },
        nearLeg: { origin: [114, 172], art: foot(1) },
        nearArm: { origin: [123, 130], art: arm(1) },
        // Each ear pivots at its base, inside the head, so only the tip travels.
        earL: {
          origin: [84, 58],
          art:
            `<path d="M76 62C66 44 62 24 70 15C78 7 90 16 92 32C94 40 94 50 93 58Z" fill="url(#tpH)" ${EDGE}/>` +
            `<path d="M79 55C73 42 70 28 74 21C79 17 86 24 87 35C88 40 88 48 87 54Z" fill="url(#tpEar)"/>`,
        },
        // the near one stands, then folds over at the tip
        earR: {
          origin: [116, 58],
          art:
            `<path d="M107 58C107 44 108 28 115 20C124 10 142 14 152 29C155 36 150 41 144 36C138 30 128 28 126 35C125 40 125 52 123 62Z" fill="url(#tpH)" ${EDGE}/>` +
            `<path d="M113 54C113 43 114 33 118 26C120 23 124 22 126 24C121 30 119 44 119 54Z" fill="url(#tpEar)"/>` +
            `<path d="M118 25C127 19 139 23 146 32" fill="none" stroke="#8c9bb6" stroke-width="1.3" stroke-linecap="round"/>`,
        },
        head: {
          origin: [100, 121],
          art:
            `<circle cx="100" cy="86" r="41" fill="url(#tpH)" ${EDGE}/>` +
            // the cheek fluff, filled over the disc's edge and outlined outside it only
            `<path d="M64 85Q53 87 54 94Q50 99 57 103Q55 109 64 110Q70 115 76 117Q68 104 64 85Z" fill="url(#tpH)"/>` +
            `<path d="M136 85Q147 87 146 94Q150 99 143 103Q145 109 136 110Q130 115 124 117Q132 104 136 85Z" fill="url(#tpH)"/>` +
            `<path d="M61 85Q53 87 54 94Q50 99 57 103Q55 109 64 110Q69 115 76 117M139 85Q147 87 146 94Q150 99 143 103Q145 109 136 110Q131 115 124 117" fill="none" ${EDGE} stroke-linecap="round"/>` +
            `<path d="M93 49Q95 41 100 46Q104 39 108 49" fill="url(#tpH)" ${EDGE}/>` +
            e + b +
            `<ellipse cx="73" cy="99" rx="7" ry="4.4" fill="#fb6f92" opacity=".55"/>` +
            `<ellipse cx="127" cy="99" rx="7" ry="4.4" fill="#fb6f92" opacity=".55"/>` +
            `<path d="M94 96Q100 93.5 106 96Q104.5 100 100 101.5Q95.5 100 94 96Z" fill="#ff6f9d" stroke="#c2416c" stroke-width="1" stroke-linejoin="round"/>` +
            `<ellipse cx="98" cy="96.4" rx="1.6" ry="1" fill="#fff" opacity=".7"/>` +
            `<path d="M100 101.5v4" stroke="#c04a72" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>` +
            // whiskers
            `<g id="mouthG"></g>` +
            `<path d="M72 104Q62 103 52 100M73 108Q65 109 57 112M128 104Q138 103 148 100M127 108Q135 109 143 112" fill="none" stroke="#a9b6cc" stroke-width="1.1" stroke-linecap="round"/>`,
        },
      },
      mouth: { cx: 100, cy: 109, color: '#a01a52' },
    }
  },
}
