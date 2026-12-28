import { eyes, brows } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { clapBeats } from '../gestures.js'
import type { Pose } from '../timing.js'
import { NOVA_SCULPT } from './nova3d.js'
import { skinTone } from './people-kit.js'
import { raised, level } from './arm-poses.js'

/*
 * Nova (working name) — an astronaut girl: a dreamer who asks how far things
 * are. A round white helmet with the gold sun visor pushed up, a soft white
 * suit with violet gloves and boots, a small backpack, and two round curly
 * puffs tied with coral.
 *
 * The helmet is part of the head layer, so it turns and nods with her, and in
 * 3D the head is one round helmet with her face in its opening. Nothing is
 * ever drawn across the face: there is no glass in front of it.
 */

const curlAt = (x: number, y: number, r: number): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#nvHair)"/>`

/** A round curly puff, high on one side, gathered with a coral bobble. */
const puff = (side: -1 | 1): string => {
  const x = (dx: number): number => 100 + side * dx
  const around = [-150, -105, -60, -15, 30, 75, 120, 165]
    .map((deg) => {
      const a = (deg * Math.PI) / 180
      return curlAt(Math.round((100 + side * (28 + 10 * Math.cos(a))) * 10) / 10, Math.round((48 + 10 * Math.sin(a)) * 10) / 10, 5.4)
    })
    .join('')
  return (
    curlAt(x(28), 48, 12.5) + around +
    `<path d="M${x(25)} 40q${side * 5} -4 ${side * 10} -1M${x(30)} 50q${side * 4} 3 ${side * 8} 0M${x(27)} 45q${side * 4} -1 ${side * 6} 2" stroke="#7a523b" stroke-width="1.7" fill="none" stroke-linecap="round"/>` +
    `<circle cx="${x(20)}" cy="56" r="5" fill="#ff7a66"/><circle cx="${x(20) - 1.5}" cy="54.4" r="1.5" fill="#fff" opacity=".8"/>`
  )
}

// hair drawn smoothly back from a middle parting into the two puffs
const HAIR =
  '<path d="M65 72C61 46 78 35 100 35S139 46 135 72C132 62 128 56 120 52C112 49 105 49 100 43C95 49 88 49 80 52C72 56 68 62 65 72Z" fill="url(#nvHair)"/>' +
  '<path d="M100 36V43M97 40Q88 42 80 49M103 40Q112 42 120 49" stroke="#6b4632" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
  curlAt(66.5, 68, 4.2) + curlAt(133.5, 68, 4.2) +
  puff(-1) + puff(1)

const arm = (side: -1 | 1, sleeve: string, glove: string): string => {
  const x = (dx: number): number => 100 + side * dx
  return (
    `<path d="M${x(27)} 123Q${x(37)} 128 ${x(40)} 142" stroke="#b3b9da" stroke-width="20" stroke-linecap="round" fill="none"/>` +
    `<path d="M${x(20)} 120Q${x(37)} 126 ${x(40)} 142" stroke="${sleeve}" stroke-width="18" stroke-linecap="round" fill="none"/>` +
    `<path d="M${x(32)} 134L${x(45)} 130" stroke="#ff7a66" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M${x(34)} 143L${x(47)} 141" stroke="#8b93b8" stroke-width="5" stroke-linecap="round"/>` +
    `<circle cx="${x(42)}" cy="150" r="10" fill="${glove}"/>` +
    `<ellipse cx="${x(35.5)}" cy="148.5" rx="3.8" ry="5.4" transform="rotate(${side * 35} ${x(35.5)} 148.5)" fill="${glove}"/>`
  )
}

const leg = (side: -1 | 1, far: boolean): string => {
  const x = (dx: number): number => 100 + side * dx
  return (
    `<path d="M${x(11)} 156V172" stroke="url(#nvSt)" stroke-width="21" stroke-linecap="round" fill="none"/>` +
    `<path d="M${x(1)} 163H${x(21)}" stroke="#ff7a66" stroke-width="3.6"/>` +
    `<path d="M${x(0.5)} 186C${x(-1)} 170 ${x(3)} 167 ${x(12)} 167C${x(23)} 167 ${x(24)} 172 ${x(27)} 176C${x(33)} 179 ${x(32)} 186 ${x(29)} 187Q${x(14)} 191 ${x(0.5)} 186Z" fill="${far ? '#54409c' : '#6c52c4'}"/>` +
    `<path d="M${x(1)} 185.5Q${x(15)} 191 ${x(30.5)} 185.5" stroke="#3a2b72" stroke-width="3" fill="none" stroke-linecap="round"/>`
  )
}

const SUIT = 'M76 122C77 110 88 106 100 106C112 106 123 110 124 122L124 150Q100 158 76 150Z'

/** One arm's poses, and the same for the other arm mirrored. */
const bothArms = (far: Pose[], near: Pose[] = far) => ({
  'lyr-farArm': far,
  'lyr-nearArm': near.map((p) => ({ ...p, rot: -(p.rot ?? 0), x: -(p.x ?? 0) })),
})

// The shared arm angles do not suit these proportions. Hands meet in front of
// the chest (the arms come forward, so they are drawn a little shorter), and
// raised hands go out wide and a little further, clear of the helmet.
const GESTURE_ARMS: CharacterSpec['gestureArms'] = {
  wave: raised(35, 9, 2),
  point: level(35),
  clap: bothArms(clapBeats({ rot: -57, y: -8, sx: 0.85, sy: 0.85 }, { rot: -22, y: -8, sx: 0.85, sy: 0.85 })),
  // each hand crosses to the other side, one above the other
  hug: bothArms(
    [{ rot: 56 }, { rot: 52 }, { rot: -88, y: 1 }, { rot: -92, y: 1 }, { rot: -90, y: 1 }, { rot: -92, y: 1 }, { rot: 0 }],
    [{ rot: 56 }, { rot: 52 }, { rot: -88, y: -6 }, { rot: -92, y: -6 }, { rot: -90, y: -6 }, { rot: -92, y: -6 }, { rot: 0 }],
  ),
  cheer: bothArms([{ rot: 98, x: -4, sx: 1.18, sy: 1.18 }, { rot: 82, x: -4, sx: 1.18, sy: 1.18 }, { rot: 102, x: -4, sx: 1.18, sy: 1.18 }, { rot: 84, x: -4, sx: 1.18, sy: 1.18 }, { rot: 98, x: -4, sx: 1.18, sy: 1.18 }, { rot: 0 }]),
  stretch: bothArms([{ rot: 56, x: -3, sx: 1.08, sy: 1.08 }, { rot: 96, x: -4, sx: 1.18, sy: 1.18 }, { rot: 101, x: -4, sx: 1.18, sy: 1.18 }, { rot: 99, x: -4, sx: 1.18, sy: 1.18 }, { rot: 50 }, { rot: 0 }]),
  highfive: {
    'lyr-nearArm': [-90, -94, -92, -102, -88, 0].map((rot) => (rot ? { rot, x: 4, sx: 1.18, sy: 1.18 } : { rot })),
  },
}

export const nova: CharacterSpec = {
  slug: 'nova', name: 'Nova', role: 'Science',
  eyes: { x: [85.5, 114.5], y: 73, r: 9.6 }, lidColor: '#b9774f', browColor: '#2a1710',
  mouths: 'full',
  lipColor: '#a85a45',
  stacking: { front: ['farArm', 'nearArm'] },
  gestureArms: GESTURE_ARMS,
  gaits: ['walk', 'fly'],
  posture: {
    sad: { spine: 5, sink: 2, headDrop: 5, arms: 12 },
    sleepy: { spine: 3, sink: 2, headDrop: 3, headTilt: 11, arms: 6 },
    excited: { spine: -4, sink: -3, headDrop: -2, arms: -20 },
    happy: { spine: -2, headDrop: -1, arms: -8 },
    proud: { spine: -5, sink: -2, headDrop: -3, arms: -10 },
    surprised: { spine: -5, sink: -2, headDrop: -3, arms: -18 },
  },
  body3d: {
    layers: {
      accBack: {
        pivot: [100, 130, -20],
        depth: 12,
        parts: [{ shape: 'box', at: [100, 130, -20], size: [30, 22, 10], color: '#aab2d6' }],
      },
      farArm: {
        pivot: [80, 118, -8],
        parts: [
          { shape: 'capsule', at: [68, 131, -8], size: [8, 28, 8], rot: [0, 0, 38], color: '#cfd3ea' },
          { shape: 'sphere', at: [58, 150, -8], size: [8, 8, 7], color: '#54409c' },
        ],
      },
      farLeg: {
        pivot: [89, 152, -8],
        parts: [
          { shape: 'capsule', at: [89, 164, -8], size: [8.5, 22, 8.5], color: '#cfd3ea' },
          { shape: 'sphere', at: [87, 180, -4], size: [12, 8, 14], color: '#54409c' },
        ],
      },
      torso: {
        pivot: [100, 180, 0],
        depth: 18,
        back: '<path d="M70 100H130V162H70Z" fill="url(#nvSt)"/>',
        parts: [{ shape: 'sphere', at: [100, 130, 0], size: [25, 26, 18], color: '#eef0fb' }],
      },
      nearLeg: {
        pivot: [111, 152, 8],
        parts: [
          { shape: 'capsule', at: [111, 164, 8], size: [8.5, 22, 8.5], color: '#eef0fb' },
          { shape: 'sphere', at: [113, 180, 12], size: [12, 8, 14], color: '#6c52c4' },
        ],
      },
      nearArm: {
        pivot: [120, 118, 8],
        parts: [
          { shape: 'capsule', at: [132, 131, 8], size: [8, 28, 8], rot: [0, 0, -38], color: '#eef0fb' },
          { shape: 'sphere', at: [142, 150, 8], size: [8, 8, 7], color: '#6c52c4' },
        ],
      },
      head: {
        pivot: [100, 108, 0],
        depth: 40,
        // the back of the helmet is white all over
        back: '<circle cx="100" cy="67" r="49" fill="url(#nvHm)"/>',
        parts: [{ shape: 'sphere', at: [100, 65, 0], size: [42.5, 43, 39], color: '#eef0fb' }],
      },
      torsoFront: {
        pivot: [100, 180, 3],
        depth: 16,
        parts: [{ shape: 'sphere', at: [100, 149, 0], size: [25, 6, 17], color: '#8b93b8' }],
      },
    },
    face: {
      layer: 'head',
      center: [100, 69, 0],
      eyes: { z: 33, iris: '#3c220f' },
      brows: { y: 59, z: 33 },
      mouth: { x: 100, y: 93, z: 34, color: '#4c1420' },
    },
    shadow: 40,
    tone: skinTone('#6a3a22', '#4a2415'),
    sculpt: NOVA_SCULPT,
  },
  render({ emotion, intensity }) {
    const e = eyes(85.5, 114.5, 73, 9.6, 'nvIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes)
    const b = brows(85.5, 114.5, 59, emotion.brow, '#2a1710')
    return {
      grads: `
      <radialGradient id="nvS" cx="42%" cy="34%" r="74%"><stop offset="0" stop-color="#d29a70"/><stop offset="1" stop-color="#a9663f"/></radialGradient>
      <linearGradient id="nvHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#43281c"/><stop offset="1" stop-color="#22120b"/></linearGradient>
      <radialGradient id="nvHm" cx="38%" cy="26%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e8ebf9"/><stop offset="1" stop-color="#b9bfdf"/></radialGradient>
      <linearGradient id="nvSt" gradientUnits="userSpaceOnUse" x1="0" y1="106" x2="0" y2="176"><stop offset="0" stop-color="#fbfbff"/><stop offset="1" stop-color="#cdd2ea"/></linearGradient>
      <linearGradient id="nvGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#eda020"/></linearGradient>
      <radialGradient id="nvIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#7a4a24"/><stop offset=".6" stop-color="#3c220f"/><stop offset="1" stop-color="#180b03"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: '<ellipse cx="100" cy="189" rx="40" ry="6" fill="#000" opacity=".11"/>' },
        accBack: {
          origin: [100, 130],
          art:
            '<rect x="68" y="108" width="64" height="44" rx="12" fill="#aab2d6"/>' +
            '<path d="M73 118V142M127 118V142" stroke="#7b83ab" stroke-width="3.4" stroke-linecap="round"/>',
        },
        farArm: { origin: [80, 118], art: arm(-1, '#dfe2f3', '#6047ae') },
        farLeg: { origin: [89, 152], art: leg(-1, true) },
        torso: {
          origin: [100, 180],
          art:
            '<path d="M79 142H121L122 158Q110 162 101 155H99Q90 162 78 158Z" fill="url(#nvSt)"/>' +
            `<path d="${SUIT}" fill="url(#nvSt)"/>` +
            '<rect x="88" y="122" width="24" height="18" rx="5" fill="#6c52c4"/>' +
            '<circle cx="94" cy="128" r="2.6" fill="#ff7a66"/><path d="M104 123.6l1.4 3l3.2.4l-2.4 2.2l.7 3.2l-2.9-1.7l-2.9 1.7l.7-3.2l-2.4-2.2l3.2-.4z" fill="#ffd34d"/>' +
            '<path d="M93 135H107" stroke="#d9d3f5" stroke-width="2.4" stroke-linecap="round"/>',
        },
        nearLeg: { origin: [111, 152], art: leg(1, false) },
        nearArm: { origin: [120, 118], art: arm(1, 'url(#nvSt)', '#6c52c4') },
        head: {
          origin: [100, 108],
          art:
            // helmet shell, side pods and the little light on top
            '<path d="M100 21V12" stroke="#7b83ab" stroke-width="3.6"/><circle cx="100" cy="11" r="6.4" fill="#ff7a66"/><circle cx="98" cy="9" r="2" fill="#fff"/>' +
            '<ellipse cx="51.5" cy="72" rx="8" ry="14" fill="#ff7a66"/><ellipse cx="148.5" cy="72" rx="8" ry="14" fill="#ff7a66"/>' +
            '<circle cx="100" cy="67" r="49" fill="url(#nvHm)"/>' +
            // neck ring
            '<path d="M74 103Q100 117 126 103L124 111Q100 124 76 111Z" fill="#8b93b8"/>' +
            // the opening: rim, shadow inside, then her face
            '<ellipse cx="100" cy="71" rx="39" ry="37" fill="#8b93b8"/>' +
            '<ellipse cx="100" cy="71.5" rx="36" ry="34.5" fill="#3d3a63"/>' +
            '<path d="M100 39C122 39 134 52 134 72C134 93 119 105.5 100 105.5S66 93 66 72C66 52 78 39 100 39Z" fill="url(#nvS)"/>' +
            HAIR +
            // the gold sun visor, pushed up
            '<path d="M66 39C73 27 85 22.5 100 22.5S127 27 134 39C124 32.5 113 30.5 100 30.5S76 32.5 66 39Z" fill="url(#nvGold)" stroke="#b97d10" stroke-width="1.4"/>' +
            '<path d="M79 28.5Q88 25 99 24.8" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".8"/>' +
            e + b +
            '<ellipse cx="75.5" cy="87" rx="6.5" ry="4.2" fill="#e0574f" opacity=".5"/><ellipse cx="124.5" cy="87" rx="6.5" ry="4.2" fill="#e0574f" opacity=".5"/>' +
            '<path d="M96.5 83q3.5 3.2 7 0" stroke="#7a4326" stroke-width="1.7" stroke-linecap="round" fill="none"/>' +
            '<g id="mouthG"></g>',
        },
        torsoFront: {
          origin: [100, 180],
          art:
            '<path d="M76 144Q100 151 124 144V151Q100 159 76 151Z" fill="#8b93b8"/>' +
            '<rect x="94" y="147" width="12" height="8" rx="2.5" fill="#ffd34d"/>',
        },
      },
      mouth: { cx: 100, cy: 93, color: '#4c1420' },
    }
  },
}
