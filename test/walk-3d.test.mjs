/**
 * In 3D a walk steps fore and aft. The 2D tables turn the limbs in the screen's
 * plane, which on a body with depth splays the legs seen from the front and
 * gives no stride from the side.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { CHARACTERS } from '../dist/index.js'
import { GAITS, WEIGHTED_WALK } from '../dist/locomotion.js'
import { ActorModel } from '../dist/three/index.js'

const walkers = Object.values(CHARACTERS).filter((c) => c.gaits?.includes('walk'))
const LIMBS = ['nearLeg', 'farLeg', 'nearArm', 'farArm']

const model = (spec) => new ActorModel(spec, { random: () => 0.5, blink: false, micro: { amount: 0 } })
const run = (m, s) => { for (let t = 0; t < s - 1e-9; t += 1 / 60) m.tick(1 / 60) }

/** Where a point hanging under each leg's hip is on the screen's x axis, over one stride. */
function stride(spec, heading, mirrored = false) {
  const m = model(spec)
  if (mirrored) m.object.scale.x = -1
  m.turnTo(heading)
  run(m, 1)
  m.apply({ locomotion: 'walk' })
  run(m, 1)
  const rows = []
  for (let i = 0; i < 90; i++) {
    m.tick(1 / 60)
    m.object.updateMatrixWorld(true)
    rows.push(Object.fromEntries(['nearLeg', 'farLeg'].map((t) => {
      const node = m.parts.joints.get(t).node
      const hip = node.getWorldPosition(new THREE.Vector3())
      const foot = node.localToWorld(new THREE.Vector3(0, -30, 0))
      return [t, { x: foot.x - hip.x, z: foot.z - hip.z, turn: node.rotation.x, roll: node.rotation.z }]
    })))
  }
  m.dispose()
  return rows
}

const range = (v) => Math.max(...v) - Math.min(...v)

for (const spec of walkers) {
  test(`${spec.slug}: in 3D the legs step fore and aft, not across`, () => {
    const front = stride(spec, 'front')
    for (const t of ['nearLeg', 'farLeg']) {
      assert.ok(range(front.map((r) => r[t].z)) > 12, `${t} fore and aft: ${range(front.map((r) => r[t].z))}`)
      assert.ok(range(front.map((r) => r[t].x)) < 5, `${t} sideways: ${range(front.map((r) => r[t].x))}`)
    }
    for (const heading of ['left', 'right']) {
      for (const mirrored of [false, true]) {
        const side = stride(spec, heading, mirrored)
        for (const t of ['nearLeg', 'farLeg']) {
          assert.ok(range(side.map((r) => r[t].x)) > 10, `${t} ${heading}${mirrored ? ' mirrored' : ''}: ${range(side.map((r) => r[t].x))}`)
        }
      }
    }
  })
}

test('the swinging leg goes forward, toward where the walker heads', () => {
  const plain = walkers.find((c) => !c.walkStyle)
  for (const [heading, sign] of [['right', 1], ['left', -1]]) {
    for (const mirrored of [false, true]) {
      const rows = stride(plain, heading, mirrored)
      const lift = []
      // Forward is toward the heading while the leg swings from back to front.
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1].nearLeg, b = rows[i].nearLeg
        if (b.turn < a.turn - 1e-6) lift.push((b.x - a.x) * sign)
      }
      assert.ok(lift.length > 5 && lift.every((d) => d > -1e-6), `${heading} ${mirrored}`)
    }
  }
})

test('the arms swing fore and aft, opposite their leg', () => {
  for (const spec of walkers) {
    const m = model(spec)
    m.apply({ locomotion: 'walk' })
    const rolls = { nearArm: [], farArm: [] }
    let against = 0
    run(m, 1)
    for (let i = 0; i < 90; i++) {
      m.tick(1 / 60)
      const turn = (t) => m.parts.joints.get(t).node.rotation.x
      for (const t of ['nearArm', 'farArm']) rolls[t].push(m.parts.joints.get(t).node.rotation.z)
      against += turn('nearArm') * turn('nearLeg')
    }
    for (const t of ['nearArm', 'farArm']) assert.ok(range(rolls[t]) < 1e-6, `${spec.slug} ${t} stays out of the screen plane`)
    assert.ok(against < 0, `${spec.slug}: ${against}`)
    m.dispose()
  }
})

test('the flat drawing walks as it did', () => {
  for (const t of LIMBS) assert.ok(GAITS.walk.tracks[t].every((k) => k.pose.rotX === undefined), t)
  for (const t of LIMBS) assert.ok(WEIGHTED_WALK.tracks[t].some((k) => Math.abs(k.pose.rot) > 2), t)
})
