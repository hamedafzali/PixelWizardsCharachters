import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LocomotionDriver, GAITS, WALK_3D } from '../dist/locomotion.js'
import { CHARACTERS, planGesture } from '../dist/index.js'
import { resolveGesture3D } from '../dist/three/gestures3d.js'

/** the most a limb may turn between two frames at 60 Hz, degrees; the stride itself is about 4 */
const LIMIT = 6

for (const [name, table, channel] of [['2D', GAITS.walk, 'rot'], ['3D', WALK_3D, 'rotX']]) {
  test(`a ${name} walk starts and stops without a jump in an arm or a leg`, () => {
    for (let lead = 0; lead < 30; lead += 1) {
      const loco = new LocomotionDriver()
      const last = {}
      let worst = 0
      let swung = 0
      // idle, walking for a second or so (stopped at every part of the stride), idle
      for (let i = 0; i < 110; i += 1) {
        loco.advance(1 / 60, i >= 5 && i < 65 + lead ? 'walk' : null, 1, table)
        for (const limb of ['nearArm', 'farArm', 'nearLeg', 'farLeg']) {
          const v = loco.pose(limb)[channel] ?? 0
          worst = Math.max(worst, Math.abs(v - (last[limb] ?? 0)))
          swung = Math.max(swung, Math.abs(v))
          last[limb] = v
        }
      }
      assert.ok(worst <= LIMIT, `${worst.toFixed(1)} degrees in one frame, stopping after ${60 + lead}`)
      assert.ok(swung > 17, `the stride still reaches full swing, got ${swung}`)
      assert.ok(Object.values(last).every((v) => Math.abs(v) === 0), 'and comes to rest')
    }
  })
}

test('Charkhi claps with his antennas, in 2D and in 3D', () => {
  const spec = CHARACTERS.charkhi
  const has = (l) => ['torso', 'earL', 'earR', 'shadow'].includes(l)
  const plan = planGesture('clap', 'idle', null, (c) => c === 'rig-body' || has(c.replace('lyr-', '')), spec.gestureFallback, spec)
  assert.equal(plan.mode, 'fallback')
  assert.deepEqual(plan.parts.map((p) => p.layer), ['rig-body', 'lyr-earL', 'lyr-earR'])
  const parts = resolveGesture3D('clap', plan, spec, has)
  assert.deepEqual(parts.map((p) => p.target), ['body', 'earL', 'earR'])
  // the tips come together on each of the three beats, and end at rest
  const left = parts[1].action.poses.map((p) => p.rot ?? 0)
  assert.equal(left.filter((r, i) => r > 60 && !(left[i - 1] > 60)).length, 3)
  assert.equal(left.at(-1), 0)
})
