/** Arms and wings stay off the mouth and the face in 3D. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { CHARACTERS, GESTURES, planGesture } from '../dist/index.js'
import { ActorModel } from '../dist/three/model.js'
import { resolveGesture3D } from '../dist/three/gestures3d.js'

/** The share of the mouth no arm is in front of, `t` of the way through a gesture. */
function shown(slug, gesture, t) {
  const m = new ActorModel(CHARACTERS[slug], { blink: false, micro: { amount: 0 } })
  m.tick(0.016)
  m.playGesture(gesture)
  for (let left = GESTURES[gesture].parts[0].action.dur * t; left > 0; left -= 0.016) m.tick(Math.min(0.016, left))
  const root = m.built.object
  root.updateMatrixWorld(true)
  const arms = ['nearArm', 'farArm'].map((l) => m.parts.joints.get(l).node)
  const ray = new THREE.Raycaster()
  const v = new THREE.Vector3()
  let all = 0
  let hidden = 0
  m.built.face.mouth.node.traverse((o) => {
    if (!o.isMesh || !o.visible) return
    const at = o.geometry.attributes.position
    for (let i = 0; i < at.count; i += 1) {
      v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld)
      ray.set(new THREE.Vector3(v.x, v.y, v.z + 500), new THREE.Vector3(0, 0, -1))
      all += 1
      if (ray.intersectObjects(arms, true)[0]?.distance < 499.5) hidden += 1
    }
  })
  m.dispose()
  assert.ok(all > 0)
  return 1 - hidden / all
}

for (const slug of ['khersi', 'boomi']) {
  test(`${slug}: the mouth stays in sight through a hug and a clap`, () => {
    for (const gesture of ['hug', 'clap']) {
      for (let t = 0.25; t < 0.9; t += 0.1) {
        const share = shown(slug, gesture, t)
        assert.ok(share >= 0.85, `${gesture} at ${t.toFixed(2)}: ${(share * 100).toFixed(0)}% of the mouth`)
      }
    }
  })
}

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
