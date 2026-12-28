import { eyes, brows } from '../draw.js'
import { clapBeats } from '../gestures.js'
import type { Pose } from '../timing.js'
import type { CharacterSpec } from '../types.js'
import { CHARKHI_SCULPT, CHARKHI_TONE } from './charkhi3d.js'

/** the one edge colour, and its width */
const EDGE = 'stroke="#6e1f06" stroke-width="1.5" stroke-linejoin="round"'

/** A tyre with a five-bolt hub, under its mudguard. */
function wheel(cx: number): string {
  const bolts = [0, 72, 144, 216, 288]
    .map((a) => `<circle cx="${cx}" cy="166.5" r="1.3" fill="#4a515b" transform="rotate(${a} ${cx} 172)"/>`)
    .join('')
  return (
    `<circle cx="${cx}" cy="172" r="19" fill="#2b2d33" stroke="#111216" stroke-width="1.5"/>` +
    `<circle cx="${cx}" cy="172" r="14.5" fill="none" stroke="#50545d" stroke-width="1.5"/>` +
    `<circle cx="${cx}" cy="172" r="10" fill="url(#chM)" stroke="#4a515b" stroke-width="1.2"/>` +
    bolts +
    `<circle cx="${cx}" cy="172" r="2.8" fill="#4a515b"/>` +
    `<path d="M${cx - 22} 170C${cx - 22} 142 ${cx + 22} 142 ${cx + 22} 170" fill="none" stroke="#6e1f06" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M${cx - 22} 170C${cx - 22} 142 ${cx + 22} 142 ${cx + 22} 170" fill="none" stroke="#d2481a" stroke-width="4" stroke-linecap="round"/>`
  )
}

const headlight = (cx: number): string =>
  `<ellipse cx="${cx}" cy="140" rx="7" ry="8" fill="#ffe27a" stroke="#6e1f06" stroke-width="2"/>` +
  `<circle cx="${cx - 2}" cy="137" r="2.4" fill="#fff"/>`

/** A wire antenna with a lamp on the end. */
const antenna = (x0: number, y0: number, xc: number, yc: number, tx: number, ty: number): string =>
  `<path d="M${x0} ${y0} Q${xc} ${yc} ${tx} ${ty}" stroke="#3f454e" stroke-width="3.6" stroke-linecap="round" fill="none"/>` +
  `<circle cx="${tx}" cy="${ty}" r="5.5" fill="#ea5220" ${EDGE}/>` +
  `<circle cx="${tx - 1.7}" cy="${ty - 1.8}" r="1.7" fill="#fff" opacity=".85"/>`

/** One antenna's clap on the sculpt: open, then in to each tap. */
const sculptedTaps = (side: 1 | -1): Pose[] =>
  clapBeats({ rot: -12 * side }, { rot: 0 }).map((pose, i) => {
    const deg = [undefined, 62, undefined, 70, undefined, 66, 44][i]
    return deg === undefined ? pose : { rot: deg * side, sx: 1.09, sy: 1.09 }
  })

/**
 * Charkhi — the roster's first vehicle, and its first character with no `head`,
 * no `farLeg`/`nearLeg`, and no `farArm`/`nearArm` at all.
 *
 * - **No head layer, for a mechanical reason instead of a biological one.**
 *   The body is one continuous moulded form, bumper to roof, with no
 *   determinate line anywhere that could be called where a "head" would meet
 *   a "body" — the same conclusion as Boomi, arrived at from a car's shape
 *   rather than an owl's. The face sits straight on `torso`.
 * - **No leg layers.** The wheels are structurally the right count and
 *   position to tempt a `farLeg`/`nearLeg` mapping, but `walk`'s ±20°
 *   oscillating swing table is the wrong motion for something that should
 *   spin continuously about a fixed axle — the same "structurally capable,
 *   semantically wrong" trap `gaits` exists to block (Laki's flippers-in-arm-
 *   slots is the precedent). So the wheels are static art baked into `torso`,
 *   not a layer: nothing about them independently rotates relative to the
 *   body in this version, and a layer for a joint that does not move is the
 *   thing the head/torso rule already forbids, applied to a limb instead.
 * - **`earL`/`earR` reused for twin roof antennas**, not side mirrors — a
 *   folded-in mirror does not read as broken (real mirrors fold), so it is a
 *   bad stand-in for the ears/pigtails "did this come loose" check. An
 *   antenna is a clean structural match: `ears` is documented on
 *   `PostureSpec` as "ear / antenna / tuft angle", and this is that case.
 * - **Pivots measured off Boomi's headless convention, not Ava's/Khersi's.**
 *   Each antenna's `origin` is the literal on-curve vertex where the roofline
 *   path already ends: `[58, 80]` is the endpoint of the body path's left
 *   roof-shoulder cubic, `[142, 80]` the mirror point on the right — read
 *   directly off the drawn body, the same way Boomi's tuft origins are read
 *   off its head-triangle paths. The chord-midpoint technique Ava/Khersi use is
 *   specifically for a feature whose own centre sits *outside* the parent
 *   silhouette with no drawn base to read a pivot from; an antenna's base
 *   root is drawn exactly on the roofline, so that case does not apply here.
 * - **A new collision class: clipping in, not pulling out.** Because the
 *   antenna's root is pinned to the roofline vertex it rotates about, it
 *   cannot pull free of the body by construction — the same reason Boomi's
 *   tufts carry no penetration guard in the test suite. What *can* happen at
 *   extreme droop is the opposite: the stalk swings back down far enough that
 *   its tip crosses under the roofline it grows from. `charkhiAntennaClip` in
 *   `tools/lib/probes.mjs` measures this against the real roof cubics (the
 *   same technique `lakiRimY` uses for Laki's shell rim), swept across every
 *   emotion at every intensity; the measured worst case is recorded in
 *   `tools/baselines/geometry.json` rather than guessed.
 */
export const charkhi: CharacterSpec = {
  slug: 'charkhi', name: 'Charkhi', role: 'Roads',
  eyes: { x: [76, 124], y: 104, r: 13 }, lidColor: '#e1f5fe', browColor: '#2a2a2a',
  // No leg or arm layers exist, so `walk`/`fly` are structurally impossible —
  // `canDrive` is false for both before the declaration is even read. `roll`
  // is different: it drives `root`/`torso` only, which every character has,
  // so it is declared here. It is a chassis bob on the suspension, not the
  // wheels spinning — the wheels are still static art baked into `torso` (see
  // the class doc above), unchanged by this. See `ROLL_PHASES` in
  // `locomotion.ts` for why that is the honest scope of this gait for now.
  gaits: ['roll'],
  // No arms to clap with: the two antennas tap together over the roof on each
  // beat, and the car bounces on its springs.
  gestureArms: {
    clap: {
      'rig-body': clapBeats({ y: -3, sx: 0.98, sy: 1.03 }, { y: 1, sx: 1.04, sy: 0.96 }),
      'lyr-earL': clapBeats({ rot: -12 }, { rot: 72, sx: 1.09, sy: 1.09 }),
      'lyr-earR': clapBeats({ rot: 12 }, { rot: -72, sx: 1.09, sy: 1.09 }),
    },
  },
  // A car body barely leans (small spine travel) and the antennas are rigid
  // wire, not fur, so they get noticeably less travel than the shared
  // preset — the same "narrower than default" call Khersi makes for stiff
  // round ears, applied here because the material is rigid rather than soft.
  // No headTilt/headDrop/tail/arms: there is nothing on this character for
  // those channels to land on, the same dead end Boomi's headDrop reaches.
  posture: {
    sad: { spine: 2, sink: 1, ears: 18 },
    sleepy: { spine: 1, sink: 2, ears: 10 },
    excited: { spine: -2, ears: -14 },
    happy: { ears: -8 },
    thinking: { ears: 6 },
    surprised: { ears: -16 },
  },
  // Motion-engine tuning. Wire with a ball on the end whips fast and stiff,
  // not slow and floppy like fur, so the antenna springs are higher and
  // looser. The lag `limit` is measured, not picked: past ~13.9° on top of
  // the sad posture the stalk dips within 1 unit of the roofline (the same
  // floor the posture guard uses), so 10° keeps 1.09 of margin — see
  // `test/motion.test.mjs`. A car body barely pitches forward on the road.
  motion: {
    secondary: {
      layers: {
        earL: { spring: { freq: 5, damping: 0.3 }, limit: 10 },
        earR: { spring: { freq: 5, damping: 0.3 }, limit: 10 },
      },
    },
    body: { lean: { roll: 2 } },
  },
  // Read off the layers below. No head: the face rides the torso, a 70×50
  // body at (100, 122), 40 deep, with the windscreen standing 24 proud of its
  // middle. The eyes on the windscreen sit at z≈39, the brows at z≈36 and the
  // mouth on the bumper at z≈37. The wheels face the viewer, as drawn.
  body3d: {
    // The sculpted roof and windscreen stand higher than the drawn roof. The
    // antennas lag their poses, by less on each beat, so each tap is aimed by
    // itself to meet above the roof: the last one, held, is aimed lowest.
    gestureArms: {
      clap: { 'lyr-earL': sculptedTaps(1), 'lyr-earR': sculptedTaps(-1) },
    },
    layers: {
      torso: {
        pivot: [100, 148, 0],
        parts: [
          { shape: 'sphere', at: [100, 122, 0], size: [70, 50, 40], color: '#e64a19' },
          { shape: 'sphere', at: [100, 108, 24], size: [58, 44, 16], color: '#d6f0fc' },
          { shape: 'cylinder', at: [62, 172, 8], size: [19, 10, 19], rot: [90, 0, 0], color: '#262626' },
          { shape: 'cylinder', at: [138, 172, 8], size: [19, 10, 19], rot: [90, 0, 0], color: '#262626' },
          { shape: 'cylinder', at: [62, 172, 9], size: [9, 10.5, 9], rot: [90, 0, 0], color: '#9aa0a6', noOutline: true },
          { shape: 'cylinder', at: [138, 172, 9], size: [9, 10.5, 9], rot: [90, 0, 0], color: '#9aa0a6', noOutline: true },
        ],
      },
      earL: {
        pivot: [58, 80, -6],
        parts: [
          { shape: 'capsule', at: [51, 60, -6], size: [1.5, 40, 1.5], rot: [0, 0, -19], color: '#5a5f66' },
          { shape: 'sphere', at: [44, 40, -6], size: [5, 5, 5], color: '#e64a19' },
        ],
      },
      earR: {
        pivot: [142, 80, -6],
        parts: [
          { shape: 'capsule', at: [149, 60, -6], size: [1.5, 40, 1.5], rot: [0, 0, 19], color: '#5a5f66' },
          { shape: 'sphere', at: [156, 40, -6], size: [5, 5, 5], color: '#e64a19' },
        ],
      },
    },
    face: {
      layer: 'torso',
      center: [100, 122, 0],
      eyes: { z: 39, iris: '#2e4a64' },
      brows: { y: 84, z: 36 },
      // A little above the drawing's: an open mouth then stays inside the screen.
      mouth: { x: 100, y: 136, z: 44, color: '#7a1f00' },
    },
    shadow: 56,
    sculpt: CHARKHI_SCULPT,
    tone: CHARKHI_TONE,
  },
  render({ emotion, intensity }) {
    const e = eyes(76, 124, 104, 13, 'chIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes)
    const b = brows(76, 124, 84, emotion.brow, '#2a2a2a')
    return {
      grads: `
      <radialGradient id="chB" cx="34%" cy="18%" r="92%"><stop offset="0" stop-color="#ffa17e"/><stop offset=".5" stop-color="#ea5220"/><stop offset="1" stop-color="#a8320f"/></radialGradient>
      <linearGradient id="chG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fcff"/><stop offset="1" stop-color="#a9def8"/></linearGradient>
      <linearGradient id="chM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9edf2"/><stop offset="1" stop-color="#8b939d"/></linearGradient>
      <radialGradient id="chIris" cx="38%" cy="28%" r="76%"><stop offset="0" stop-color="#5a7a9a"/><stop offset=".55" stop-color="#2e4a64"/><stop offset="1" stop-color="#12202e"/></radialGradient>`,
      art: '',
      layers: {
        shadow: { art: `<ellipse cx="100" cy="188" rx="56" ry="8" fill="#000" opacity=".11"/>` },
        torso: {
          origin: [100, 148],
          art:
            // The body silhouette. `charkhiAntennaClip` in probes.mjs evaluates the
            // second and third `C` segments below directly (the left roof-shoulder
            // ending at [58,80] and the apex running to [142,80]) rather than an
            // approximation, so this path is the ground truth for that guard too.
            `<path d="M40 168 C30 168 26 150 30 128 C33 108 42 92 58 80 C72 68 128 68 142 80 ` +
            `C158 92 167 108 170 128 C174 150 170 168 160 168 Z" fill="url(#chB)" ${EDGE}/>` +
            // the roof's shine, from the upper left
            `<path d="M38 112C43 100 51 90 62 83C68 80 75 78 82 77" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3.5" stroke-linecap="round"/>` +
            // panel seams down the flanks
            `<path d="M40 122C37 132 36 142 38 150M160 122C163 132 164 142 162 150" fill="none" stroke="#8a2a0c" stroke-width="1.5" stroke-linecap="round"/>` +
            // windscreen in its frame, with two reflections
            `<ellipse cx="100" cy="108" rx="58" ry="44" fill="url(#chG)" stroke="#8a2a0c" stroke-width="3.5"/>` +
            `<ellipse cx="100" cy="108" rx="54.5" ry="40.5" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>` +
            `<path d="M54 96C58 86 66 78 78 74" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>` +
            `<path d="M50 108v-2" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>` +
            headlight(45) + headlight(155) +
            // grille and bumper
            `<rect x="86" y="154" width="28" height="7" rx="3.5" fill="#6e1f06"/>` +
            `<path d="M93 155.5v4M100 155.5v4M107 155.5v4" stroke="#c9ced6" stroke-width="1.6" stroke-linecap="round"/>` +
            `<rect x="76" y="163" width="48" height="10" rx="5" fill="url(#chM)" stroke="#4a515b" stroke-width="1.5"/>` +
            wheel(62) + wheel(138) +
            e + b +
            `<g id="mouthG"></g>`,
        },
        earL: { origin: [58, 80], art: antenna(58, 80, 50, 55, 44, 40) },
        earR: { origin: [142, 80], art: antenna(142, 80, 150, 55, 156, 40) },
      },
      mouth: { cx: 100, cy: 140, color: '#7a1f00' },
    }
  },
}
