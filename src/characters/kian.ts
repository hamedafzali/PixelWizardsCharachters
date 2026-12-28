import { eyes, brows } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import type { Pose } from '../timing.js'
import type { SculptLayer, SculptMesh, SculptPaint, SculptShape } from '../body3d.js'
import { childHead, mitten, shoe, skinTone } from './people-kit.js'
import { both, chain, flip, type V3 } from './sculpt-kit.js'

/*
 * Kian — a boy, about seven: an explorer. A tall swept mop of curls, a teal
 * hoodie, navy shorts, striped socks and big red sneakers.
 *
 * Child anatomy on the roster's layers: a head on a neck (pivot y 108), arms
 * from the shoulders, legs from the hips. The shorts share one gradient in art
 * coordinates across torso and legs, so a swinging leg never shows a seam, and
 * the hoodie's waistband is `torsoFront` so it stays over the near leg.
 */
import { clapBeats } from '../gestures.js'
import { raised, level } from './arm-poses.js'

const HEAD = 'M100 30C125 30 139 46 139 67C139 90 122 105 100 105C78 105 61 90 61 67C61 46 75 30 100 30Z'

/** The curls, as one mass: a tall swoop up and to his left. */
const HAIR =
  'M60 72C54 66 52 58 57 53C52 45 57 36 66 37C66 27 76 22 84 27C88 17 103 15 109 23C118 14 134 19 134 30' +
  'C144 30 149 41 143 48C149 54 147 66 140 72C138 60 135 52 130 48C122 52 112 50 108 43C100 51 84 52 76 46C68 51 62 60 60 72Z'

const curl = (x: number, y: number, k = 1): string =>
  `<path d="M${x} ${y}c${3 * k} ${-6 * k} ${11 * k} ${-5 * k} ${10 * k} ${1 * k}c${-1 * k} ${4 * k} ${-6 * k} ${3 * k} ${-5 * k} 0" fill="none" stroke="#6b4a38" stroke-width="2.2" stroke-linecap="round"/>`

const arm = (side: -1 | 1, sleeve: string, skin: string): string => {
  const x = (dx: number): number => 100 + side * dx
  return (
    `<path d="M${x(25)} 123Q${x(30)} 129 ${x(32)} 142" stroke="#0b6f69" stroke-width="16.8" stroke-linecap="round" fill="none"/>` +
    `<path d="M${x(20)} 118Q${x(30)} 128 ${x(32)} 142" stroke="${sleeve}" stroke-width="15" stroke-linecap="round" fill="none"/>` +
    `<path d="M${x(27)} 143L${x(38)} 140" stroke="#ffd166" stroke-width="4.5" stroke-linecap="round"/>` +
    `<circle cx="${x(34.5)}" cy="150" r="7.4" fill="${skin}"/>` +
    `<ellipse cx="${x(28.6)}" cy="148" rx="3.2" ry="4.4" transform="rotate(${side * 35} ${x(28.6)} 148)" fill="${skin}"/>`
  )
}

const leg = (side: -1 | 1, far: boolean): string => {
  const x = (dx: number): number => 100 + side * dx
  return (
    `<path d="M${x(10)} 157V165" stroke="url(#knPn)" stroke-width="17" stroke-linecap="round" fill="none"/>` +
    `<path d="M${x(10.5)} 164V175" stroke="${far ? '#cf9468' : '#e3ab7d'}" stroke-width="10" fill="none"/>` +
    `<path d="M${x(10.5)} 171V180" stroke="#f4f1ea" stroke-width="11" fill="none"/>` +
    `<path d="M${x(5)} 174.5H${x(16)}" stroke="#0f8f86" stroke-width="2.4"/>` +
    `<path d="M${x(2)} 187C${x(1)} 178 ${x(8)} 176 ${x(13)} 178C${x(22)} 180 ${x(27)} 182 ${x(26)} 187Q${x(14)} 190 ${x(2)} 187Z" fill="${far ? '#c0392b' : '#e04a38'}"/>` +
    `<path d="M${x(2.5)} 187Q${x(14)} 190.5 ${x(25.5)} 187" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>` +
    `<path d="M${x(8)} 180.5l${side * 6} 1.5M${x(7)} 183.5l${side * 6} 1.5" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>`
  )
}

const HOODIE = 'M78 118C79 109 89 105 100 105C111 105 121 109 122 118L125 148Q100 156 75 148Z'

/** One arm's poses, and the same for the other arm mirrored. */
const bothArms = (far: Pose[], near: Pose[] = far) => ({
  'lyr-farArm': far,
  'lyr-nearArm': near.map((p) => ({ ...p, rot: -(p.rot ?? 0), x: -(p.x ?? 0) })),
})

// The shared arm angles do not suit these proportions. Hands meet in front of
// the chest (the arms come forward, so they are drawn a little shorter), and
// raised hands go out wide and a little further, clear of the head.
const GESTURE_ARMS: CharacterSpec['gestureArms'] = {
  wave: raised(24, 9, 2),
  point: level(24),
  clap: bothArms(clapBeats({ rot: -51, y: -6, sx: 0.85, sy: 0.85 }, { rot: -22, y: -6, sx: 0.85, sy: 0.85 })),
  // each hand crosses to the other side, one above the other
  hug: bothArms(
    [{ rot: 56 }, { rot: 52 }, { rot: -78, y: 1 }, { rot: -82, y: 1 }, { rot: -80, y: 1 }, { rot: -82, y: 1 }, { rot: 0 }],
    [{ rot: 56 }, { rot: 52 }, { rot: -78, y: -6 }, { rot: -82, y: -6 }, { rot: -80, y: -6 }, { rot: -82, y: -6 }, { rot: 0 }],
  ),
  cheer: bothArms([{ rot: 98, x: -4, sx: 1.18, sy: 1.18 }, { rot: 82, x: -4, sx: 1.18, sy: 1.18 }, { rot: 102, x: -4, sx: 1.18, sy: 1.18 }, { rot: 84, x: -4, sx: 1.18, sy: 1.18 }, { rot: 98, x: -4, sx: 1.18, sy: 1.18 }, { rot: 0 }]),
  stretch: bothArms([{ rot: 56, x: -3, sx: 1.08, sy: 1.08 }, { rot: 96, x: -4, sx: 1.18, sy: 1.18 }, { rot: 101, x: -4, sx: 1.18, sy: 1.18 }, { rot: 99, x: -4, sx: 1.18, sy: 1.18 }, { rot: 50 }, { rot: 0 }]),
  highfive: {
    'lyr-nearArm': [-90, -94, -92, -102, -88, 0].map((rot) => (rot ? { rot, x: 4, sx: 1.18, sy: 1.18 } : { rot })),
  },
}

// ── 3D ──────────────────────────────────────────────────────────────────────

const SKIN = '#e6ab7e', TEAL = '#17a99d', TRIM = '#0e827b', NAVY = '#374a7e', GOLD = '#ffd166', CURL = '#46291b'

/** The curls as clumps: [x, y, z, radius]. */
const CLUMPS: Array<[number, number, number, number]> = [
  // crown, the swoop up and to his left
  [67, 40, 2, 13], [82, 29, 6, 14], [101, 27, 8, 14], [119, 23, 6, 15], [134, 35, 0, 12], [139, 50, -4, 10], [61, 54, -2, 10],
  // along the hairline
  [73, 42, 22, 9], [87, 39, 27, 9], [102, 40, 28, 9], [117, 37, 26, 10], [129, 45, 19, 8.5],
  // back of the head down to the nape
  [77, 38, -21, 12.5], [99, 33, -23, 19], [124, 41, -21, 12], [67, 57, -18, 11], [85, 57, -28, 18], [115, 54, -32, 12.5], [133, 61, -18, 11],
  [103, 67, -36, 10], [121, 73, -26, 14], [77, 77, -24, 8], [96, 80, -30, 11], [111, 83, -25, 7.5], [67, 72, -13, 9], [133, 72, -13, 9],
]

/** A lighter curl drawn on the front of one clump, or `back` on its far side. */
const swirl = (i: number, back = false): V3[] => {
  const [x, y, z, r] = CLUMPS[i]!
  return [[-0.45, 0.25], [-0.3, -0.3], [0.2, -0.45], [0.5, -0.1], [0.3, 0.2], [0.05, 0.05]].map(([u, v]): V3 =>
    [x + u! * r, y + v! * r, z + (back ? -1 : 1) * (r * Math.sqrt(1 - u! * u! - v! * v!) + 0.3)])
}

const hair: SculptMesh = {
  name: 'hair', color: CURL, cell: 1.5, line: '#24130b',
  shapes: [
    { at: [100, 55, -9], r: [40, 30, 33] },
    // open the face
    { at: [100, 82, 28], r: [37, 37, 30], k: 4, cut: true },
    ...CLUMPS.map(([x, y, z, r]): SculptShape => ({ at: [x, y, z], r: [r, r, r], k: 3.5 })),
  ],
}

const torso: SculptLayer = {
  meshes: [
    {
      name: 'hoodie', color: TEAL, cell: 1.6, line: '#0a5f5a',
      shapes: [
        { at: [100, 135, 0], r: [23, 19, 17] },
        { at: [100, 119, -1], r: [20, 14, 13.5], k: 9 },
        { at: [100, 146, 0], r: [25, 8, 17.5], k: 6 },
        // the front pocket
        { at: [100, 138.5, 13.5], r: [15, 8.5, 6], k: 2 },
      ],
      paint: [
        { at: [100, 151, 0], r: [34, 5.5, 30], color: TRIM },
        { at: [100, 139, 19], r: [14, 7, 7], color: '#129389' },
        // a compass badge: the explorer's
        { at: [108, 125, 16], r: [5.6, 5.6, 8], color: GOLD },
        { at: [108, 125, 17], r: [1.6, 4.4, 9], color: '#c0392b' },
      ],
    },
    {
      // the hood, lying on his upper back, and its collar round the neck
      name: 'hood', color: TRIM, cell: 1.4, line: '#0a5f5a',
      shapes: [
        ...chain([[93, 111, 9, 2.6], [86.5, 111, 3, 3.8], [86, 112, -9, 5], [100, 113, -14, 6], [114, 112, -9, 5], [113.5, 111, 3, 3.8], [107, 110, 9, 2.6]], 3),
        { at: [100, 122, -15], r: [17, 14, 8], k: 4 },
      ],
    },
    { name: 'neck', color: SKIN, cell: 1.4, outline: 0, shapes: [{ from: [100, 96, 0], to: [100, 116, 0], r: [8.5, 9] }] },
    { name: 'hips', color: NAVY, cell: 1.6, line: '#1d2948', shapes: [{ at: [100, 150, 0], r: [20, 9, 13] }] },
  ],
  lines: [
    { name: 'cord', color: '#fdf6e3', r: 1, points: [[[93.5, 114, 13.8], [92.5, 120, 15.6], [92.5, 128, 17.2]], [[101.5, 114, 14.2], [101, 119, 16], [101, 125, 17.2]]] },
    { name: 'cordEnd', color: GOLD, r: 2, points: [[[92.5, 128, 17.4], [92.5, 130.5, 17.6]], [[101, 125, 17.4], [101, 127.5, 17.8]]] },
  ],
}

/** A sleeve with its cuff, and the hand; the far arm sits 16 further back. */
function arm3d(side: 1 | -1): SculptLayer {
  const far = side === -1
  // the root runs back into the chest, so a shoulder that slides forward stays joined
  const shapes = chain([[113.5, 120.5, far ? 3 : -8, 5.4], [117, 118, 7, 7.6], [127, 127, 8, 7.4], [132.5, 142, 8, 7]], 4)
  const paint: SculptPaint[] = [{ at: [132.8, 143.5, 8], r: [12, 4.2, 12], rot: -16, color: GOLD }]
  return {
    meshes: [
      {
        name: far ? 'farArm' : 'nearArm', color: far ? '#12938a' : TEAL, cell: 1.3, line: '#0a5f5a',
        join: { to: 'torso', at: [100 + 19 * side, 119, far ? -8 : 7], r: 13 },
        shapes: far ? shapes.map((q) => flip(q, -16)) : shapes,
        paint: far ? paint.map((q) => flip(q, -16)) : paint,
      },
      mitten([134.5, 149.5, 8], far ? '#d99c70' : SKIN, side, -16),
    ],
  }
}

/** Shorts, a bare shin with a striped sock, and a red sneaker. */
function leg3d(side: 1 | -1): SculptLayer {
  const far = side === -1
  const turn = <T extends SculptShape | SculptPaint>(q: T): T => (far ? flip(q, -14) : q)
  const shin: SculptPaint[] = [
    { at: [110.5, 184, 7], r: [14, 13, 14], color: '#f4f1ea' },
    { at: [110.5, 174.5, 7], r: [14, 1.5, 14], color: '#0f8f86' },
    // a plaster on his knee
    ...(far ? [] : [{ at: [111, 167.3, 12] as V3, r: [5.4, 2.3, 5] as V3, rot: -18, color: '#fbe6bc' }, { at: [111, 167.3, 13] as V3, r: [1.7, 1.7, 5] as V3, color: '#d9a86a' }]),
  ]
  return {
    meshes: [
      {
        name: far ? 'farShorts' : 'nearShorts', color: far ? '#2b3a63' : NAVY, cell: 1.3, line: '#1d2948',
        shapes: [
          turn<SculptShape>({ from: [109, 150, 6], to: [110.3, 160, 7], r: [9, 8.4] }),
          // the hem, cut level above the knee
          turn<SculptShape>({ at: [110, 176, 7], r: [20, 13.5, 20], k: 0.8, cut: true }),
        ],
      },
      {
        name: far ? 'farShin' : 'nearShin', color: far ? '#d99c70' : SKIN, cell: 1.2,
        shapes: [turn<SculptShape>({ from: [110.5, 163, 7], to: [110.5, 176, 7], r: [5.6, 5.4] }), turn<SculptShape>({ from: [110.5, 172, 7], to: [111, 181, 7], r: [6.2, 6], k: 0.8 })],
        paint: shin.map(turn),
      },
      shoe(111, 7, far ? '#c0392b' : '#e04a38', '#ffffff', side, -14),
    ],
  }
}

const KIAN_SCULPT: Partial<Record<'head' | 'torso' | 'torsoFront' | 'nearArm' | 'farArm' | 'nearLeg' | 'farLeg', SculptLayer>> = {
  head: {
    meshes: [
      childHead([100, 67, 0], SKIN, '#c98260', '#f2735f', both<SculptPaint>({ at: [74, 82, 28], r: [1.1, 1.1, 14], color: '#a9683f', opacity: 0.6 }).concat(
        both<SculptPaint>({ at: [79, 84, 30], r: [1.1, 1.1, 14], color: '#a9683f', opacity: 0.6 }))),
      hair,
    ],
    lines: [{ name: 'curl', color: '#7a5440', r: 0.9, points: [...[8, 10, 2, 3].map((i) => swirl(i)), ...[16, 13, 20].map((i) => swirl(i, true))] }],
  },
  torso,
  torsoFront: { meshes: [] },
  nearLeg: leg3d(1),
  farLeg: leg3d(-1),
  nearArm: arm3d(1),
  farArm: arm3d(-1),
}

export const kian: CharacterSpec = {
  slug: 'kian', name: 'Kian', role: 'Explorer',
  eyes: { x: [85, 115], y: 70, r: 9.6 }, lidColor: '#e7b083', browColor: '#3a2318',
  mouths: 'full',
  lipColor: '#d8906e',
  stacking: { front: ['farArm', 'nearArm'] },
  gestureArms: GESTURE_ARMS,
  gaits: ['walk'],
  posture: {
    sad: { spine: 5, sink: 2, headDrop: 6, arms: 12 },
    sleepy: { spine: 3, sink: 2, headDrop: 3, headTilt: 12, arms: 6 },
    excited: { spine: -4, sink: -3, headDrop: -2, arms: -22 },
    happy: { spine: -2, headDrop: -1, arms: -10 },
    proud: { spine: -6, sink: -2, headDrop: -4, arms: -12 },
  },
  body3d: {
    layers: {
      farArm: {
        pivot: [80, 117, -8],
        parts: [
          { shape: 'capsule', at: [73, 130, -8], size: [7.5, 26, 7.5], rot: [0, 0, 26], color: '#128f87' },
          { shape: 'sphere', at: [65.5, 150, -8], size: [7.4, 7.4, 6], color: '#dca177' },
        ],
      },
      farLeg: {
        pivot: [90, 150, -7],
        parts: [
          { shape: 'capsule', at: [90, 164, -7], size: [7, 26, 7], color: '#2b3a63' },
          { shape: 'sphere', at: [87, 182, -3], size: [12, 6, 13], color: '#c0392b' },
        ],
      },
      torso: {
        pivot: [100, 180, 0],
        depth: 17,
        back: '<path d="M70 100H130V160H70Z" fill="url(#knHd)"/>',
        parts: [{ shape: 'sphere', at: [100, 130, 0], size: [24, 26, 17], color: '#12a096' }],
      },
      nearLeg: {
        pivot: [110, 150, 7],
        parts: [
          { shape: 'capsule', at: [110, 164, 7], size: [7, 26, 7], color: '#3a4d80' },
          { shape: 'sphere', at: [113, 182, 11], size: [12, 6, 13], color: '#e04a38' },
        ],
      },
      nearArm: {
        pivot: [120, 117, 8],
        parts: [
          { shape: 'capsule', at: [127, 130, 8], size: [7.5, 26, 7.5], rot: [0, 0, -26], color: '#12a096' },
          { shape: 'sphere', at: [134.5, 150, 8], size: [7.4, 7.4, 6], color: '#e3ab7d' },
        ],
      },
      head: {
        pivot: [100, 108, 0],
        depth: 35,
        back:
          // The back of his head is hair, not the face's outline colour.
          '<circle cx="100" cy="66" r="46" fill="url(#knHair)"/>' +
          '<path d="M66 92Q100 112 134 92Q134 106 100 108Q66 106 66 92Z" fill="url(#knS)"/>',
        parts: [
          { shape: 'sphere', at: [100, 67, 0], size: [39, 37, 35], color: '#e3ab7d' },
          { shape: 'sphere', at: [103, 46, -5], size: [44, 30, 36], color: '#3a2318' },
        ],
      },
      torsoFront: {
        pivot: [100, 180, 3],
        depth: 15,
        parts: [{ shape: 'sphere', at: [100, 148, 0], size: [25, 6, 16], color: '#0c7a73' }],
      },
    },
    face: {
      layer: 'head',
      center: [100, 67, 0],
      eyes: { z: 33, iris: '#4a2a14' },
      brows: { y: 55, z: 33 },
      mouth: { x: 100, y: 91, z: 34, color: '#7a2630' },
    },
    shadow: 38,
    tone: skinTone('#7a4a30', '#5a3222'),
    sculpt: KIAN_SCULPT,
  },
  render({ emotion, intensity }) {
    const e = eyes(85, 115, 70, 9.6, 'knIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes)
    const b = brows(85, 115, 55, emotion.brow, '#3a2318')
    return {
      grads: `
      <radialGradient id="knS" cx="42%" cy="32%" r="76%"><stop offset="0" stop-color="#f6cda6"/><stop offset="1" stop-color="#dfa273"/></radialGradient>
      <linearGradient id="knHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#57382a"/><stop offset="1" stop-color="#2c1a11"/></linearGradient>
      <linearGradient id="knHd" gradientUnits="userSpaceOnUse" x1="0" y1="105" x2="0" y2="154"><stop offset="0" stop-color="#20bcae"/><stop offset="1" stop-color="#0e8a83"/></linearGradient>
      <linearGradient id="knPn" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="174"><stop offset="0" stop-color="#3f5590"/><stop offset="1" stop-color="#2a3860"/></linearGradient>
      <radialGradient id="knIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#8a5a30"/><stop offset=".6" stop-color="#4a2a14"/><stop offset="1" stop-color="#201004"/></radialGradient>
      <radialGradient id="knCo" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#7a3a1a" stop-opacity=".18"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: '<ellipse cx="100" cy="189" rx="38" ry="6" fill="#000" opacity=".11"/>' },
        farArm: { origin: [80, 117], art: arm(-1, '#128f87', '#dca177') },
        farLeg: { origin: [90, 150], art: leg(-1, true) },
        torso: {
          origin: [100, 180],
          art:
            // hips, hidden under the hoodie, then neck and the hood behind it
            '<path d="M79 140H121L120 156Q110 160 101 154H99Q90 160 80 156Z" fill="url(#knPn)"/>' +
            '<path d="M92 94H108V112Q100 118 92 112Z" fill="#d2936a"/>' +
            '<path d="M76 116C72 103 86 99 92 103L100 112L108 103C114 99 128 103 124 116Q100 128 76 116Z" fill="#0c7a73"/>' +
            `<path d="${HOODIE}" fill="url(#knHd)"/>` +
            '<path d="M90 106L100 116L110 106" fill="none" stroke="#0c7a73" stroke-width="3.4" stroke-linecap="round"/>' +
            '<path d="M95 115V127M105 115V124" stroke="#fdf6e3" stroke-width="2" stroke-linecap="round"/>' +
            '<circle cx="95" cy="128" r="2" fill="#ffd166"/><circle cx="105" cy="125" r="2" fill="#ffd166"/>' +
            '<path d="M86 134H114L118 147H82Z" fill="#000" opacity=".1"/>' +
            // a compass badge: the explorer's
            '<circle cx="112" cy="124" r="5.4" fill="#ffd166"/><path d="M112 119.6l1.6 4.4l-1.6 4.4l-1.6-4.4z" fill="#c0392b"/>',
        },
        nearLeg: {
          origin: [110, 150],
          art:
            leg(1, false) +
            // a plaster on his knee
            '<path d="M108 167.5l8-2.6" stroke="#f9e0b0" stroke-width="4.4" stroke-linecap="round"/><path d="M111 166.6l2-.7" stroke="#d9a86a" stroke-width="3" stroke-linecap="round"/>',
        },
        nearArm: { origin: [120, 117], art: arm(1, 'url(#knHd)', 'url(#knS)') },
        head: {
          origin: [100, 108],
          art:
            '<circle cx="61" cy="75" r="8.5" fill="#dfa273"/><circle cx="139" cy="75" r="8.5" fill="#dfa273"/>' +
            '<path d="M60 71q-3 4 1 8M140 71q3 4-1 8" stroke="#b8784e" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
            `<path d="${HEAD}" fill="url(#knS)"/><path d="${HEAD}" fill="url(#knCo)"/>` +
            `<path d="${HAIR}" fill="url(#knHair)"/>` +
            curl(66, 45) + curl(84, 33) + curl(108, 30) + curl(124, 40) + curl(96, 44, 0.8) +
            e + b +
            '<ellipse cx="74" cy="85" rx="6.5" ry="4.2" fill="#f2735f" opacity=".45"/><ellipse cx="126" cy="85" rx="6.5" ry="4.2" fill="#f2735f" opacity=".45"/>' +
            '<g fill="#a9683f" opacity=".65"><circle cx="73" cy="82" r="1"/><circle cx="78" cy="84" r="1"/><circle cx="127" cy="82" r="1"/><circle cx="122" cy="84" r="1"/></g>' +
            '<path d="M96.5 80q3.5 3.4 7 0" stroke="#b8784e" stroke-width="1.7" stroke-linecap="round" fill="none"/>' +
            '<g id="mouthG"></g>',
        },
        torsoFront: {
          origin: [100, 180],
          art: '<path d="M75.6 145Q100 152 124.4 145L125 150Q100 158 75 150Z" fill="#0c7a73"/>',
        },
      },
      mouth: { cx: 100, cy: 91, color: '#7a2630' },
    }
  },
}
