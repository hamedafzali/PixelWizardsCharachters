import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ActorRig, CHARACTERS, walkGroundSpeed, WALK_GROUND_SPEED } from '../dist/index.js'
import { ActorModel, ThreeActor } from '../dist/three/index.js'
import { setupDom } from './helpers/dom.mjs'

const D2R = Math.PI / 180
const spec = CHARACTERS.roozi
const root = (m) => m.parts.joints.get('root').node
const degrees = (m) => root(m).rotation.y / D2R
const model = (opts) => new ActorModel(spec, { random: () => 0.5, ...opts })
const run = (m, seconds) => { for (let i = 0; i < seconds * 60; i++) m.tick(1 / 60) }
/** Where the front of the character points on screen: + is screen right. */
const lookX = (m) => {
  m.object.updateMatrixWorld(true)
  const e = root(m).matrixWorld.elements
  return e[8]
}

test('turnTo eases the body round to the side and back', () => {
  const m = model()
  assert.equal(m.heading, 'front')
  m.turnTo('right')
  assert.equal(m.heading, 'right')
  assert.equal(degrees(m), 0, 'nothing moves before the clock does')
  run(m, 0.2)
  assert.ok(degrees(m) > 10 && degrees(m) < 35, `half way: ${degrees(m)}`)
  run(m, 0.4)
  assert.ok(Math.abs(degrees(m) - 45) < 0.5, `${degrees(m)}`)
  m.turnTo('left')
  let last = degrees(m), most = 0
  for (let i = 0; i < 40; i++) {
    m.tick(1 / 60)
    most = Math.max(most, Math.abs(degrees(m) - last))
    last = degrees(m)
  }
  assert.ok(most < 8, `no jump on the way: ${most}`)
  assert.ok(Math.abs(degrees(m) + 45) < 0.5)
  m.turnTo('front')
  run(m, 0.6)
  assert.ok(Math.abs(degrees(m)) < 0.5)
})

test('the same heading sent again does not restart the turn', () => {
  const a = model(), b = model()
  a.turnTo('right'); b.turnTo('right')
  for (let i = 0; i < 30; i++) {
    b.turnTo('right')
    a.tick(1 / 60); b.tick(1 / 60)
  }
  assert.equal(degrees(b), degrees(a))
})

test('a turn lands at once under reduced motion, when paused and on finish()', () => {
  const reduced = model({ reducedMotion: true })
  reduced.turnTo('left')
  assert.ok(Math.abs(degrees(reduced) + 45) < 0.5)

  const paused = model()
  paused.pause()
  paused.turnTo('right')
  assert.ok(Math.abs(degrees(paused) - 45) < 0.5)

  const finished = model()
  finished.turnTo('right')
  finished.finish()
  assert.ok(Math.abs(degrees(finished) - 45) < 0.5)

  const switched = model()
  switched.turnTo('right')
  run(switched, 0.1)
  switched.setReducedMotion(true)
  assert.ok(Math.abs(degrees(switched) - 45) < 0.5)
})

test('a heading is where it looks on screen, mirrored or not', () => {
  for (const facing of ['right', 'left']) {
    for (const [heading, side] of [['right', 1], ['left', -1]]) {
      const m = model({ reducedMotion: true })
      m.apply({ facing })
      m.turnTo(heading)
      assert.equal(Math.sign(lookX(m)), side, `facing ${facing}, turned ${heading}`)
    }
  }
})

test('yaw keeps its meaning and adds to the heading', () => {
  const plain = model({ reducedMotion: true }), turned = model({ reducedMotion: true })
  turned.turnTo('right')
  for (const m of [plain, turned]) m.apply({ yaw: 1 })
  assert.ok(Math.abs(degrees(turned) - degrees(plain) - 45) < 0.5)
})

test('an unknown heading is reported and ignored; a new character stays turned', () => {
  const issues = []
  const m = model({ onInvalidFrame: (i) => issues.push(i) })
  m.turnTo('right')
  m.turnTo('up')
  assert.equal(m.heading, 'right')
  assert.deepEqual(issues, [{ channel: 'heading', value: 'up', kept: 'right' }])
  m.setCharacter(CHARACTERS.dino)
  assert.ok(Math.abs(degrees(m) - 45) < 0.5)
})

test('in 2D, turnTo records the heading and leaves the picture alone', () => {
  const dom = setupDom()
  try {
    const host = document.body.appendChild(document.createElement('div'))
    const rig = new ActorRig(spec, { reducedMotion: true }).mount(host)
    const before = host.innerHTML
    rig.turnTo('left')
    assert.equal(rig.heading, 'left')
    assert.equal(host.innerHTML, before)
    // and the SVG stand-in for a 3D actor takes the call too
    const actor = new ThreeActor(spec, { reducedMotion: true })
    actor.turnTo('right')
    actor.mount(document.body.appendChild(document.createElement('div')))
    assert.equal(actor.backend, 'svg')
    actor.turnTo('left')
    assert.equal(actor.heading, 'left')
    actor.destroy()
    rig.destroy()
  } finally {
    dom.restore()
  }
})

test('walkGroundSpeed moves the ground as fast as the planted foot goes back', () => {
  assert.equal(walkGroundSpeed(200), WALK_GROUND_SPEED * 200)
  assert.equal(walkGroundSpeed(200, 2), 2 * walkGroundSpeed(200))
  assert.equal(walkGroundSpeed(200, 0), walkGroundSpeed(200, 0.3), 'the slowest a gait is played')
  for (const speed of [1, 1.6]) {
    const m = model()
    m.apply({ locomotion: 'walk', speed })
    run(m, 2)
    const foot = () => m.parts.joints.get('nearLeg').node.position.z
    // the fastest backwards step over a second, in art units a second
    let back = 0, last = foot()
    for (let i = 0; i < 240; i++) {
      m.tick(1 / 240)
      back = Math.min(back, (foot() - last) * 240)
      last = foot()
    }
    const want = walkGroundSpeed(200, speed)
    assert.ok(Math.abs(-back - want) < want * 0.03, `speed ${speed}: ${-back} against ${want}`)
  }
})
