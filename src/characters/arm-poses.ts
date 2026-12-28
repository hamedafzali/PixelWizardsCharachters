/**
 * `gestureArms` shared by the short-armed figures, whose arms have to come
 * across the front of the body to be seen meeting.
 */
import type { Pose } from '../timing.js'

/**
 * A wave as a forearm held up beside the head, palm to the viewer. The arm is
 * one piece, so the elbow is faked: the shoulder end moves out (`x`) and down
 * (`y`) to where the elbow would be. `rho` is the arm's drawn angle from
 * hanging straight down, degrees, so the swing is the same on every character.
 */
export const raised = (rho: number, x: number, y: number, s = 1.15): { 'lyr-nearArm': Pose[] } => ({
  'lyr-nearArm': [...[166, 138, 170, 140].map((a) => ({ rot: rho - a, x, y, sx: s, sy: s })), { rot: 0 }],
})

/** A point: the arm straight out and level, held. */
export const level = (rho: number, x = 4, y = -4, s = 1.2): { 'lyr-nearArm': Pose[] } => ({
  'lyr-nearArm': [...[89, 92, 90].map((a) => ({ rot: rho - a, x, y, sx: s, sy: s })), { rot: 0 }],
})

/** Both arms from the far arm's poses; the near arm is their mirror image. */
export const mirrored = (far: Pose[]) => ({
  'lyr-farArm': far,
  'lyr-nearArm': far.map((p) => ({ ...p, rot: -(p.rot ?? 0), x: -(p.x ?? 0) })),
})

/** A hug: each hand crosses to the other side, one above the other. */
export const crossed = {
  'lyr-farArm': [{ rot: 52 }, { rot: 48 }, { rot: -76, y: 2, x: 4 }, { rot: -82, y: 2, x: 4 }, { rot: -79, y: 2, x: 4 }, { rot: -82, y: 2, x: 4 }, { rot: 0 }],
  'lyr-nearArm': [{ rot: -52 }, { rot: -48 }, { rot: 76, y: -8, x: -4 }, { rot: 82, y: -8, x: -4 }, { rot: 79, y: -8, x: -4 }, { rot: 82, y: -8, x: -4 }, { rot: 0 }],
}
