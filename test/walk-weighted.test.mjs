import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GAITS, WEIGHTED_WALK, WALK_REACH, FOLLOW_TARGETS, LocomotionDriver, samplePhase } from '../dist/locomotion.js'
import { CHARACTERS } from '../dist/index.js'
import { ActorModel } from '../dist/three/index.js'

const at = (target, p) => samplePhase(WEIGHTED_WALK.tracks[target], p, WEIGHTED_WALK.linear)
const phases = Array.from({ length: 200 }, (_, i) => i / 200)

test('only Roozi walks weighted', () => {
  assert.deepEqual(Object.values(CHARACTERS).filter((c) => c.walkStyle).map((c) => c.slug), ['roozi'])
})

test('it drives the same layers as the plain walk, so the same gestures are refused', () => {
  assert.deepEqual(new Set(Object.keys(WEIGHTED_WALK.tracks)), new Set([...Object.keys(GAITS.walk.tracks), 'torso']))
  for (const t of FOLLOW_TARGETS) assert.ok(!(t in WEIGHTED_WALK.tracks))
})

test('a planted foot stays where it is while the body moves', () => {
  for (const [leg, from] of [['nearLeg', 0], ['farLeg', 0.5]]) {
    for (const p of phases) {
      if ((p - from + 1) % 1 > 0.5) continue
      const foot = at(leg, p), body = at('root', p)
      assert.ok(Math.abs(foot.x + body.x) < 0.01, `${leg} slides at ${p}`)
    }
  }
})

test('in depth a planted foot travels back at one speed', () => {
  const speeds = phases.filter((p) => p < 0.49).map((p) => (at('nearLeg', p).z - at('nearLeg', p + 0.005).z) / 0.005)
  assert.ok(Math.max(...speeds) - Math.min(...speeds) < 0.1, `${Math.min(...speeds)} to ${Math.max(...speeds)}`)
  assert.ok(Math.abs(speeds[0] - 4 * WALK_REACH) < 0.1)
})

test('one foot is always down, and each lifts in its own half', () => {
  const height = (leg, p) => -(at(leg, p).y + at('root', p).y)
  assert.ok(height('nearLeg', 0.75) > 9 && height('farLeg', 0.25) > 9)
  for (const p of phases) assert.ok(Math.min(height('nearLeg', p), height('farLeg', p)) < 1.5, `both feet up at ${p}`)
})

test('it eases in, and on stopping eases out to rest', () => {
  const d = new LocomotionDriver()
  d.advance(0, 'walk', 1, WEIGHTED_WALK)
  assert.equal(Math.abs(d.pose('nearArm').rot), 0)
  d.advance(0.06, 'walk', 1, WEIGHTED_WALK)
  const early = Math.abs(d.pose('nearArm').rot)
  assert.ok(early > 0 && early < 4, String(early))
  for (let i = 0; i < 30; i++) d.advance(1 / 60, 'walk', 1, WEIGHTED_WALK)
  let last = d.pose('root'), frames = 0
  do {
    d.advance(1 / 60, null, 1)
    const now = d.pose('root')
    assert.ok(Math.abs((now.x ?? 0) - (last.x ?? 0)) < 1.2, 'no pop on stopping')
    last = now
  } while (d.gait !== null && ++frames < 60)
  assert.ok(frames > 8 && frames < 20, String(frames))
  assert.deepEqual(d.pose('tail'), { x: 0, y: 0, rot: 0, sx: 1, sy: 1 })
})

test('the plain walk eases into its stride and out; fly switches at once', () => {
  const d = new LocomotionDriver()
  d.advance(0, 'walk', 1)
  assert.equal(d.pose('nearLeg').rot, 0)
  d.advance(1 / 60, null, 1)
  assert.equal(d.gait, null)
  d.advance(0, 'fly', 1)
  assert.ok(d.pose('nearArm').rot !== 0)
  d.advance(1 / 60, null, 1)
  assert.equal(d.gait, null)
})

test('in 3D a foot lifts, the other stays down, and stopping returns both to rest', () => {
  const m = new ActorModel(CHARACTERS.roozi, { blink: false, micro: { amount: 0 } })
  const run = (s) => { for (let t = 0; t < s; t += 1 / 60) m.tick(1 / 60) }
  const y = (l) => m.parts.joints.get(l).node.position.y
  const rest = y('nearLeg')
  m.apply({ locomotion: 'walk' })
  let high = 0
  for (let i = 0; i < 90; i++) {
    run(1 / 60)
    high = Math.max(high, y('nearLeg') - rest)
  }
  assert.ok(high > 0, 'the near foot never left the ground')
  m.apply({ locomotion: 'idle' })
  run(1)
  assert.ok(Math.abs(y('nearLeg') - rest) < 1e-6, String(y('nearLeg') - rest))
  m.dispose()
})
