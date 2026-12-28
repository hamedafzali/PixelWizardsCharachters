/**
 * `gestureArms` shared by the short-armed figures, whose arms have to come
 * across the front of the body to be seen meeting.
 */
import type { Pose } from '../timing.js'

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
