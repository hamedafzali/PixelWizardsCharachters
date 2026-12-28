/**
 * The 3D gesture layer, headless. Two promises to hold: a gesture means
 * something in depth (hands meet, a bow tips forward), and none of that changes
 * what the SVG rig draws or when either renderer says a gesture ended.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { CHARACTERS, GESTURES, GESTURE_NAMES, planGesture, poseToTransform } from '../dist/index.js'
import {
  ActorModel, armRig, armPose, artToWorld, gestureTarget, GESTURES_3D, resolveGesture3D,
} from '../dist/three/index.js'

const D2R = Math.PI / 180
const rnd = () => 0.5
const model = (spec) => new ActorModel(spec, { random: rnd, blink: false, micro: { amount: 0 } })
const run = (m, s) => { for (let t = 0; t < s - 1e-9; t += 1 / 120) m.tick(1 / 120) }
const world = (m, joint, local = new THREE.Vector3()) => {
  m.object.updateMatrixWorld(true)
  return m.parts.joints.get(joint).node.localToWorld(local.clone())
}
const ARMED = Object.values(CHARACTERS).filter((c) => c.body3d.layers.nearArm && c.body3d.layers.farArm)

/** Where a pose puts the hand, composed as `writePose` composes it. */
function handAt(rig, p) {
  const n = new THREE.Object3D()
  n.position.set(rig.pivot.x + (p.x ?? 0), rig.pivot.y - (p.y ?? 0), rig.pivot.z + (p.z ?? 0))
  n.rotation.set((p.rotX ?? 0) * D2R, (p.rotY ?? 0) * D2R, -(p.rot ?? 0) * D2R, 'YXZ')
  n.scale.set(p.sx ?? 1, p.sy ?? 1, p.sx ?? 1)
  n.updateMatrix()
  return rig.hand.clone().applyMatrix4(n.matrix)
}

for (const slug of ['roozi', 'ava', 'boomi', 'robo']) {
  test(`${slug}: a clap brings both hands together in front of the chest`, () => {
    const spec = CHARACTERS[slug]
    const far = armRig(spec, 'farArm')
    const near = armRig(spec, 'nearArm')
    const m = model(spec)
    m.playGesture('clap')
    let best = null
    for (let t = 0; t < GESTURES.clap.parts[0].action.dur; t += 1 / 240) {
      m.tick(1 / 240)
      const a = world(m, 'farArm', far.hand)
      const b = world(m, 'nearArm', near.hand)
      const d = a.distanceTo(b)
      if (!best || d < best.d) best = { d, a, b }
    }
    assert.ok(best.d < 11, `hands ${best.d.toFixed(1)} apart`)
    for (const h of [best.a, best.b]) {
      assert.ok(Math.abs(h.x) < 7, `hand at x ${h.x.toFixed(1)}, not at the midline`)
      assert.ok(h.z > near.chest, `hand at z ${h.z.toFixed(1)}, inside the chest`)
    }
  })
}

test('a reach puts the hand on its target', () => {
  // laki's flippers are far too short to reach anything in front of its shell.
  for (const spec of ARMED.filter((c) => c.slug !== 'laki')) {
    for (const layer of ['farArm', 'nearArm']) {
      const rig = armRig(spec, layer)
      for (const [s, up, front] of [[6, -8, 10], [20, 10, 8], [rig.pivot.x * rig.side, -20, 12]]) {
        const hand = handAt(rig, armPose(rig, { reach: [s, up, front] }))
        const want = new THREE.Vector3(rig.side * s, rig.pivot.y + up, rig.chest + front)
        // Stretch stops at 0.8, so a target closer than that is overshot.
        const shoulder = rig.pivot.clone().setZ(Math.max(rig.pivot.z, 0.35 * rig.chest))
        if (want.distanceTo(shoulder) < 0.85 * rig.length) continue
        assert.ok(hand.distanceTo(want) < 0.5, `${spec.slug} ${layer} ${s},${up},${front}: off by ${hand.distanceTo(want)}`)
      }
    }
  }
})

test('`out` is a direction, whatever angle the arm is drawn at', () => {
  for (const spec of ARMED) {
    for (const layer of ['farArm', 'nearArm']) {
      const rig = armRig(spec, layer)
      for (const out of [0, 45, 90, 140]) {
        const d = handAt(rig, armPose(rig, { out })).sub(rig.pivot)
        const got = Math.atan2(rig.side * d.x, -d.y) / D2R
        assert.ok(Math.abs(got - out) < 1e-6, `${spec.slug} ${layer}: out ${out} points at ${got}`)
      }
    }
  }
})

test('the solver mirrors one key across both arms', () => {
  // An arm with a `reach` is not the mirror of the other one: the elephant's near arm
  // is the trunk, which is longer and roots on the face.
  for (const spec of ARMED.filter((c) => c.armReach === undefined)) {
    const far = armRig(spec, 'farArm')
    const near = armRig(spec, 'nearArm')
    for (const key of [{ out: 80 }, { out: 30, fwd: 70, across: 20 }, { reach: [8, -5, 12] }]) {
      const a = handAt(far, armPose(far, key)).sub(far.pivot)
      const b = handAt(near, armPose(near, key)).sub(near.pivot)
      // Depth is left out, as the two shoulders are drawn at different depths,
      // and so are the hands on them: that unit of difference tips into x and y.
      assert.ok(Math.abs(a.x + b.x) < 1.5 && Math.abs(a.y - b.y) < 1.5, `${spec.slug}: ${a.toArray()} vs ${b.toArray()}`)
    }
  }
})

test('`rest` is the drawn pose', () => {
  assert.deepEqual(armPose(armRig(CHARACTERS.roozi, 'nearArm'), 'rest'), {})
})

test('a bow tips the head toward the viewer and leaves the feet planted', () => {
  for (const spec of Object.values(CHARACTERS)) {
    const m = model(spec)
    const top = spec.body3d.layers.head ? 'head' : 'torso'
    const up = new THREE.Vector3(0, 40, 0)
    const rest = world(m, top, up).z
    m.playGesture('bow')
    run(m, 0.7)
    assert.ok(world(m, top, up).z > rest + 10, `${spec.slug}: top moved ${world(m, top, up).z - rest}`)
    for (const leg of ['farLeg', 'nearLeg']) {
      if (!spec.body3d.layers[leg]) continue
      const q = m.parts.joints.get(leg).node.getWorldQuaternion(new THREE.Quaternion())
      assert.ok(q.angleTo(new THREE.Quaternion()) < 2 * D2R, `${spec.slug} ${leg} tipped with the body`)
    }
  }
})

test('every gesture lasts as long in 3D as in 2D, on every character', () => {
  for (const spec of Object.values(CHARACTERS)) {
    const has = (l) => !!spec.body3d.layers[l]
    for (const g of GESTURE_NAMES) {
      const plan = planGesture(g, 'idle', null, (cls) => {
        const t = gestureTarget(cls)
        return t === 'body' || t === 'root' || has(t)
      }, spec.gestureFallback)
      const parts = resolveGesture3D(g, plan, spec, has)
      assert.ok(parts.length, `${spec.slug} ${g}`)
      for (const p of parts) assert.equal(p.action.dur, plan.parts[0].action.dur, `${spec.slug} ${g} ${p.target}`)
      // Main parts move exactly the layers the SVG rig moves.
      assert.deepEqual(
        parts.filter((p) => !p.extra).map((p) => p.target).sort(),
        // Optional 2D parts are ears riding a head layer; in 3D they ride the head joint.
        plan.parts.filter((p) => !p.optional).map((p) => gestureTarget(p.layer)).sort(),
        `${spec.slug} ${g}`,
      )
    }
  }
})

test('onEnd reports done when the 2D action would end, not before', () => {
  for (const g of Object.keys(GESTURES_3D)) {
    const m = model(CHARACTERS.roozi)
    const ends = []
    m.playGesture(g, { onEnd: (how) => ends.push(how) })
    const { dur } = GESTURES[g].parts[0].action
    run(m, dur - 0.05)
    assert.deepEqual(ends, [], g)
    run(m, 0.1)
    assert.deepEqual(ends, ['done'], g)
  }
})

test('an extra yields to a joint another gesture is really using', () => {
  const m = model(CHARACTERS.roozi)
  const ends = []
  m.playGesture('tilt', { onEnd: (how) => ends.push(`tilt ${how}`) })
  m.playGesture('bow', { onEnd: (how) => ends.push(`bow ${how}`) })
  run(m, 0.5)
  const head = m.parts.joints.get('head').node
  // Still tilting (a roll), not bowing (a pitch), and nothing was cut short.
  assert.ok(Math.abs(head.rotation.z) > 5 * D2R)
  assert.ok(Math.abs(head.rotation.x) < 1 * D2R)
  assert.deepEqual(ends, [])
})

test('extras leave with their gesture', () => {
  const m = model(CHARACTERS.roozi)
  const ends = []
  m.playGesture('bow', { onEnd: (how) => ends.push(how) })
  run(m, 0.5)
  const torso = m.parts.joints.get('torso').node
  assert.ok(torso.rotation.x > 20 * D2R)
  // `spin` takes `body`, the bow's only real part.
  m.playGesture('spin')
  assert.deepEqual(ends, ['interrupted'])
  run(m, 1 / 120)
  assert.ok(Math.abs(torso.rotation.x) < 1e-6)
})

test('a 3D table entry covers exactly the 2D gesture’s layers', () => {
  for (const [g, def] of Object.entries(GESTURES_3D)) {
    if (def.parts) {
      const layers = def.parts.flatMap((p) => (p.on === 'arms' ? ['farArm', 'nearArm'] : [p.on]))
      assert.deepEqual(layers.sort(), GESTURES[g].parts.map((p) => gestureTarget(p.layer)).sort(), g)
    }
    if (def.fallback) {
      assert.ok(GESTURES[g].fallback, `${g}: a 3D fallback needs a 2D one`)
      assert.equal(def.fallback[0].on, 'body', g)
    }
  }
})

test('the SVG transform ignores the 3D channels', () => {
  assert.equal(poseToTransform({ rotX: 30, z: 12 }), 'none')
  assert.equal(poseToTransform({ x: 1, rotX: 30, z: 12 }), poseToTransform({ x: 1 }))
})

// ── the authored table ──────────────────────────────────────────────────────

/** Both hands, shoulders and the chest, sampled right through one gesture. */
function trace(slug, g) {
  const spec = CHARACTERS[slug]
  const rigs = { farArm: armRig(spec, 'farArm'), nearArm: armRig(spec, 'nearArm') }
  const m = model(spec)
  m.playGesture(g)
  const frames = []
  for (let t = 0; t < GESTURES[g].parts[0].action.dur; t += 1 / 120) {
    m.tick(1 / 120)
    frames.push({ far: world(m, 'farArm', rigs.farArm.hand), near: world(m, 'nearArm', rigs.nearArm.hand) })
  }
  return { spec, rigs, m, frames }
}

/** Arms long enough to be somewhere in particular; laki's flippers are not. */
const LONG = ['roozi', 'ava', 'boomi', 'robo', 'simorgh']

for (const slug of LONG) {
  test(`${slug}: a high five is pushed at the viewer, up by the head`, () => {
    const { spec, rigs, frames } = trace(slug, 'highfive')
    const push = frames.reduce((a, b) => (b.near.z > a.near.z ? b : a)).near
    assert.ok(push.z > rigs.nearArm.chest + 8, `z ${push.z.toFixed(1)}, chest ${rigs.nearArm.chest}`)
    // The chin for a character with a head, well over the shoulder for one without.
    const skull = spec.body3d.layers.head?.parts[0]
    const floor = skull ? artToWorld(skull.at).y - skull.size[1] : rigs.nearArm.pivot.y + 20
    assert.ok(push.y > floor, `hand at y ${push.y.toFixed(1)}, wanted over ${floor.toFixed(1)}`)
  })

  test(`${slug}: a hug crosses the hands in front of the chest, one above the other`, () => {
    const { rigs, frames } = trace(slug, 'hug')
    const { far, near } = frames[Math.round(frames.length * 0.6)]
    assert.ok(far.x > near.x + 8, `not crossed: far ${far.x.toFixed(1)}, near ${near.x.toFixed(1)}`)
    assert.ok(far.z > rigs.farArm.chest && near.z > rigs.nearArm.chest, 'a hand is inside the chest')
    assert.ok(far.y - near.y > 8, `hands collide: ${(far.y - near.y).toFixed(1)} apart in height`)
  })
}

test('a clap has a beat: the hands open wide between the two claps', () => {
  for (const slug of LONG) {
    const { frames } = trace(slug, 'clap')
    const gaps = frames.map((f) => f.near.distanceTo(f.far))
    const first = gaps.findIndex((d) => d < 14)
    const after = gaps.slice(first)
    const open = after.findIndex((d) => d > 35)
    assert.ok(open > 0 && after.slice(open).some((d) => d < 14), `${slug}: no open and second clap`)
  }
})

test('raised arms stay out of ava’s face', () => {
  // Her shoulders are 12 units from the midline under a head 47 wide, so an arm
  // raised too steeply crosses it.
  for (const g of ['cheer', 'stretch', 'wave', 'highfive', 'jump']) {
    for (const f of trace('ava', g).frames) {
      for (const hand of [f.near, f.far]) {
        if (hand.y > 75) assert.ok(Math.abs(hand.x) > 30, `${g}: hand at x ${hand.x.toFixed(1)}, y ${hand.y.toFixed(1)}`)
      }
    }
  }
})

test('a stubby arm swings instead of reaching, and it still moves', () => {
  const rig = armRig(CHARACTERS.laki, 'nearArm')
  const key = { reach: [5, -6, 10], stubby: { out: 90 } }
  assert.deepEqual(armPose(rig, key), armPose(rig, { out: 90 }))
  const long = armRig(CHARACTERS.roozi, 'nearArm')
  assert.deepEqual(armPose(long, key), armPose(long, { reach: [5, -6, 10] }))
  // Laki's clap and hug are opted out: his flippers cannot meet past the shell.
  for (const g of ['wave', 'shrug', 'point', 'dance']) {
    const { frames } = trace('laki', g)
    const travel = Math.max(...frames.map((f) => f.near.distanceTo(frames[0].near)))
    assert.ok(travel > 10, `${g}: flipper moved only ${travel.toFixed(1)}`)
  }
})

test('a shake is yaw and a nod is pitch', () => {
  for (const [g, axis, other] of [['shake', 'y', 'x'], ['nod', 'x', 'y']]) {
    const m = model(CHARACTERS.roozi)
    const head = m.parts.joints.get('head').node
    const peak = { x: 0, y: 0 }
    m.playGesture(g)
    for (let t = 0; t < 1; t += 1 / 120) {
      m.tick(1 / 120)
      for (const k of ['x', 'y']) peak[k] = Math.max(peak[k], Math.abs(head.rotation[k]))
    }
    assert.ok(peak[axis] > 15 * D2R, `${g}: only ${(peak[axis] / D2R).toFixed(1)} degrees`)
    assert.ok(peak[other] < 3 * D2R, `${g}: leaks into ${other}`)
  }
})

test('every gesture has a 3D entry, and every track in it ends at rest', () => {
  assert.deepEqual(Object.keys(GESTURES_3D).sort(), [...GESTURE_NAMES].sort())
  for (const [g, def] of Object.entries(GESTURES_3D)) {
    for (const motion of [...(def.parts ?? []), ...(def.extras ?? []), ...(def.fallback ?? [])]) {
      const last = (motion.keys ?? motion.poses).at(-1)
      // A full turn is where it started.
      const rest = last === 'rest' || Object.entries(last).every(([k, v]) => (k === 'sx' || k === 'sy' ? v === 1 : v === 0))
      assert.ok(rest, `${g} ${motion.on}: ends on ${JSON.stringify(last)}`)
    }
  }
})

test('every gesture on every character stays finite and comes back to rest', () => {
  for (const spec of Object.values(CHARACTERS)) {
    // One model for all of them: building the meshes is the slow part.
    const m = model(spec)
    for (const g of GESTURE_NAMES) {
      m.finish()
      const joints = [...m.parts.joints.values()]
      const read = () => joints.flatMap(({ node }) => [
        ...node.position.toArray(), node.rotation.x, node.rotation.y, node.rotation.z, ...node.scale.toArray(),
      ])
      m.tick(1 / 120)
      const before = read()
      m.playGesture(g)
      const { dur } = GESTURES[g].parts[0].action
      for (let t = 0; t < dur + 0.3; t += 1 / 60) {
        m.tick(1 / 60)
        assert.ok(read().every(Number.isFinite), `${spec.slug} ${g} at ${t.toFixed(2)}`)
      }
      const off = Math.max(...read().map((v, i) => Math.abs(v - before[i])))
      // Idle breathing keeps the body moving by a little.
      assert.ok(off < 0.3, `${spec.slug} ${g}: left ${off.toFixed(2)} from rest`)
    }
  }
})
