/**
 * Where an arm goes in 3D, as pure geometry.
 *
 * The 2D library turns an arm by an angle in the drawing's plane, which cannot
 * say "toward the viewer" or "hands together". Every character also draws its
 * arm differently — hanging, angled out, or a wing lying almost level — so a
 * 3D gesture names a *direction* or a *point*, and this works out the pose that
 * gets a given character's arm there.
 *
 * Conventions follow `writePose`: scale, then roll (`rot`, negated), pitch
 * (`rotX`), yaw (`rotY`), about the shoulder. World x right, y up, z toward the
 * viewer; `side` is +1 for the near arm (screen right), -1 for the far.
 */

import * as THREE from 'three'
import type { CharacterSpec } from '../types.js'
import type { Part3D } from '../body3d.js'
import type { Pose } from '../timing.js'
import { artEuler, artToWorld } from './build.js'

export type ArmKey =
  | 'rest'
  | (ArmShape & {
      /**
       * Played instead by an arm too stubby to get anywhere in front of the
       * body (a flipper): there a point it cannot reach reads as nothing, and a
       * big plain swing still reads.
       */
      stubby?: ArmKey
      /**
       * Played instead by a broad wing (a layer with `art` of its own), which
       * pitched toward the viewer is only a bar across the chest: it flaps in
       * across the front, flat to the viewer, the way an owl claps.
       */
      broad?: ArmKey
    })

type ArmShape =
  | {
      /** degrees from hanging straight down, outward and up; absolute, default 0 */
      out?: number
      /** degrees the arm then swings toward the viewer */
      fwd?: number
      /** degrees the forward arm then swings to the midline; negative = outward */
      across?: number
      /** shoulder up, art units */
      lift?: number
      /** shoulder toward the viewer, art units */
      slide?: number
      /** arm length factor */
      stretch?: number
    }
  | {
      /**
       * The hand goes to a point: `side` art units from the midline toward this
       * arm's own side (negative = crossed over), `up` above shoulder height,
       * `front` in front of the chest's front surface.
       */
      reach: [side: number, up: number, front: number]
      lift?: number
      slide?: number
      /** the hand takes the character's `clapDrop` */
      low?: boolean
      /** the key where the arms close in front: it takes the character's `meetDrop` */
      meet?: boolean
    }

export interface ArmRig {
  side: 1 | -1
  /** the shoulder, world space at rest */
  pivot: THREE.Vector3
  /** shoulder → hand at rest, world axes */
  hand: THREE.Vector3
  /** rest angle of `hand` from straight down, degrees, positive outward */
  rho: number
  length: number
  /** world z of the front of the chest */
  chest: number
  /** a broad wing rather than a limb */
  broad: boolean
  /** the character's `clapDrop` */
  drop?: number
  /** the character's `meetDrop` */
  meetDrop?: number
  /** the character's `armReach`, for its near arm */
  reach?: number
  /** the other arm of a character with `armReach`: a trunk hangs where its hand would go */
  under?: boolean
}

const D2R = Math.PI / 180
const R2D = 180 / Math.PI
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)

/** How far a part extends from its centre along the world direction `dir`. */
function support(p: Part3D, dir: THREE.Vector3): number {
  // The direction in the part's own axes, where its size is stated.
  const l = dir.clone().applyQuaternion(new THREE.Quaternion().setFromEuler(artEuler(p.rot)).invert())
  const [a, b, c] = p.size
  switch (p.shape) {
    case 'box': return Math.abs(a * l.x) + Math.abs(b * l.y) + Math.abs(c * l.z)
    case 'capsule': return Math.abs(l.y) * b / 2 + Math.hypot(a * l.x, a * l.y, c * l.z)
    case 'torus': return (a + b) * Math.hypot(l.x, l.y) + b * Math.abs(l.z)
    case 'cone':
    case 'cylinder': return Math.hypot(a * l.x, b / 2 * l.y, c * l.z)
    default: return Math.hypot(a * l.x, b * l.y, c * l.z)
  }
}

/**
 * The points of a part that could be the hand: a capsule's two ends, and for
 * anything else the spot halfway from its centre to its surface, going away
 * from the shoulder.
 */
function handPoints(p: Part3D, pivot: THREE.Vector3): THREE.Vector3[] {
  const at = artToWorld(p.at)
  if (p.shape === 'capsule') {
    const half = new THREE.Vector3(0, p.size[1] / 2, 0).applyEuler(artEuler(p.rot))
    return [at.clone().add(half), at.clone().sub(half)]
  }
  const dir = at.clone().sub(pivot).normalize()
  return [at.addScaledVector(dir, support(p, dir) / 2)]
}

export function armRig(spec: CharacterSpec, layer: 'nearArm' | 'farArm'): ArmRig {
  const layers = spec.body3d?.layers
  const arm = layers?.[layer]
  if (!arm) throw new Error(`${spec.slug} has no 3D ${layer}`)
  const side = layer === 'nearArm' ? 1 : -1
  const pivot = artToWorld(arm.pivot)
  const hand = new THREE.Vector3()
  for (const part of arm.parts) {
    for (const p of handPoints(part, pivot)) {
      p.sub(pivot)
      if (p.lengthSq() > hand.lengthSq()) hand.copy(p)
    }
  }
  const front = new THREE.Vector3(0, 0, 1)
  const chest = Math.max(
    0,
    ...[layers.torso, layers.torsoFront].flatMap((l) => l?.parts ?? []).map((p) => p.at[2] + support(p, front)),
  )
  return { side, pivot, hand, rho: Math.atan2(side * hand.x, -hand.y) * R2D, length: hand.length(), chest, broad: arm.art !== undefined, drop: spec.clapDrop, meetDrop: spec.meetDrop, reach: layer === 'nearArm' ? spec.armReach : undefined, under: layer === 'farArm' && spec.armReach !== undefined }
}

/** An arm drawn lying along x lengthens along x; a hanging one along y. */
const alongX = (rig: ArmRig): boolean => Math.abs(rig.rho) > 45

/** The rest arm after a stretch, and its angle from straight down in the art's plane. */
function stretched(rig: ArmRig, q: number): { v: THREE.Vector3; rho: number } {
  const { x, y, z } = rig.hand
  // `writePose` scales depth with width, so z goes wherever x goes.
  const v = alongX(rig) ? new THREE.Vector3(x * q, y, z * q) : new THREE.Vector3(x, y * q, z)
  return { v, rho: Math.atan2(rig.side * v.x, -v.y) * R2D }
}

/** The scale that makes the arm `len` long. Only one axis scales, so it is not simply a ratio. */
function scaleFor(rig: ArmRig, len: number): number {
  const { x, y, z } = rig.hand
  const grow = alongX(rig) ? x * x + z * z : y * y
  const keep = rig.length * rig.length - grow
  return Math.sqrt(Math.max(0, len * len - keep) / grow)
}

const withStretch = (rig: ArmRig, pose: Pose, q: number): Pose =>
  q === 1 ? pose : alongX(rig) ? { ...pose, sx: q } : { ...pose, sy: q }

/**
 * A solved pose held to the arm's `reach`. Apart from {@link armPose}, which
 * stays the pure solver: only what plays a gesture on a figure needs this.
 */
export function boundArm(rig: ArmRig, pose: Pose): Pose {
  const { reach } = rig
  if (reach === undefined) return pose
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
  const out: Pose = { ...pose }
  if (out.rot !== undefined) out.rot = Math.max(-reach, out.rot)
  if (out.rotX !== undefined) out.rotX = clamp(out.rotX, -reach, reach)
  if (out.rotY !== undefined) out.rotY = clamp(out.rotY, -reach, reach)
  // Nor is it drawn out long: a trunk stretched towards a target looks torn off.
  if (out.sx !== undefined) out.sx = Math.min(out.sx, 1.05)
  if (out.sy !== undefined) out.sy = Math.min(out.sy, 1.05)
  // Nor does its root ride up, as a shoulder does: it would cover an eye.
  if (out.y !== undefined) out.y = Math.max(out.y, 0)
  // Raised from where it roots, just under an eye, a trunk lies across it. It
  // swings out to its own side first, and goes up from there.
  if (out.rot !== undefined && out.rot < -25) {
    // How far past level the key asked for, 0 to 1. A wave's two keys differ
    // only there, so the trunk dips and turns by it instead of holding still.
    const swing = clamp((-pose.rot! - 83) / 28, 0, 1)
    Object.assign(out, { x: 10, y: 8, z: -3, rot: Math.max(out.rot, -48) + 20 * swing, rotX: -40, rotY: -10 - 25 * swing })
  }
  return out
}

/**
 * A gesture's key as this arm may play it: an `under` hand stays low, on its
 * own side and against the chest, clear of the trunk and ears. Applied by what
 * plays a gesture, like {@link boundArm}.
 */
export function boundKey(rig: ArmRig, key: ArmKey): ArmKey {
  if (!rig.under || key === 'rest') return key
  if ('reach' in key) {
    const [s, up, front] = key.reach
    return { ...key, reach: [Math.max(s, 24), Math.min(up, -18), Math.min(front, -6)] }
  }
  // Raised any further, the foreleg runs into the ear or lies across the eye.
  return { ...key, out: Math.min(key.out ?? 0, 70), lift: Math.min(key.lift ?? 0, 6), stretch: Math.min(key.stretch ?? 1, 1.15) }
}

/** The pose that puts this arm where `key` says, within the arm's limits. */
export function armPose(rig: ArmRig, key: ArmKey): Pose {
  return aim(rig, key)
}

function aim(rig: ArmRig, key: ArmKey, crossing = false, meet = key !== 'rest' && 'meet' in key && key.meet === true): Pose {
  if (key === 'rest') return {}
  // Judged by the arm against the chest it has to get round, not by character.
  if (key.stubby && rig.length < 0.5 * rig.chest) return aim(rig, key.stubby, false, meet)
  if (key.broad && rig.broad) return aim(rig, key.broad, true, meet)
  const { side } = rig
  // A wing reads by its width; drawn out long it reads as a stick again.
  const longest = rig.broad ? 1.15 : 1.5
  const lift = key.lift ?? 0
  // The two drops are not added up: the lower one counts.
  const low = 'low' in key && key.low === true ? rig.drop ?? 0 : 0
  const down = meet ? Math.max(0, (rig.meetDrop ?? 0) - low) : 0
  let slide = key.slide ?? 0
  // A wing crossing the front starts from the same depth on both sides, as a
  // reach does: the far one's shoulder sits well behind the chest.
  if (crossing) slide += Math.max(0, 0.35 * rig.chest - rig.pivot.z)

  if (!('reach' in key)) {
    const q = Math.min(key.stretch ?? 1, longest)
    // Turning from the arm's own rest angle makes `out` mean the same on every character.
    return withStretch(rig, {
      rot: -side * ((key.out ?? 0) - stretched(rig, q).rho),
      rotX: -(key.fwd ?? 0),
      rotY: -side * (key.across ?? 0),
      y: down - lift,
      z: slide,
    }, q)
  }

  const [s, up, front] = key.reach
  const target = new THREE.Vector3(side * s, rig.pivot.y + up - (key.low ? rig.drop ?? 0 : 0) - down, rig.chest + front)
  // Shoulders sit at different depths (one arm is drawn behind the body), so
  // bring them forward to a common floor before aiming.
  const shoulder = rig.pivot.clone().add(new THREE.Vector3(0, lift, slide))
  shoulder.z = Math.max(shoulder.z, 0.35 * rig.chest)
  const to = target.sub(shoulder)
  const dist = to.length()
  const u = to.normalize()
  const q = clamp(scaleFor(rig, dist), 0.8, longest)
  const { v, rho } = stretched(rig, q)
  // A short arm takes the shoulder with it, but not so far that it detaches.
  shoulder.addScaledVector(u, clamp(dist - v.length(), 0, 12))

  // Once rolled to hang straight, the arm still leans `lean` forward if its
  // hand is drawn off the shoulder's depth; pitch only the rest of the way.
  const lean = Math.atan2(v.z, Math.hypot(v.x, v.y))
  const fwd = Math.acos(clamp(-u.y, -1, 1))
  const across = Math.abs(Math.sin(fwd)) < 1e-6 ? 0 : Math.atan2(-side * u.x, u.z)
  return withStretch(rig, {
    x: shoulder.x - rig.pivot.x,
    y: rig.pivot.y - shoulder.y,
    z: shoulder.z - rig.pivot.z,
    rot: side * rho,
    rotX: -(fwd - lean) * R2D,
    rotY: -side * across * R2D,
  }, q)
}
