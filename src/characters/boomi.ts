import { eyes, brows } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { clapBeats } from '../gestures.js'
import { raised, level } from './arm-poses.js'
import { BOOMI_SCULPT, BOOMI_TONE } from './boomi3d.js'

const LID = { cover: 0.74, line: 0.15 }
/** the one edge colour, and its width */
const EDGE = 'stroke="#3f37a6" stroke-width="1.5" stroke-linejoin="round"'

const BODY = 'M100 94C128 94 145 113 145 136C145 160 127 176 100 176C73 176 55 160 55 136C55 113 72 94 100 94Z'
/** the head, closed for its fill; the edge below leaves the chin open */
const HEAD = 'M100 44C134 44 155 62 155 89C155 113 131 127 100 127C69 127 45 113 45 89C45 62 66 44 100 44Z'
const CROWN = 'M62 117C51 111 45 101 45 89C45 62 66 44 100 44C134 44 155 62 155 89C155 101 149 111 138 117'

/** A wing with three feather tips; `side` 1 is the near (right) one. No edge where it leaves the body. */
function wingPaths(side: 1 | -1): { fill: string; edge: string; feathers: string } {
  const x = (v: number): number => 100 + (v - 100) * side
  const tips =
    `C${x(159)} 119 ${x(170)} 138 ${x(167)} 159Q${x(161)} 153 ${x(157)} 157Q${x(158)} 165 ${x(149)} 168Q${x(149)} 159 ${x(142)} 159`
  return {
    fill: `M${x(131)} 116C${x(133)} 108 ${x(144)} 106 ${x(151)} 112${tips}C${x(135)} 147 ${x(130)} 132 ${x(131)} 116Z`,
    edge: `M${x(142)} 108C${x(146)} 108 ${x(148)} 110 ${x(151)} 112${tips}C${x(138)} 152 ${x(135)} 146 ${x(133)} 139`,
    feathers: `M${x(147)} 122Q${x(159)} 134 ${x(160)} 148M${x(141)} 130Q${x(148)} 141 ${x(149)} 151`,
  }
}

function wing(side: 1 | -1): string {
  const w = wingPaths(side)
  return (
    `<path d="${w.fill}" fill="url(#bmW${side > 0 ? 'n' : 'f'})"/>` +
    `<path d="${w.edge}" fill="none" ${EDGE} stroke-linecap="round"/>` +
    `<path d="${w.feathers}" fill="none" stroke="#7e86f0" stroke-width="2.6" stroke-linecap="round"/>`
  )
}

/** the wing as 3D inflates it */
function wing3d(side: 1 | -1): string {
  const w = wingPaths(side)
  return `<path d="${w.fill}" fill="#3a30b0"/><path d="${w.feathers}" fill="none" stroke="#6a70e0" stroke-width="3" stroke-linecap="round"/>`
}

/** An owl's foot, three toes forward. */
function talon(x: number): string {
  const d = `M${x} 174v8M${x} 178q-7 1 -10 8M${x} 178v10M${x} 178q7 1 10 8`
  return (
    `<path d="${d}" fill="none" stroke="#a85d00" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="#f5a400" stroke-width="4.4" stroke-linecap="round"/>`
  )
}

/**
 * Boomi, a little owl. It reads at 64 px by a head wider than its body, two ear
 * tufts that point out, and orange toes. The head turns over the body on one
 * shared fill, so no neck line shows.
 */
export const boomi: CharacterSpec = {
  meetDrop: 12,
  slug: 'boomi', name: 'Boomi', role: 'Letters',
  eyes: { x: [78, 122], y: 84, r: 14.5 }, lidColor: '#d4ddff', browColor: '#2f2a8a',
  lid: LID,
  // Both, and both really driven: the talons are drawn legs.
  gaits: ['fly', 'walk'],
  // A stiff round bird: little spine travel, no tail; the tufts and the head carry it.
  posture: {
    sad: { spine: 4, sink: 2, ears: 30, headDrop: 3 },
    sleepy: { spine: 2, sink: 5, ears: 18, headTilt: 10, headDrop: 3 },
    excited: { ears: -24, headDrop: -2 },
    surprised: { headDrop: -3 },
    happy: { ears: -12 },
    thinking: { headTilt: 10, ears: 6 },
  },
  // Both wings lie over the body, so a hug and a clap are seen.
  stacking: { front: ['farArm', 'nearArm'] },
  gestureArms: {
    clap: {
      'lyr-farArm': clapBeats({ rot: -74 }, { rot: -42 }),
      'lyr-nearArm': clapBeats({ rot: 74 }, { rot: 42 }),
    },
    hug: {
      'lyr-farArm': [{ rot: 24 }, { rot: 22 }, { rot: -72 }, { rot: -78 }, { rot: -74 }, { rot: -78 }, { rot: 0 }],
      'lyr-nearArm': [{ rot: -24 }, { rot: -22 }, { rot: 72 }, { rot: 78 }, { rot: 74 }, { rot: 78 }, { rot: 0 }],
    },
    wave: raised(31, 8, 0, 1.1),
    point: level(31),
  },
  body3d: {
    layers: {
      farArm: {
        pivot: [62, 116, 6],
        depth: 10,
        art: wing3d(-1),
        // A capsule, so that its far end, the hand a gesture aims, is the drawn tip.
        parts: [{ shape: 'capsule', at: [48, 139, 6], size: [13, 36, 10], rot: [0, 0, 30], color: '#3a30b0' }],
      },
      farLeg: {
        pivot: [84, 176, 4],
        parts: [{ shape: 'capsule', at: [84, 182, 4], size: [3, 8, 3], color: '#f5a400' }],
      },
      torso: {
        pivot: [100, 172, 0],
        parts: [
          { shape: 'sphere', at: [100, 135, 0], size: [45, 41, 38], color: '#5f68e6' },
          { shape: 'sphere', at: [100, 144, 18], size: [29, 29, 24], color: '#d4dbf8' },
        ],
      },
      nearLeg: {
        pivot: [116, 176, 6],
        parts: [{ shape: 'capsule', at: [116, 182, 6], size: [3, 8, 3], color: '#f5a400' }],
      },
      nearArm: {
        pivot: [138, 116, 14],
        depth: 10,
        art: wing3d(1),
        parts: [{ shape: 'capsule', at: [152, 139, 14], size: [13, 36, 10], rot: [0, 0, -30], color: '#3a30b0' }],
      },
      earL: {
        pivot: [68, 56, -4],
        parts: [{ shape: 'cone', at: [60, 45, -4], size: [13, 34, 8], rot: [0, 0, -40], color: '#5f68e6' }],
      },
      earR: {
        pivot: [132, 56, -4],
        parts: [{ shape: 'cone', at: [140, 45, -4], size: [13, 34, 8], rot: [0, 0, 40], color: '#5f68e6' }],
      },
      head: {
        pivot: [100, 116, 0],
        parts: [
          { shape: 'sphere', at: [100, 86, 0], size: [54, 41, 38], color: '#5f68e6' },
          { shape: 'sphere', at: [79, 85, 27], size: [25, 25, 9], color: '#eef1ff' },
          { shape: 'sphere', at: [121, 85, 27], size: [25, 25, 9], color: '#eef1ff' },
        ],
      },
    },
    face: {
      layer: 'head',
      center: [100, 86, 0],
      eyes: { z: 36, iris: '#8a4e14' },
      brows: { y: 58, z: 30 },
      mouth: { x: 100, y: 107, z: 40, color: '#f19100' },
    },
    shadow: 50,
    tone: BOOMI_TONE,
    sculpt: BOOMI_SCULPT,
  },
  render({ emotion, intensity }) {
    const e = eyes(78, 122, 84, 14.5, 'bmIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes, LID)
      .replace(/(class="lidLo"[^>]*? cy=")[^"]*"/g, `$1${84 + 14.5 * 1.55}"`)
    const b = brows(78, 122, 57, emotion.brow, '#2f2a8a')
    return {
      grads: `
      <radialGradient id="bmB" gradientUnits="userSpaceOnUse" cx="86" cy="72" r="116"><stop offset="0" stop-color="#a3adfd"/><stop offset=".5" stop-color="#5f68e6"/><stop offset="1" stop-color="#3f36b4"/></radialGradient>
      <linearGradient id="bmWn" gradientUnits="userSpaceOnUse" x1="136" y1="112" x2="162" y2="164"><stop offset="0" stop-color="#545bd8"/><stop offset="1" stop-color="#352ca6"/></linearGradient>
      <linearGradient id="bmWf" gradientUnits="userSpaceOnUse" x1="64" y1="112" x2="38" y2="164"><stop offset="0" stop-color="#4f55d0"/><stop offset="1" stop-color="#2f278f"/></linearGradient>
      <linearGradient id="bmBe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1ff"/><stop offset="1" stop-color="#c3ccf8"/></linearGradient>
      <radialGradient id="bmD" cx="42%" cy="30%" r="74%"><stop offset="0" stop-color="#fbfcff"/><stop offset="1" stop-color="#d4ddff"/></radialGradient>
      <radialGradient id="bmIris" cx="38%" cy="28%" r="74%"><stop offset="0" stop-color="#c9822e"/><stop offset=".5" stop-color="#8a4e14"/><stop offset="1" stop-color="#2a1a0a"/></radialGradient>
      <linearGradient id="bmBk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd15a"/><stop offset="1" stop-color="#f19100"/></linearGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="188" rx="50" ry="8" fill="#000" opacity=".11"/>` },
        farArm: { origin: [62, 116], art: wing(-1) },
        farLeg: { origin: [84, 176], art: talon(84) },
        torso: {
          origin: [100, 172],
          art:
            `<path d="${BODY}" fill="url(#bmB)" ${EDGE}/>` +
            `<ellipse cx="100" cy="145" rx="29" ry="29" fill="url(#bmBe)"/>` +
            // breast feathers
            `<path d="M84 138q5 6 10 0M106 138q5 6 10 0M95 147q5 6 10 0M84 156q5 6 10 0M106 156q5 6 10 0" fill="none" stroke="#8d96e6" stroke-width="2" stroke-linecap="round"/>`,
        },
        nearLeg: { origin: [116, 176], art: talon(116) },
        nearArm: { origin: [138, 116], art: wing(1) },
        // The tufts point out, and turn about where they leave the head.
        earL: {
          origin: [68, 56],
          art: `<path d="M52 70C49 54 45 40 40 27C55 31 72 39 86 50Z" fill="url(#bmB)" ${EDGE}/>`,
        },
        earR: {
          origin: [132, 56],
          art: `<path d="M148 70C151 54 155 40 160 27C145 31 128 39 114 50Z" fill="url(#bmB)" ${EDGE}/>`,
        },
        head: {
          origin: [100, 116],
          art:
            `<path d="${HEAD}" fill="url(#bmB)"/>` +
            `<path d="${CROWN}" fill="none" ${EDGE} stroke-linecap="round"/>` +
            // The facial discs are feathering, not eyelids: they stay put while
            // the eye widens inside them.
            `<circle cx="78" cy="85" r="25" fill="url(#bmD)"/><circle cx="122" cy="85" r="25" fill="url(#bmD)"/>` +
            `<circle cx="78" cy="85" r="25" fill="none" stroke="#aab6f2" stroke-width="1.5"/>` +
            `<circle cx="122" cy="85" r="25" fill="none" stroke="#aab6f2" stroke-width="1.5"/>` +
            e + b +
            `<g id="mouthG"></g>`,
        },
      },
      mouth: { cx: 100, cy: 107, color: '#f19100', beak: true },
    }
  },
}
