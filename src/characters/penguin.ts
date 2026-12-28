import { eyes, brows, mapPath } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import type { SculptMesh, Tone3D } from '../body3d.js'
import { both, chain, bumps, flip, type V3 } from './sculpt-kit.js'
import { clapBeats } from '../gestures.js'
import { PENGUIN } from './provisional.js'
import { raised, level } from './arm-poses.js'

const NAVY = '#2d5688', NAVY_FAR = '#22436e', WHITE = '#f6faff', AMBER = '#ffb51f', CORAL = '#ff6b6b', MINT = '#bdf3e2'
// Amber and coral keep warm shadows; the body's cool tone would turn them muddy.
const WARM: Tone3D = { shade: [0.87, 0.64, 0.42], turn: [0.9, 0.8, 0.74], rim: [1, 0.72, 0.45] }
const RED: Tone3D = { shade: [0.84, 0.6, 0.66], turn: [0.9, 0.8, 0.82], rim: [1, 0.75, 0.7] }

/** A broad flipper, thin from the front; `side` -1 is the far one. */
function flipper(side: 1 | -1): SculptMesh {
  const shapes = chain([[121, 114, 8, 9.5], [133, 130, 18, 11], [144, 148, 20, 9.5], [151, 161, 18, 4]], 12, 0.55)
  return {
    name: side < 0 ? 'farArm' : 'nearArm', color: side < 0 ? NAVY_FAR : NAVY, cell: 1.4,
    join: { to: 'torso', at: [100 + 23 * side, 117, 8], r: 13 },
    shapes: side < 0 ? shapes.map((q) => flip(q)) : shapes,
  }
}

/** A webbed foot with three round toes. */
function foot(side: 1 | -1): SculptMesh {
  const x = 100 + 18 * side
  return {
    name: side < 0 ? 'farLeg' : 'nearLeg', color: side < 0 ? '#f2961c' : '#ffad2e', line: '#b96200', cell: 1.4, tone: WARM,
    shapes: [
      { at: [x, 174, 6], r: [8, 9, 8] },
      { at: [x + side, 182, 15], r: [14, 5.5, 15], k: 6 },
      ...bumps([[x - 11, 183.5, 24], [x + side, 184.5, 30], [x + 13, 183.5, 24]], 4.8, 5),
    ],
  }
}

/** The scarf: a ring round the neck that dips in front, and one end hanging. */
function scarf(): SculptMesh[] {
  const ring = Array.from({ length: 13 }, (_, i): [number, number, number, number] => {
    const a = (i / 12) * Math.PI * 2
    return [100 + 30 * Math.sin(a), 106 + 9 * Math.cos(a), 28 * Math.cos(a), 7.6]
  })
  const stripe = (at: V3, rot: number) => ({ at, r: [2.4, 13, 12] as V3, rot, color: MINT })
  return [
    {
      name: 'scarf', color: CORAL, line: '#b92f47', cell: 1.4, tone: RED,
      shapes: chain(ring, 8),
      paint: [...both(stripe([79, 112, 22], 12)), stripe([96, 115, 30], -3), ...both({ at: [80, 107, -20] as V3, r: [3.4, 22, 18] as V3, rot: -6, color: MINT })],
    },
    {
      name: 'scarfEnd', color: CORAL, line: '#b92f47', cell: 1.2, tone: RED,
      shapes: [
        ...chain([[111, 114, 31, 7], [117, 131, 35, 7.5], [118, 147, 35, 8]], 8, 0.5),
        ...[112, 118, 124].flatMap((x) => chain([[x, 150, 35, 2.4], [x, 156, 35, 2.2]], 1)),
      ],
      paint: [{ at: [117, 135, 35], r: [14, 2.2, 10], color: MINT }, { at: [118, 142, 35], r: [14, 2.2, 10], color: MINT }],
    },
  ]
}

/** The crown curl's centre line: up, over and round, thinning to the tip. */
function curl(): Array<[number, number, number, number]> {
  const arcs: V3[][] = [
    [[101, 35, 0], [97, 21, 0], [103, 13.5, 0], [111, 16.5, 0]],
    [[111, 16.5, 0], [118, 19, 0], [118, 27, 0], [111.5, 25.5, 0]],
  ]
  return arcs.flatMap((p, a) => Array.from({ length: a ? 10 : 11 }, (_, i): [number, number, number, number] => {
    const t = (i + a) / 10, v = 1 - t
    const at = (k: 0 | 1): number => v * v * v * p[0]![k] + 3 * v * v * t * p[1]![k] + 3 * v * t * t * p[2]![k] + t * t * t * p[3]![k]
    return [at(0), at(1), 0, 5.6 - 3.3 * ((a * 10 + i + a) / 20)]
  }))
}

/**
 * The penguin (name not yet approved, see `provisional.ts`): a little penguin musician: a deep sea-blue
 * egg with a white heart-shaped face, a single curl on the crown, a short amber
 * beak and a long coral-and-mint scarf.
 *
 * The scarf is `torsoFront`, so the head tucks into it and no tilt or nod can
 * open a gap at the neck. Flippers are the arm layers.
 */
export const penguin: CharacterSpec = {
  ...PENGUIN, role: 'Music',
  clapDrop: 8,
  meetDrop: 20,
  eyes: { x: [85, 115], y: 66, r: 10 }, lidColor: '#f3f8ff', browColor: '#1d3557',
  gaits: ['walk'],
  // The far flipper comes round the front, so a clap meets on the belly.
  stacking: { front: ['farArm'] },
  // Flippers are short: they must swing far to read at all.
  gestureArms: {
    clap: {
      'lyr-farArm': clapBeats({ rot: -64 }, { rot: -26 }),
      'lyr-nearArm': clapBeats({ rot: 64 }, { rot: 26 }),
    },
    wave: raised(35, 9, 0, 1.1),
    point: level(35),
  },
  posture: {
    sad: { spine: 6, sink: 3, headDrop: 3, tail: 14, arms: -12 },
    sleepy: { spine: 3, sink: 4, headTilt: 9, tail: 8, arms: -8 },
    excited: { spine: -3, sink: -2, headDrop: -2, tail: -22, arms: 34 },
    happy: { tail: -14, arms: 14 },
    proud: { spine: -5, headDrop: -3, tail: -16, arms: 10 },
    surprised: { spine: -4, headDrop: -2, tail: -18, arms: 40 },
    shy: { headDrop: 3, headTilt: 12, arms: -14 },
  },
  body3d: {
    layers: {
      tail: {
        pivot: [142, 160, -16],
        parts: [{ shape: 'sphere', at: [142, 168, -18], size: [15, 8, 6], rot: [0, 0, 26], color: '#23456f' }],
      },
      farArm: {
        pivot: [74, 118, -6],
        parts: [{ shape: 'capsule', at: [57, 139, -3], size: [8, 30, 4], rot: [0, 0, 28], color: '#1c3b63' }],
      },
      farLeg: {
        pivot: [86, 166, -4],
        parts: [{ shape: 'sphere', at: [82, 181, 8], size: [17, 7, 17], color: '#f29a1f' }],
      },
      torso: {
        pivot: [100, 172, 0],
        back: '<ellipse cx="100" cy="140" rx="40" ry="42" fill="url(#pgB)"/>',
        parts: [
          { shape: 'sphere', at: [100, 138, 0], size: [39, 40, 33], color: '#2d5688' },
          { shape: 'sphere', at: [100, 145, 17], size: [27, 29, 18], color: '#f7fbff' },
        ],
      },
      nearLeg: {
        pivot: [114, 166, 6],
        parts: [{ shape: 'sphere', at: [118, 181, 12], size: [17, 7, 17], color: '#ffad2e' }],
      },
      nearArm: {
        pivot: [126, 118, 14],
        parts: [{ shape: 'capsule', at: [143, 139, 16], size: [8, 30, 4], rot: [0, 0, -28], color: '#2d5688' }],
      },
      head: {
        pivot: [100, 104, 0],
        back: '<circle cx="100" cy="70" r="41" fill="url(#pgH)"/>',
        parts: [
          { shape: 'sphere', at: [100, 70, 0], size: [39, 40, 36], color: '#2d5688' },
          { shape: 'sphere', at: [100, 75, 17], size: [31, 29, 21], color: '#f7fbff' },
          { shape: 'sphere', at: [103, 27, 0], size: [8, 9, 6], color: '#2d5688' },
        ],
      },
      torsoFront: {
        pivot: [100, 110, 0],
        parts: [{ shape: 'sphere', at: [100, 108, 2], size: [38, 9, 37], color: '#ff6b6b' }],
      },
    },
    face: {
      layer: 'head',
      center: [100, 70, 0],
      eyes: { z: 37, iris: '#24497a' },
      brows: { y: 49, z: 34, thick: 1.4 },
      mouth: { x: 100, y: 86, z: 39, color: '#8a4a00' },
    },
    shadow: 48,
    tone: { line: '#16294a', eyeLine: '#8d9ab3', shade: [0.74, 0.76, 0.86], turn: [0.86, 0.88, 0.94], rim: [0.75, 0.86, 1] },
    sculpt: {
      head: {
        meshes: [
          {
            name: 'head', color: NAVY, cell: 1.6,
            shapes: [{ at: [100, 71, 0], r: [40, 41, 36] }],
            // the heart-shaped face, then the blush on it
            paint: [
              ...both({ at: [84, 67, 30], r: [19, 23, 22], color: WHITE }),
              { at: [100, 85, 32], r: [29, 22, 22], color: WHITE },
              ...both({ at: [73, 83, 27], r: [6.5, 4.2, 14], color: '#ff8fa3', opacity: 0.85, soft: 1.5 }),
            ],
          },
          {
            name: 'curl', color: NAVY, cell: 1.1,
            shapes: chain(curl(), 1.2),
          },
        ],
      },
      torso: {
        meshes: [{
          name: 'torso', color: NAVY,
          shapes: [{ at: [100, 147, 0], r: [39, 32, 33] }, { at: [100, 123, 0], r: [29, 28, 27], k: 18 }],
          paint: [{ at: [100, 146, 34], r: [28, 40, 30], color: WHITE }],
        }],
      },
      torsoFront: { meshes: scarf() },
      nearLeg: { meshes: [foot(1)] },
      farLeg: { meshes: [foot(-1)] },
      nearArm: { meshes: [flipper(1)] },
      farArm: { meshes: [flipper(-1)] },
      tail: {
        meshes: [{ name: 'tail', color: NAVY_FAR, shapes: [{ at: [100, 167, -30], r: [14, 7, 11] }, { at: [100, 172, -41], r: [8, 3.5, 8], k: 8 }] }],
      },
    },
  },
  render({ emotion, intensity }) {
    const e = eyes(85, 115, 66, 10, 'pgIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes)
    const b = brows(85, 115, 48.5, emotion.brow, '#4a6b9e', { thick: 2.9, arch: 3.5 })
    const flipper = 'M76 112 C64 114 53 130 46 146 C41 158 43 167 49 166 C58 164 68 152 76 142 C83 133 86 124 84 118 C83 113 80 111 76 112 Z'
    const flipperEdge = 'M68 116 C59 123 52 134 46 146 C41 158 43 167 49 166 C58 164 68 152 76 142 C79 138 82 134 83 130'
    const mirror = (d: string): string => mapPath(d, (x, y) => [200 - x, y])
    const foot = (x: number, fill: string): string =>
      `<path d="M${x - 8} 179 C${x - 9} 169 ${x + 9} 169 ${x + 8} 179 Z" fill="${fill}"/>` +
      `<path d="M${x - 5} 173 C${x - 16} 176 ${x - 21} 183 ${x - 18} 186 C${x - 14} 189 ${x - 10} 184 ${x - 7} 186 C${x - 5} 190 ${x + 5} 190 ${x + 7} 186 C${x + 10} 184 ${x + 14} 189 ${x + 18} 186 C${x + 21} 183 ${x + 16} 176 ${x + 5} 173 Z" fill="${fill}" stroke="#b96200" stroke-width="1.1" stroke-linejoin="round"/>`
    return {
      grads: `
      <radialGradient id="pgH" gradientUnits="userSpaceOnUse" cx="82" cy="48" r="80"><stop offset="0" stop-color="#6f9fd4"/><stop offset=".45" stop-color="#2f5a8e"/><stop offset="1" stop-color="#19335a"/></radialGradient>
      <radialGradient id="pgB" gradientUnits="userSpaceOnUse" cx="80" cy="120" r="96"><stop offset="0" stop-color="#5c8cc4"/><stop offset=".45" stop-color="#2d5688"/><stop offset="1" stop-color="#182f54"/></radialGradient>
      <radialGradient id="pgF" cx="45%" cy="25%" r="85%"><stop offset="0" stop-color="#2a5080"/><stop offset="1" stop-color="#142a4a"/></radialGradient>
      <radialGradient id="pgW" cx="45%" cy="30%" r="78%"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f3f8ff"/><stop offset="1" stop-color="#cfdef2"/></radialGradient>
      <linearGradient id="pgS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8f7a"/><stop offset="1" stop-color="#e8475c"/></linearGradient>
      <radialGradient id="pgIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#5b8fd0"/><stop offset=".6" stop-color="#24497a"/><stop offset="1" stop-color="#0d1f3a"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="189" rx="50" ry="7.5" fill="#000" opacity=".10"/>` },
        tail: {
          origin: [142, 160],
          art: `<path d="M122 154 C136 160 150 167 160 178 C146 181 130 177 120 170 Z" fill="url(#pgB)"/>`,
        },
        farArm: { origin: [74, 118], art: `<path d="${flipper}" fill="url(#pgF)"/>` },
        farLeg: { origin: [86, 166], art: foot(82, '#f2961c') },
        torso: {
          origin: [100, 172],
          art:
            `<path d="M100 94 C120 94 130 106 135 122 C146 156 134 179 100 179 C66 179 54 156 65 122 C70 106 80 94 100 94 Z" fill="url(#pgB)"/>` +
            `<path d="M100 108 C117 108 127 128 127 149 C127 167 116 175 100 175 C84 175 73 167 73 149 C73 128 83 108 100 108 Z" fill="url(#pgW)"/>`,
        },
        nearLeg: { origin: [114, 166], art: foot(118, '#ffad2e') },
        nearArm: {
          origin: [126, 118],
          art:
            `<path d="${mirror(flipper)}" fill="url(#pgH)"/>` +
            `<path d="${mirror(flipperEdge)}" fill="none" stroke="#a9c8ee" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>`,
        },
        head: {
          origin: [100, 104],
          art:
            `<path d="M95 34 C94 22 102 13 112 15 C119 17 119 26 113 27 C110 27 108 24 110 22 C104 21 102 28 106 34 Z" fill="url(#pgH)"/>` +
            `<path d="M100 30 C124 30 140 48 140 71 C140 96 124 112 100 112 C76 112 60 96 60 71 C60 48 76 30 100 30 Z" fill="url(#pgH)"/>` +
            `<path d="M100 49 C104 43 116 41 125 47 C135 55 135 73 129 85 C122 98 110 106 100 108 C90 106 78 98 71 85 C65 73 65 55 75 47 C84 41 96 43 100 49 Z" fill="url(#pgW)"/>` +
            `<ellipse cx="74" cy="83" rx="6.5" ry="4.2" fill="#ff8fa3" opacity=".75"/><ellipse cx="126" cy="83" rx="6.5" ry="4.2" fill="#ff8fa3" opacity=".75"/>` +
            e + b +
            `<g id="mouthG"></g>`,
        },
        torsoFront: {
          origin: [100, 110],
          art:
            `<path d="M112 110 C122 118 126 132 125 147 L110 149 C110 135 107 124 101 114 Z" fill="url(#pgS)" stroke="#b92f47" stroke-width="1.1"/>` +
            `<path d="M110.5 135 L125.5 134 M110 142 L125.3 141" stroke="#bdf3e2" stroke-width="3.6" fill="none"/>` +
            `<path d="M112 149 v6 M117 149 v6 M122 148 v6" stroke="#e8475c" stroke-width="2.4" stroke-linecap="round"/>` +
            `<path d="M67 100 C84 111 116 111 133 100 C137 105 138 111 136 115 C116 127 84 127 64 115 C62 111 63 105 67 100 Z" fill="url(#pgS)" stroke="#b92f47" stroke-width="1.1"/>` +
            `<path d="M79 109 l-3 13 M96 111 l-1 13 M121 108 l3 13" stroke="#bdf3e2" stroke-width="4.5" fill="none"/>`,
        },
      },
      mouth: { cx: 100, cy: 85, color: '#8a4a00', beak: true },
    }
  },
}
