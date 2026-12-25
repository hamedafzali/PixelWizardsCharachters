import { eyes, brows, mapPath } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { ELEPHANT } from './provisional.js'

/**
 * The elephant (name not yet approved, see `provisional.ts`): a baby elephant who remembers everything: one
 * round lilac form, two great fan ears, and a trunk that does the talking.
 *
 * - **The trunk is the near arm.** Every gesture that waves, points, claps or
 *   cheers is done by the trunk, and posture lifts or droops it with the mood.
 *   The left arm is the far arm; the right one rests at its side.
 * - **No `head` layer**: head and body are one continuous form, so the face is
 *   on the torso and head gestures use their body fallback.
 */
export const elephant: CharacterSpec = {
  ...ELEPHANT, role: 'Memory',
  eyes: { x: [80, 120], y: 76, r: 10.5 }, lidColor: '#ab97e0', browColor: '#4a3585',
  gaits: ['walk'],
  // The trunk roots on the face: a higher swing than this drags it across an eye.
  armReach: 55,
  stacking: { front: ['nearArm'], behind: ['nearLeg'] },
  // A trunk has more to say than an arm: up past the eyes to wave, round the
  // belly to hug.
  gestureArms: {
    wave: { 'lyr-nearArm': [{ rot: -66 }, { rot: -40 }, { rot: -66 }, { rot: -42 }, { rot: 0 }] },
    hug: {
      'lyr-farArm': [{ rot: 40 }, { rot: 36 }, { rot: -30 }, { rot: -34 }, { rot: -32 }, { rot: -34 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -30 }, { rot: -26 }, { rot: 66 }, { rot: 76 }, { rot: 72 }, { rot: 76 }, { rot: 0 }],
    },
  },
  posture: {
    neutral: {},
    sad: { spine: 3, sink: 4, ears: 11, tail: -10, arms: -14 },
    sleepy: { spine: 2, sink: 5, ears: 8, arms: -10 },
    excited: { spine: -3, sink: -3, ears: -7, tail: 20, arms: 14 },
    happy: { ears: -4, tail: 12, arms: 6 },
    proud: { spine: -3, sink: -3, ears: -3, arms: 8 },
    surprised: { spine: -2, sink: -3, ears: -9, arms: 16 },
    shy: { headTilt: 0, spine: 3, ears: 6, arms: -12 },
    thinking: { spine: 2, ears: 2, arms: 6 },
    confused: { spine: -2, ears: 4, arms: 4 },
    love: { ears: -3, tail: 12, arms: 8 },
    encouraging: { ears: -5, arms: 10 },
  },
  motion: {
    secondary: {
      layers: {
        // Big soft ears that arrive a little late.
        earL: { spring: { freq: 1.9, damping: 0.4 }, inertia: 0.6, lift: -1.6, drag: 0.6, limit: 6 },
        earR: { spring: { freq: 1.9, damping: 0.4 }, inertia: 0.6, lift: 1.6, drag: 0.6, limit: 6 },
      },
    },
  },
  body3d: {
    layers: {
      tail: {
        pivot: [60, 160, -20],
        parts: [
          { shape: 'capsule', at: [50, 154, -22], size: [3.5, 20, 3.5], rot: [0, 0, -68], color: '#8f79cc' },
          { shape: 'sphere', at: [39, 149, -22], size: [6, 8, 6], color: '#4a3585' },
        ],
      },
      farArm: {
        pivot: [76, 122, -4],
        parts: [{ shape: 'capsule', at: [57, 137, 2], size: [10, 20, 10], rot: [0, 0, 36], color: '#8f79cc' }],
      },
      farLeg: {
        pivot: [82, 162, -6],
        parts: [{ shape: 'cylinder', at: [78, 176, 0], size: [15, 22, 16], color: '#8872c4' }],
      },
      torso: {
        pivot: [100, 174, 0],
        back: '<ellipse cx="100" cy="108" rx="55" ry="72" fill="url(#flB)"/>' +
          '<path d="M100 56 q4 50 0 92" stroke="#7d66ba" stroke-width="2.5" fill="none" opacity=".5"/>',
        parts: [
          { shape: 'sphere', at: [100, 86, 0], size: [46, 46, 40], color: '#a28cda' },
          { shape: 'sphere', at: [100, 132, 0], size: [44, 42, 36], color: '#a28cda' },
          { shape: 'sphere', at: [97, 142, 22], size: [27, 25, 17], color: '#ded3fb' },
        ],
      },
      nearLeg: {
        pivot: [118, 162, 8],
        parts: [{ shape: 'cylinder', at: [122, 176, 8], size: [15, 22, 16], color: '#a28cda' }],
      },
      nearArm: {
        pivot: [105, 92, 40],
        parts: [
          { shape: 'capsule', at: [108, 112, 45], size: [11, 30, 11], rot: [0, 0, -30], color: '#a28cda' },
          { shape: 'capsule', at: [132, 136, 48], size: [8, 28, 8], rot: [0, 0, -82], color: '#ab97e0' },
          { shape: 'sphere', at: [151, 127, 48], size: [7, 8, 7], color: '#c3b2ee' },
        ],
      },
      earL: {
        pivot: [62, 76, -6],
        parts: [
          { shape: 'sphere', at: [40, 78, -8], size: [24, 32, 7], color: '#a28cda' },
          { shape: 'sphere', at: [41, 80, -2], size: [15, 22, 3], color: '#f7b3cd', noOutline: true },
        ],
      },
      earR: {
        pivot: [138, 76, -6],
        parts: [
          { shape: 'sphere', at: [160, 78, -8], size: [24, 32, 7], color: '#a28cda' },
          { shape: 'sphere', at: [159, 80, -2], size: [15, 22, 3], color: '#f7b3cd', noOutline: true },
        ],
      },
    },
    face: {
      layer: 'torso',
      center: [100, 86, 0],
      eyes: { z: 37, iris: '#4f3a8f' },
      brows: { y: 58, z: 36 },
      mouth: { x: 84, y: 112, z: 40, color: '#3c2a70' },
    },
    shadow: 56,
  },
  render({ emotion, intensity }) {
    const e = eyes(80, 120, 76, 10.5, 'flIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes)
    const b = brows(80, 120, 58, emotion.brow, '#4a3585')
    // The left ear; the right one is its mirror. Sized and set so that no lean,
    // mood or gesture carries it past the sides of the art box.
    const ear = (mirrored: boolean): string => {
      const place = (d: string): string => mapPath(d, (x, y) => {
        const nx = 62 + (x - 62) * 0.84
        return [mirrored ? 200 - nx : nx, 76 + (y - 83) * 0.84 + 2]
      })
      return `<path d="${place('M62 56 C50 38 24 36 14 54 C4 72 10 100 26 112 C40 122 56 114 63 100 C68 88 68 66 62 56 Z')}" fill="url(#flE)" stroke="#5b45a0" stroke-opacity=".55" stroke-width="1.5"/>` +
        `<path d="${place('M53 61 C45 50 29 50 23 63 C17 76 21 94 32 102 C42 108 51 102 54 92 C58 82 58 69 53 61 Z')}" fill="url(#flP)"/>`
    }
    const arm = 'M76 116 C66 115 56 125 49 137 C42 148 46 158 56 157 C65 156 68 147 74 141 C80 136 87 131 87 124 C87 119 82 116 76 116 Z'
    const nails = (pts: [number, number][], r = 3.6): string =>
      pts.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.82}" fill="#fdf2e4" stroke="#6d55ad" stroke-width=".8"/>`).join('')
    const toes: [number, number][] = [[48.5, 150], [53.5, 154], [60, 154.5]]
    const leg = (x: number, fill: string): string =>
      `<path d="M${x - 15} 167 C${x - 14} 157 ${x + 14} 157 ${x + 15} 167 L${x + 16} 181 C${x + 16} 190 ${x - 16} 190 ${x - 16} 181 Z" fill="url(#${fill})" stroke="#5b45a0" stroke-opacity=".3" stroke-width="1"/>` +
      nails([[x - 9, 184], [x, 185.4], [x + 9, 184]])
    return {
      grads: `
      <radialGradient id="flB" gradientUnits="userSpaceOnUse" cx="80" cy="62" r="128"><stop offset="0" stop-color="#d6c9fb"/><stop offset=".38" stop-color="#a893de"/><stop offset="1" stop-color="#735db5"/></radialGradient>
      <radialGradient id="flF" cx="45%" cy="25%" r="85%"><stop offset="0" stop-color="#9a83d4"/><stop offset="1" stop-color="#66509f"/></radialGradient>
      <radialGradient id="flE" cx="55%" cy="35%" r="75%"><stop offset="0" stop-color="#bba8ec"/><stop offset="1" stop-color="#8069c0"/></radialGradient>
      <radialGradient id="flP" cx="60%" cy="40%" r="70%"><stop offset="0" stop-color="#ffd0dc"/><stop offset="1" stop-color="#ee95bb"/></radialGradient>
      <linearGradient id="flC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ece5ff"/><stop offset="1" stop-color="#c9b9f2"/></linearGradient>
      <radialGradient id="flIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#8b74d0"/><stop offset=".6" stop-color="#4f3a8f"/><stop offset="1" stop-color="#1f1440"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="189" rx="56" ry="8" fill="#000" opacity=".10"/>` },
        tail: {
          origin: [60, 160],
          art:
            `<path d="M66 160 Q48 166 38 150" stroke="#7d66ba" stroke-width="7" stroke-linecap="round" fill="none"/>` +
            `<path d="M39 153 C30 151 29 140 34 135 C36 140 40 139 40 133 C46 139 48 149 39 153Z" fill="#4a3585"/>`,
        },
        farArm: { origin: [76, 122], art: `<path d="${arm}" fill="url(#flF)"/>` + nails(toes, 3) },
        farLeg: { origin: [82, 162], art: leg(79, 'flF') },
        torso: {
          origin: [100, 174],
          art:
            // the resting right arm: the left one mirrored, tucked behind the body the same way
            `<path d="${mapPath(arm, (x, y) => [200 - x, y])}" fill="url(#flF)"/>` + nails(toes.map(([x, y]) => [200 - x, y]), 3) +
            // hair tuft, then the one round form
            `<path d="M95 42 C90 34 91 28 95 26 M101 41 C101 31 105 24 111 24 M106 43 C110 36 114 34 119 36" stroke="#5b45a0" stroke-width="3" stroke-linecap="round" fill="none"/>` +
            `<path d="M100 39 C128 39 148 59 148 86 C148 101 141 108 143 122 C148 146 141 180 100 180 C59 180 52 146 57 122 C59 108 52 101 52 86 C52 59 72 39 100 39 Z" fill="url(#flB)"/>` +
            `<path d="M97 126 C114 126 125 139 125 154 C125 168 113 175 97 175 C81 175 69 168 69 154 C69 139 80 126 97 126 Z" fill="url(#flC)"/>` +
            `<ellipse cx="66" cy="97" rx="7.5" ry="4.8" fill="#ff86ad" opacity=".65"/><ellipse cx="134" cy="97" rx="7.5" ry="4.8" fill="#ff86ad" opacity=".65"/>` +
            e + b +
            `<g id="mouthG"></g>`,
        },
        nearLeg: { origin: [118, 162], art: leg(121, 'flB') },
        nearArm: {
          origin: [105, 92],
          art:
            `<path d="M95 93 C95 82 115 82 115 93 C115 107 116 119 125 126 C133 132 143 131 146 123 C148 117 158 119 159 127 C159 143 143 152 127 148 C106 142 95 118 95 93 Z" fill="url(#flB)"/>` +
            `<path d="M95.5 99 C97 122 108 142 127 148 C143 152 159 143 159 127 M114.5 99 C115 110 117 120 125 126 C133 132 143 131 146 123" stroke="#59429c" stroke-width="1.8" stroke-linecap="round" fill="none"/>` +
            `<path d="M100 108 q8 3 14 -1 M105 122 q7 1 11 -6 M116 135 q6 -3 7 -10" stroke="#7d66ba" stroke-width="1.8" stroke-linecap="round" fill="none"/>` +
            `<ellipse cx="152.5" cy="122.5" rx="7" ry="4.6" transform="rotate(18 152.5 122.5)" fill="#d9cbfa" stroke="#59429c" stroke-width="1.6"/>` +
            `<circle cx="150" cy="122" r="1.5" fill="#59429c"/><circle cx="155" cy="123.6" r="1.5" fill="#59429c"/>`,
        },
        earL: { origin: [62, 76], art: ear(false) },
        earR: { origin: [138, 76], art: ear(true) },
      },
      mouth: { cx: 83, cy: 111, color: '#3c2a70' },
    }
  },
}
