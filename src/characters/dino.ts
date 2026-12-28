import { eyes, brows, mapPath } from '../draw.js'
import type { CharacterSpec } from '../types.js'
import { mirrored, crossed } from './arm-poses.js'
import { clapBeats } from '../gestures.js'
import type { SculptMesh, Tone3D } from '../body3d.js'
import { both, chain, bumps, dots, flip, type V3 } from './sculpt-kit.js'

// 3D takes the drawing's mid teal and keeps more of it in shadow, so it matches 2D.
const SKIN = '#38bea8', DEEP = '#29a293', CREAM = '#effbd6', ORANGE = '#ffa02e', CLAW = '#fdfbe6'
// The plates keep the warm shading; the teal and cream tone would turn them mustard.
const WARM: Tone3D = { shade: [0.87, 0.64, 0.42], turn: [0.9, 0.8, 0.74], rim: [1, 0.72, 0.45] }

/** A broad plate with a soft point, leaning `rot` degrees, with the drawing's glint. */
function plate(name: string, at: V3, w: number, h: number, rot: number): SculptMesh {
  const [x, y, z] = at
  const c = Math.cos((rot * Math.PI) / 180), s = Math.sin((rot * Math.PI) / 180)
  const up = (d: number): V3 => [x + d * s, y - d * c, z]
  return {
    name, color: ORANGE, line: '#d96a12', cell: 1.3, tone: WARM,
    shapes: [{ at: up(-h * 0.1), r: [w, h * 0.74, 6.5], rot }, { at: up(h * 0.62), r: [w * 0.4, h * 0.42, 4.6], rot, k: 9 }],
    paint: [{ at: [x - w * 0.35, y - h * 0.3, z + 6], r: [w * 0.18, h * 0.3, 6], rot: rot + 20, color: '#fff3c4' }],
  }
}

/** Rounded fins down the midline of the back, each pointing back and up. */
const ridges = (name: string, at: V3[]): SculptMesh => ({
  name, color: ORANGE, line: '#d96a12', cell: 1.3, tone: WARM,
  shapes: at.map(([x, y, z]) => ({ from: [x, y + 2, z + 5], to: [x, y - 6, z - 5], r: [8, 3] })),
})

/** Short arm with three claws; `side` -1 is the far one. */
function arm(side: 1 | -1): SculptMesh {
  const far = side === -1
  const claws: V3[] = [[152, 154, 21], [146.5, 158, 24], [140, 156, 23]]
  const shapes = [...chain([[122, 121, 6, 10], [137, 136, 13, 8.5], [146, 150, 18, 9.5]], 4), ...bumps(claws, 3.6, 1.5)]
  const paint = dots(claws.map(([x, y, z]): V3 => [x, y + 1, z + 1.5]), 3.8, CLAW)
  return {
    name: far ? 'farArm' : 'nearArm', color: far ? DEEP : SKIN, cell: 1.4,
    join: { to: 'torso', at: [100 + 27 * side, 123, far ? -2 : 6], r: 18 },
    shapes: far ? shapes.map((q) => flip(q, -8)) : shapes,
    paint: far ? paint.map((q) => flip(q, -8)) : paint,
  }
}

/** A thick haunch and a broad foot with three claws. */
function leg(side: 1 | -1): SculptMesh {
  const far = side === -1
  const claws: V3[] = [[112, 183.5, 27], [122, 184.5, 30], [132, 183.5, 27]]
  const shapes = [
    { at: [119, 167, 4] as V3, r: [14, 14, 15] as V3 },
    { at: [122, 180, 12] as V3, r: [17, 8.5, 18] as V3, k: 5 },
    ...bumps(claws, 3.6, 1.5),
  ]
  const paint = dots(claws.map(([x, y, z]): V3 => [x, y, z + 1.5]), 3.8, CLAW)
  return {
    name: far ? 'farLeg' : 'nearLeg', color: far ? DEEP : SKIN, cell: 1.5,
    join: { to: 'torso', at: [100 + 18 * side, 161, 5], r: 20 },
    shapes: far ? shapes.map((q) => flip(q, -6)) : shapes,
    paint: far ? paint.map((q) => flip(q, -6)) : paint,
  }
}

/**
 * Where Dino's cartoon fire starts and which way it goes, for the fire effect.
 * `x`/`y` are art units at the corner of the mouth, `z` its 3D depth. `dir` is
 * `[right, up, toward the viewer]`: across the screen on the near side, never at
 * the child. The same point is in the head layer as `.fxAnchor[data-fx="fire"]`,
 * so it follows every head pose and the facing flip.
 */
export const DINO_FIRE_ANCHOR = { x: 115, y: 99, z: 40, dir: [0.99, 0.12, 0] as const }

/**
 * Dino — a young inventor dinosaur: a pear-shaped head whose muzzle is wider
 * than the skull, three big rounded plates, a pear body and a heavy tail that
 * ends in a fourth plate.
 *
 * The head pivot sits just inside the line where the muzzle crosses the body.
 * No ears: the plates belong to the head.
 */
export const dino: CharacterSpec = {
  gestureArms: {
    clap: mirrored(clapBeats({ rot: -44, y: -6 }, { rot: -70, x: 4, y: -10 })),
    hug: crossed,
    wave: { 'lyr-nearArm': [-126, -98, -130, -100, 0].map((rot) => (rot ? { rot, x: 8 } : { rot })) },
  },
  slug: 'dino', name: 'Dino', role: 'Science',
  eyes: { x: [84, 116], y: 66, r: 10.5 }, lidColor: '#35bfa9', browColor: '#146a66',
  mouths: 'full',
  lipColor: '#dcf5bf',
  gaits: ['walk'],
  posture: {
    sad: { spine: 5, sink: 3, headDrop: 4, tail: 22, arms: -8 },
    sleepy: { spine: 3, sink: 4, headTilt: 9, tail: 14, arms: -6 },
    excited: { spine: -3, sink: -2, headDrop: -2, tail: -22, arms: 24 },
    happy: { tail: -12, arms: 8 },
    proud: { spine: -4, headDrop: -3, tail: -16, arms: 10 },
    surprised: { spine: -4, headDrop: -2, tail: -20, arms: 26 },
    shy: { headDrop: 3, tail: 10, arms: -14 },
  },
  body3d: {
    layers: {
      tail: {
        pivot: [140, 156, -16],
        parts: [
          { shape: 'sphere', at: [150, 158, -18], size: [24, 14, 13], rot: [0, 0, -14], color: '#24a893' },
          { shape: 'sphere', at: [168, 144, -18], size: [15, 10, 9], rot: [0, 0, -45], color: '#24a893' },
          { shape: 'sphere', at: [177, 129, -18], size: [9, 13, 5], rot: [0, 0, 14], color: '#ffa02e' },
        ],
      },
      farArm: {
        pivot: [74, 122, -8],
        parts: [
          { shape: 'capsule', at: [64, 135, -5], size: [8, 16, 8], rot: [0, 0, 36], color: '#1f9d89' },
          { shape: 'sphere', at: [56, 147, -3], size: [10, 9, 9], color: '#2bb39d' },
        ],
      },
      farLeg: {
        pivot: [84, 160, -6],
        parts: [
          { shape: 'sphere', at: [81, 170, -2], size: [13, 13, 13], color: '#1c8f7e' },
          { shape: 'sphere', at: [78, 179, 5], size: [17, 9, 18], color: '#219a87' },
        ],
      },
      torso: {
        pivot: [100, 170, 0],
        back: '<path d="M100 106 v62" stroke="#1f8f80" stroke-width="3" stroke-linecap="round"/>' +
          [[100, 116, 10], [100, 133, 12], [100, 151, 10]].map(([x, y, s]) =>
            `<path d="M${x} ${y! - s!} q${s! * 0.9} ${s! * 0.8} 0 ${s! * 1.6} q${-s! * 0.9} ${-s! * 0.8} 0 ${-s! * 1.6}z" fill="#ffa02e"/>`).join(''),
        parts: [
          { shape: 'sphere', at: [100, 140, 0], size: [36, 35, 30], color: '#2fb9a2' },
          { shape: 'sphere', at: [100, 146, 15], size: [23, 25, 17], color: '#effbd6' },
        ],
      },
      nearLeg: {
        pivot: [116, 160, 6],
        parts: [
          { shape: 'sphere', at: [119, 170, 4], size: [13, 13, 13], color: '#2bb39d' },
          { shape: 'sphere', at: [122, 179, 10], size: [17, 9, 18], color: '#35bfa9' },
        ],
      },
      nearArm: {
        pivot: [126, 122, 14],
        parts: [
          { shape: 'capsule', at: [136, 135, 16], size: [8, 16, 8], rot: [0, 0, -36], color: '#35bfa9' },
          { shape: 'sphere', at: [144, 147, 18], size: [10, 9, 9], color: '#3cc9b2' },
        ],
      },
      head: {
        pivot: [100, 108, 0],
        // Behind: plain skin with the plates running down the skull.
        back: '<ellipse cx="100" cy="73" rx="46" ry="46" fill="url(#dnH)"/>' +
          [[100, 46, 11], [100, 68, 9], [100, 88, 7]].map(([x, y, s]) =>
            `<path d="M${x} ${y! - s!} q${s! * 1.1} ${s! * 0.9} 0 ${s! * 1.9} q${-s! * 1.1} ${-s! * 0.9} 0 ${-s! * 1.9}z" fill="url(#dnSp)"/>`).join(''),
        parts: [
          { shape: 'sphere', at: [100, 66, 0], size: [38, 36, 35], color: '#3cc9b2' },
          { shape: 'sphere', at: [100, 91, 11], size: [43, 24, 30], color: '#3cc9b2' },
          { shape: 'sphere', at: [100, 98, 28], size: [29, 15, 14], color: '#effbd6' },
          { shape: 'sphere', at: [100, 26, -4], size: [11, 18, 6], color: '#ffa02e' },
          { shape: 'sphere', at: [73, 37, -5], size: [8, 13, 5], rot: [0, 0, -38], color: '#ffa02e' },
          { shape: 'sphere', at: [127, 37, -5], size: [8, 13, 5], rot: [0, 0, 38], color: '#ffa02e' },
        ],
      },
    },
    face: {
      layer: 'head',
      center: [100, 72, 0],
      eyes: { z: 35, iris: '#6a4418' },
      brows: { y: 48, z: 32, thick: 1.4 },
      mouth: { x: 100, y: 99, z: 42, color: '#0f5250' },
    },
    shadow: 54,
    tone: { line: '#146a66', eyeLine: '#0f5250', shade: [0.76, 0.84, 0.8], turn: [0.86, 0.92, 0.92], rim: [0.85, 0.95, 0.85] },
    sculpt: {
      head: {
        meshes: [
          {
            name: 'head', color: SKIN, cell: 1.6,
            shapes: [
              { at: [100, 65, 0], r: [38, 35, 34] },
              // jowls wider than the skull, and the muzzle standing forward
              { at: [100, 90, 7], r: [44, 21, 30], k: 11 },
              { at: [100, 97, 24], r: [31, 16, 18], k: 8 },
            ],
            paint: [
              { at: [100, 100, 38], r: [32.5, 14.5, 26], color: CREAM },
              ...both({ at: [68, 85, 26], r: [6.5, 4.4, 14], color: '#ff7ba6', opacity: 0.92, soft: 1.8 }),
              ...both({ at: [93, 82, 41], r: [2.4, 1.8, 8], color: '#11665f' }),
              ...([[70, 56, 19], [68, 65, 18], [130, 55, 18.5]] as V3[]).map((at) => ({ at, r: [2.6, 2.4, 7] as V3, color: '#239c8c' })),
            ],
          },
          plate('plateTop', [100, 25, -6], 13.5, 16, 0),
          plate('plateL', [69, 36, -7], 9.5, 14, -38),
          plate('plateR', [131, 36, -7], 9.5, 14, 38),
          ridges('headRidge', [[100, 47, -30], [100, 67, -34], [100, 87, -28]]),
        ],
      },
      torso: {
        meshes: [
          {
            name: 'torso', color: SKIN,
            shapes: [{ at: [100, 149, 0], r: [37, 28, 31] }, { at: [100, 124, 0], r: [27, 24, 25], k: 16 }],
            paint: [{ at: [100, 144, 32], r: [23.5, 32, 30], color: CREAM }],
          },
          ridges('backRidge', [[100, 117, -25], [100, 135, -31], [100, 153, -31]]),
        ],
        lines: [{
          name: 'stripe', color: '#aedb95', r: 1,
          points: [
            [[82, 136, 28.1], [100, 140, 31.2], [118, 136, 28.1]],
            [[79, 149, 26.6], [100, 154, 31.2], [121, 149, 26.6]],
            [[82, 161, 25], [100, 165, 27.3], [118, 161, 25]],
          ],
        }],
      },
      nearLeg: { meshes: [leg(1)] },
      farLeg: { meshes: [leg(-1)] },
      nearArm: { meshes: [arm(1)] },
      farArm: { meshes: [arm(-1)] },
      tail: {
        meshes: [
          {
            name: 'tail', color: SKIN,
            shapes: chain([[122, 158, -12, 19], [148, 164, -34, 16], [168, 154, -44, 11.5], [177, 139, -47, 8], [178, 128, -46, 5]], 6),
            paint: [{ at: [152, 181, -30], r: [36, 11, 34], rot: -20, color: CREAM }],
          },
          plate('tailPlate1', [152, 143, -36], 6, 9, 6),
          plate('tailPlate2', [164, 137, -43], 5.5, 8, -28),
          plate('tailEnd', [178, 121, -46], 9.5, 14, 16),
        ],
      },
    },
  },
  render({ emotion, intensity }) {
    const e = eyes(84, 116, 66, 10.5, 'dnIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes)
    const b = brows(84, 116, 48, emotion.brow, '#146a66')
    // A rounded back plate standing on (x, y), leaning `deg` from upright.
    const plate = (x: number, y: number, w: number, h: number, deg: number): string => {
      const c = Math.cos((deg * Math.PI) / 180), sn = Math.sin((deg * Math.PI) / 180)
      const stand = (d: string): string => mapPath(d, (px, py) => [x + px * c - py * sn, y + px * sn + py * c])
      const body = `M0 ${-h} C${w * 0.5} ${-h} ${w * 1.15} ${-h * 0.45} ${w} ${-h * 0.15} C${w * 0.85} ${h * 0.25} ${w * 0.4} ${h * 0.3} 0 ${h * 0.3} C${-w * 0.4} ${h * 0.3} ${-w * 0.85} ${h * 0.25} ${-w} ${-h * 0.15} C${-w * 1.15} ${-h * 0.45} ${-w * 0.5} ${-h} 0 ${-h}Z`
      const glint = `M${-w * 0.45} ${-h * 0.42} Q${-w * 0.25} ${-h * 0.75} ${w * 0.05} ${-h * 0.8}`
      return `<path d="${stand(body)}" fill="url(#dnSp)" stroke="#d96a12" stroke-width="1.2"/>` +
        `<path d="${stand(glint)}" stroke="#fff3c4" stroke-width="2.4" stroke-linecap="round" fill="none"/>`
    }
    const mirror = (d: string): string => mapPath(d, (x, y) => [200 - x, y])
    const claws = (pts: [number, number][]): string =>
      pts.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.8" ry="2.5" fill="#fdfbe6" stroke="#146a66" stroke-opacity=".35" stroke-width=".8"/>`).join('')
    // Rooted well inside the body; the edge line starts clear of the shoulder.
    const armFill = 'M80 116 C69 116 59 127 52 139 C45 150 49 158 57 157 C64 156 67 148 72 143 C77 138 84 134 85 127 C86 121 84 116 80 116 Z'
    const armEdge = 'M71 118 C62 124 57 131 52 139 C45 150 49 158 57 157 C64 156 67 148 72 143 C76 139 80 137 82 134'
    const leg = (cx: number, fx: number, fill: string): string =>
      `<path d="M${cx - 13} 171 C${cx - 14} 160 ${cx + 14} 160 ${cx + 13} 171 L${cx + 12} 181 L${cx - 12} 181 Z" fill="url(#${fill})"/>` +
      `<path d="M${fx - 18} 182 C${fx - 18} 170 ${fx + 18} 170 ${fx + 18} 182 C${fx + 18} 189 ${fx - 18} 189 ${fx - 18} 182Z" fill="url(#${fill})" stroke="#146a66" stroke-opacity=".3" stroke-width="1"/>` +
      claws([[fx - 10, 184.5], [fx, 185.6], [fx + 10, 184.5]])
    const head = 'M100 30 C124 30 138 46 138 67 C138 73 137 76 139 79 C145 85 145 94 139 102 C131 112 117 116 100 116 C83 116 69 112 61 102 C55 94 55 85 61 79 C63 76 62 73 62 67 C62 46 76 30 100 30 Z'
    return {
      grads: `
      <radialGradient id="dnH" gradientUnits="userSpaceOnUse" cx="84" cy="50" r="84"><stop offset="0" stop-color="#a6efd9"/><stop offset=".42" stop-color="#3cc9b2"/><stop offset="1" stop-color="#17867c"/></radialGradient>
      <radialGradient id="dnB" gradientUnits="userSpaceOnUse" cx="86" cy="118" r="92"><stop offset="0" stop-color="#7fe3c9"/><stop offset=".45" stop-color="#31baa3"/><stop offset="1" stop-color="#17867c"/></radialGradient>
      <radialGradient id="dnF" cx="45%" cy="25%" r="85%"><stop offset="0" stop-color="#2fae99"/><stop offset="1" stop-color="#146f6a"/></radialGradient>
      <linearGradient id="dnC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdfff0"/><stop offset="1" stop-color="#dcf5bf"/></linearGradient>
      <linearGradient id="dnSp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf4d"/><stop offset="1" stop-color="#ff8a26"/></linearGradient>
      <radialGradient id="dnIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#b07a34"/><stop offset=".6" stop-color="#6a4418"/><stop offset="1" stop-color="#2c1b06"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="103" cy="188" rx="56" ry="8" fill="#000" opacity=".10"/>` },
        tail: {
          origin: [140, 156],
          art:
            plate(152, 147, 7, 13, 6) + plate(166, 138, 6, 11, -28) +
            plate(176, 131, 10, 20, 16) +
            `<path d="M114 140 C136 152 154 150 165 137 C171 130 173 126 179 127 C186 129 186 140 180 151 C167 172 142 180 114 172 Z" fill="url(#dnB)" stroke="#146a66" stroke-opacity=".35" stroke-width="1.2"/>` +
            `<path d="M126 172 C149 175 170 165 180 148 C173 170 150 182 126 177 Z" fill="url(#dnC)" opacity=".9"/>`,
        },
        farArm: { origin: [74, 122], art: `<path d="${armFill}" fill="url(#dnF)"/>` + claws([[49.5, 153], [54.5, 156.4], [61, 154.5]]) },
        farLeg: { origin: [84, 160], art: leg(81, 78, 'dnF') },
        torso: {
          origin: [100, 170],
          art:
            `<path d="M100 100 C118 100 126 112 130 124 C141 148 137 176 100 176 C63 176 59 148 70 124 C74 112 82 100 100 100 Z" fill="url(#dnB)"/>` +
            `<path d="M100 112 C114 112 123 130 123 148 C123 165 113 172 100 172 C87 172 77 165 77 148 C77 130 86 112 100 112 Z" fill="url(#dnC)"/>` +
            `<path d="M82 137 q18 6 36 0 M79 150 q21 7 42 0 M82 162 q18 6 36 0" stroke="#aedb95" stroke-width="2.2" stroke-linecap="round" fill="none"/>`,
        },
        nearLeg: { origin: [116, 160], art: leg(119, 122, 'dnB') },
        nearArm: {
          origin: [126, 122],
          art:
            `<path d="${mirror(armFill)}" fill="url(#dnB)"/>` +
            `<path d="${mirror(armEdge)}" fill="none" stroke="#11665f" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>` +
            claws([[150.5, 153], [145.5, 156.4], [139, 154.5]]),
        },
        head: {
          origin: [100, 108],
          art:
            plate(73, 43, 10, 21, -38) + plate(127, 43, 10, 21, 38) + plate(100, 33, 14, 26, 0) +
            `<path d="${head}" fill="url(#dnH)" stroke="#146a66" stroke-opacity=".28" stroke-width="1.2"/>` +
            `<path d="M100 85 C120 85 133 90 132 99 C131 109 117 113 100 113 C83 113 69 109 68 99 C67 90 80 85 100 85 Z" fill="url(#dnC)"/>` +
            `<ellipse cx="68" cy="85" rx="6.5" ry="4.4" fill="#ff8a8a" opacity=".75"/><ellipse cx="132" cy="85" rx="6.5" ry="4.4" fill="#ff8a8a" opacity=".75"/>` +
            e + b +
            `<ellipse cx="93" cy="81.5" rx="2.3" ry="1.7" fill="#11665f"/><ellipse cx="107" cy="81.5" rx="2.3" ry="1.7" fill="#11665f"/>` +
            `<circle cx="70" cy="56" r="2.6" fill="#17867c" opacity=".45"/><circle cx="68" cy="65" r="1.7" fill="#17867c" opacity=".45"/><circle cx="130" cy="55" r="1.9" fill="#17867c" opacity=".45"/>` +
            `<g class="fxAnchor" data-fx="fire" data-x="${DINO_FIRE_ANCHOR.x}" data-y="${DINO_FIRE_ANCHOR.y}" data-dir="${DINO_FIRE_ANCHOR.dir.join(' ')}"></g>` +
            `<g id="mouthG"></g>`,
        },
      },
      mouth: { cx: 100, cy: 99, color: '#0f5250' },
    }
  },
}
