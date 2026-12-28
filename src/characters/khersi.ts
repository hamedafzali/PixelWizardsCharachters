import { eyes, brows } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { clapBeats } from '../gestures.js'
import { raised, level } from './arm-poses.js'
import { KHERSI_SCULPT, KHERSI_TONE } from './khersi3d.js'

const LID = { cover: 0.74, line: 0.15 }
/** the one edge colour, and its width */
const EDGE = 'stroke="#7a5532" stroke-width="1.5" stroke-linejoin="round"'

/** A thick bear arm; `side` 1 is the near (right) one. No edge at the shoulder, and the body's own fill. */
function arm(side: 1 | -1): string {
  const x = (v: number): number => 100 + (v - 100) * side
  const fur =
    `M${x(120)} 126C${x(121)} 117 ${x(133)} 116 ${x(139)} 123C${x(142)} 126 ${x(144)} 130 ${x(146)} 134L${x(155)} 149` +
    `C${x(160)} 160 ${x(154)} 169 ${x(144)} 169C${x(134)} 169 ${x(131)} 161 ${x(132)} 152C${x(130)} 144 ${x(125)} 137 ${x(122)} 133C${x(120)} 131 ${x(120)} 128 ${x(120)} 126Z`
  return (
    `<path d="${fur}" fill="url(#khB)"/><path d="${fur}" fill="url(#khCo)"/>` +
    (side < 0 ? `<path d="${fur}" fill="url(#khFar)"/>` : '') +
    `<path d="M${x(139)} 123C${x(142)} 126 ${x(144)} 130 ${x(146)} 134L${x(155)} 149C${x(160)} 160 ${x(154)} 169 ${x(144)} 169C${x(134)} 169 ${x(131)} 161 ${x(132)} 152C${x(131)} 147 ${x(129)} 143 ${x(126)} 138" fill="none" ${EDGE} stroke-linecap="round"/>` +
    // the paw pad
    `<ellipse cx="${x(144)}" cy="158" rx="6.5" ry="7" fill="#e3c79c"/>` +
    `<path d="M${x(139)} 165l${-side * 1} 3M${x(145)} 166v3M${x(151)} 164l${side} 3" stroke="#4a2e18" stroke-width="1.4" stroke-linecap="round"/>`
  )
}

/** A big hind foot, sole forward. */
function foot(cx: number): string {
  return (
    `<ellipse cx="${cx}" cy="176" rx="18" ry="12" fill="url(#khF)" ${EDGE}/>` +
    `<ellipse cx="${cx}" cy="179" rx="9" ry="6.5" fill="#e3c79c"/>` +
    `<circle cx="${cx - 8}" cy="171" r="2.6" fill="#e3c79c"/><circle cx="${cx}" cy="169" r="2.6" fill="#e3c79c"/><circle cx="${cx + 8}" cy="171" r="2.6" fill="#e3c79c"/>`
  )
}

/**
 * Khersi, a sturdy brown bear cub. It reads at 64 px by width: two small round
 * ears set far apart, thick arms held out from a broad body and two big soles
 * turned to the front.
 */
export const khersi: CharacterSpec = {
  meetDrop: 11,
  slug: 'khersi', name: 'Khersi', role: 'Math',
  eyes: { x: [82, 118], y: 80, r: 10.5 }, lidColor: '#d9b985', browColor: '#6a4526',
  lid: LID,
  // A bear plods. Its paws sit in the arm slots, which would satisfy the
  // wingbeat's structural check, so `fly` is withheld here.
  gaits: ['walk'],
  // The character whose role *is* the emotions, so the silhouette does more work
  // here than anywhere else: the widest spine travel on the roster, because a
  // soft round bear can genuinely slump, paired with the *narrowest* ear travel
  // of any eared character.
  posture: {
    sad: { spine: 10, sink: 5, ears: 22, headDrop: 4 },
    sleepy: { spine: 5, sink: 7, ears: 14, headTilt: 13, headDrop: 3 },
    excited: { spine: -5, sink: -3, ears: -16, headDrop: -3 },
    surprised: { spine: -8, sink: -3, ears: -20, headDrop: -4 },
    thinking: { spine: 3, headTilt: 14, ears: 6 },
    love: { spine: -1, headTilt: 10, ears: -8 },
  },
  stacking: { front: ['farArm', 'nearArm'] },
  gestureArms: {
    clap: {
      'lyr-farArm': clapBeats({ rot: -82 }, { rot: -46 }),
      'lyr-nearArm': clapBeats({ rot: 82 }, { rot: 46 }),
    },
    hug: {
      'lyr-farArm': [{ rot: 30 }, { rot: 28 }, { rot: -96 }, { rot: -102 }, { rot: -98 }, { rot: -102 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -30 }, { rot: -28 }, { rot: 96 }, { rot: 102 }, { rot: 98 }, { rot: 102 }, { rot: 0 }],
    },
    wave: raised(26, 10, 0, 1.15),
    point: level(26),
  },
  body3d: {
    layers: {
      farArm: {
        pivot: [72, 126, 10],
        parts: [
          { shape: 'capsule', at: [63, 142, 26], size: [10, 20, 10], rot: [0, 0, -24], color: '#a47c58' },
          { shape: 'sphere', at: [57, 157, 30], size: [11, 10, 9], color: '#b08863' },
        ],
      },
      farLeg: {
        pivot: [80, 166, 4],
        parts: [
          { shape: 'sphere', at: [75, 176, 12], size: [17, 11, 16], color: '#a47c58' },
          { shape: 'sphere', at: [75, 178, 27], size: [8, 6, 2], color: '#e3c79c', noOutline: true },
        ],
      },
      torso: {
        pivot: [100, 176, 0],
        parts: [
          { shape: 'sphere', at: [100, 150, 0], size: [44, 36, 34], color: '#b08863' },
          { shape: 'sphere', at: [100, 158, 18], size: [25, 22, 14], color: '#dcc7a0' },
        ],
      },
      nearLeg: {
        pivot: [120, 166, 6],
        parts: [
          { shape: 'sphere', at: [125, 176, 12], size: [17, 11, 16], color: '#b08863' },
          { shape: 'sphere', at: [125, 178, 27], size: [8, 6, 2], color: '#e3c79c', noOutline: true },
        ],
      },
      nearArm: {
        pivot: [128, 126, 10],
        parts: [
          { shape: 'capsule', at: [137, 142, 26], size: [10, 20, 10], rot: [0, 0, 24], color: '#b08863' },
          { shape: 'sphere', at: [143, 157, 30], size: [11, 10, 9], color: '#c99f6f' },
        ],
      },
      earL: {
        pivot: [72, 57, -6],
        parts: [
          { shape: 'sphere', at: [66, 50, -6], size: [18, 18, 8], color: '#8f6234' },
          { shape: 'sphere', at: [66, 50, -1], size: [10, 10, 3], color: '#e3c79c', noOutline: true },
        ],
      },
      earR: {
        pivot: [128, 57, -6],
        parts: [
          { shape: 'sphere', at: [134, 50, -6], size: [18, 18, 8], color: '#8f6234' },
          { shape: 'sphere', at: [134, 50, -1], size: [10, 10, 3], color: '#e3c79c', noOutline: true },
        ],
      },
      head: {
        pivot: [100, 121, 0],
        parts: [
          { shape: 'sphere', at: [100, 86, 0], size: [43, 43, 38], color: '#c79f63' },
          { shape: 'sphere', at: [100, 104, 26], size: [25, 18, 14], color: '#efe0c4' },
          { shape: 'sphere', at: [100, 98, 38], size: [8, 5.6, 4], color: '#3b2314' },
          { shape: 'sphere', at: [72, 98, 31], size: [7, 4.6, 1.2], rot: [0, -36, 0], color: '#f0a0a0', flat: true, opacity: 0.6, noOutline: true },
          { shape: 'sphere', at: [128, 98, 31], size: [7, 4.6, 1.2], rot: [0, 36, 0], color: '#f0a0a0', flat: true, opacity: 0.6, noOutline: true },
        ],
      },
    },
    face: {
      layer: 'head',
      center: [100, 86, 0],
      eyes: { z: 35, iris: '#4a2e18' },
      brows: { y: 64, z: 29 },
      mouth: { x: 100, y: 114, z: 37, color: '#5a3a1e' },
    },
    shadow: 56,
    sculpt: KHERSI_SCULPT,
    tone: KHERSI_TONE,
  },
  render({ emotion, intensity }) {
    const e = eyes(82, 118, 80, 10.5, 'khIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes, LID)
      .replace(/(class="lidLo"[^>]*? cy=")[^"]*"/g, `$1${80 + 10.5 * 1.55}"`)
    const b = brows(82, 118, 63, emotion.brow, '#6a4526')
    return {
      grads: `
      <radialGradient id="khHh" cx="40%" cy="26%" r="80%"><stop offset="0" stop-color="#ecd5a9"/><stop offset=".55" stop-color="#c79f63"/><stop offset="1" stop-color="#9c7743"/></radialGradient>
      <radialGradient id="khB" gradientUnits="userSpaceOnUse" cx="90" cy="126" r="72"><stop offset="0" stop-color="#cfa576"/><stop offset=".55" stop-color="#b08863"/><stop offset="1" stop-color="#85623f"/></radialGradient>
      <radialGradient id="khCo" gradientUnits="userSpaceOnUse" cx="100" cy="136" r="55"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#5a3a1e" stop-opacity=".18"/></radialGradient>
      <linearGradient id="khFar" gradientUnits="userSpaceOnUse" x1="72" y1="126" x2="58" y2="156"><stop offset="0" stop-color="#4a2e18" stop-opacity="0"/><stop offset="1" stop-color="#4a2e18" stop-opacity=".12"/></linearGradient>
      <radialGradient id="khF" cx="42%" cy="28%" r="82%"><stop offset="0" stop-color="#c99f6f"/><stop offset="1" stop-color="#94704c"/></radialGradient>
      <radialGradient id="khM" cx="42%" cy="28%" r="78%"><stop offset="0" stop-color="#f9eeda"/><stop offset="1" stop-color="#e6d0af"/></radialGradient>
      <radialGradient id="khEar" cx="50%" cy="30%" r="82%"><stop offset="0" stop-color="#b3814a"/><stop offset="1" stop-color="#855a2c"/></radialGradient>
      <radialGradient id="khIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#7a4e2c"/><stop offset=".6" stop-color="#4a2e18"/><stop offset="1" stop-color="#241207"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="188" rx="56" ry="8" fill="#000" opacity=".11"/>` },
        farArm: { origin: [72, 126], art: arm(-1) },
        farLeg: { origin: [80, 166], art: foot(75) },
        torso: {
          origin: [100, 176],
          art:
            `<ellipse cx="100" cy="150" rx="44" ry="36" fill="url(#khB)" ${EDGE}/>` +
            `<ellipse cx="100" cy="151" rx="23" ry="24" fill="#dcc7a0"/>` +
            `<ellipse cx="100" cy="150" rx="44" ry="36" fill="url(#khCo)"/>`,
        },
        nearLeg: { origin: [120, 166], art: foot(125) },
        nearArm: { origin: [128, 126], art: arm(1) },
        // Small round ears, each turning about the point where it leaves the head.
        earL: {
          origin: [72, 57],
          art: `<circle cx="66" cy="50" r="18" fill="url(#khEar)" ${EDGE}/><circle cx="66" cy="50" r="10" fill="#e3c79c"/>`,
        },
        earR: {
          origin: [128, 57],
          art: `<circle cx="134" cy="50" r="18" fill="url(#khEar)" ${EDGE}/><circle cx="134" cy="50" r="10" fill="#e3c79c"/>`,
        },
        head: {
          origin: [100, 121],
          art:
            `<circle cx="100" cy="86" r="43" fill="url(#khHh)" ${EDGE}/>` +
            // a tuft of fur on the crown
            `<path d="M91 44Q93 35 100 40Q103 32 110 44" fill="url(#khHh)" ${EDGE}/>` +
            `<ellipse cx="100" cy="105" rx="26" ry="17" fill="url(#khM)"/>` +
            e + b +
            `<ellipse cx="71" cy="99" rx="7.5" ry="4.8" fill="#f0a0a0" opacity=".6"/>` +
            `<ellipse cx="129" cy="99" rx="7.5" ry="4.8" fill="#f0a0a0" opacity=".6"/>` +
            `<path d="M91.5 97Q92 92.5 100 92.5Q108 92.5 108.5 97Q106 102.5 100 104Q94 102.5 91.5 97Z" fill="#3b2314"/>` +
            `<ellipse cx="96.6" cy="95.6" rx="2.2" ry="1.4" fill="#fff" opacity=".5"/>` +
            `<path d="M100 104v4" stroke="#6a4526" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>` +
            `<g id="mouthG"></g>`,
        },
      },
      mouth: { cx: 100, cy: 114, color: '#5a3a1e' },
    }
  },
}
