/** Turned arms stay off the face in 3D. That a hug and a clap do is measured on the sculpted bodies, in e2e. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CHARACTERS, planGesture } from '../dist/index.js'
import { resolveGesture3D } from '../dist/three/gestures3d.js'

test('turned so that the far arm waves, it is held further from the head; the front is as it was', () => {
  const spec = CHARACTERS.roozi
  const has = (l) => Boolean(spec.body3d.layers[l])
  const plan = planGesture('wave', 'idle', null, () => true, spec.gestureFallback, spec)
  const peak = (parts, arm) => Math.max(...parts.find((p) => p.target === arm).action.poses.map((p) => Math.abs(p.rot ?? 0)))
  const front = peak(resolveGesture3D('wave', plan, spec, has), 'nearArm')
  const turned = peak(resolveGesture3D('wave', plan, spec, has, undefined, 'nearArm'), 'farArm')
  assert.ok(front - turned > 20, `front ${front.toFixed(0)}, turned ${turned.toFixed(0)}`)
})

test('turned, a cheer brings in only the arm on the viewer\'s side', () => {
  const spec = CHARACTERS.tondpa
  const has = (l) => Boolean(spec.body3d.layers[l])
  const plan = planGesture('cheer', 'idle', null, () => true, spec.gestureFallback, spec)
  const poses = (forward, arm) =>
    resolveGesture3D('cheer', plan, spec, has, undefined, forward).find((p) => p.target === arm).action.poses
  const peak = (p) => Math.max(...p.map((q) => Math.abs(q.rot ?? 0)))
  for (const [forward, other] of [['nearArm', 'farArm'], ['farArm', 'nearArm']]) {
    assert.ok(peak(poses(undefined, forward)) - peak(poses(forward, forward)) > 20, forward)
    assert.deepEqual(poses(forward, other), poses(undefined, other))
  }
})
