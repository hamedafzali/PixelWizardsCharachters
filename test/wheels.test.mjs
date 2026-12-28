import test from 'node:test'
import assert from 'node:assert/strict'
import { ActorModel, skinModel } from '../dist/three/index.js'
import { CHARACTERS, defaultFrame } from '../dist/index.js'

async function rolling(slug, frame = {}, opts = {}) {
  const model = new ActorModel(CHARACTERS[slug], { blink: false, ...opts })
  await skinModel(model.parts, CHARACTERS[slug])
  model.apply({ ...defaultFrame(slug), ...frame })
  return model
}
const run = (model, seconds) => { for (let i = 0; i < seconds * 60; i++) model.tick(1 / 60) }
const axle = (model, name) => model.parts.object.getObjectByName(`axle-${name}`)

for (const [slug, front, flank] of [['charkhi', 'hubFL', 'capFR'], ['robo', 'wheel-bolts0', 'wheel-bolts-left']]) {
  test(`${slug}: wheels turn while rolling, and stop with the roll`, async () => {
    const model = await rolling(slug)
    run(model, 0.5)
    assert.equal(axle(model, front).rotation.z, 0)
    model.apply({ ...defaultFrame(slug), locomotion: 'roll' })
    run(model, 1)
    // heading front and facing right: clockwise face on, forward on the flank
    assert.ok(axle(model, front).rotation.z < -3, `${axle(model, front).rotation.z}`)
    assert.ok(axle(model, flank).rotation.x > 3)
    model.apply({ ...defaultFrame(slug) })
    run(model, 1)
    const at = axle(model, front).rotation.z
    run(model, 0.5)
    assert.equal(axle(model, front).rotation.z, at)
    model.dispose?.()
  })
}

/** Turn of the front wheel as seen on screen over one second: + counterclockwise. */
async function seen(frame, heading) {
  const model = await rolling('charkhi', frame)
  if (heading) model.turnTo(heading)
  model.apply({ ...defaultFrame('charkhi'), ...frame, locomotion: 'roll' })
  run(model, 1)
  const node = axle(model, 'hubFL')
  const from = node.rotation.z
  run(model, 1)
  const turned = (node.rotation.z - from) * Math.sign(model.object.scale.x)
  model.dispose?.()
  return turned
}

test('wheels turn the way the character heads, mirrored or not', async () => {
  for (const facing of ['left', 'right']) {
    assert.ok((await seen({ facing }, 'left')) > 3, `${facing}: heading left`)
    assert.ok((await seen({ facing }, 'right')) < -3, `${facing}: heading right`)
  }
  assert.ok((await seen({ facing: 'left' })) > 3)
  assert.ok((await seen({ facing: 'right' })) < -3)
})

test('wheel speed follows the frame, up to a limit', async () => {
  const slow = -(await seen({ speed: 0.5 }))
  const one = -(await seen({ speed: 1 }))
  const fast = -(await seen({ speed: 50 }))
  assert.ok(Math.abs(one - Math.PI * 2) < 0.1, `${one}`)
  assert.ok(Math.abs(slow - one / 2) < 0.1)
  assert.ok(Math.abs(fast - one * 3) < 0.3)
})

test('wheels stay still under reduced motion, and finish() stops them where they are', async () => {
  const calm = await rolling('charkhi', { locomotion: 'roll' }, { reducedMotion: true })
  run(calm, 1)
  assert.equal(axle(calm, 'hubFL').rotation.z, 0)
  const model = await rolling('charkhi', { locomotion: 'roll' })
  run(model, 0.5)
  const at = axle(model, 'hubFL').rotation.z
  model.finish()
  assert.equal(axle(model, 'hubFL').rotation.z, at)
  // still rolling, so they take up speed again from rest
  model.tick(1 / 60)
  assert.ok(Math.abs(axle(model, 'hubFL').rotation.z - at) < 0.02)
})
