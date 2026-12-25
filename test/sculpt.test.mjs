import test from 'node:test'
import assert from 'node:assert/strict'
import { ActorModel, skinModel } from '../dist/three/index.js'
import { CHARACTERS, CHARACTER_SLUGS, EMOTIONS, defaultFrame } from '../dist/index.js'

/** Meshes of an eye that would reach the screen: shown, and every parent shown. */
function drawn(node) {
  let n = 0
  const walk = (o) => {
    if (!o.visible) return
    if (o.isMesh) n++
    for (const c of o.children) walk(c)
  }
  walk(node)
  return n
}

for (const slug of CHARACTER_SLUGS) {
  test(`${slug}: every emotion shows both eyes in 3D`, async () => {
    const model = new ActorModel(CHARACTERS[slug], { blink: false })
    // a sculpted body is what the browser renderer puts on this model
    if (CHARACTERS[slug].body3d?.sculpt) await skinModel(model.parts, CHARACTERS[slug])
    for (const emotion of Object.keys(EMOTIONS)) {
      model.apply({ ...defaultFrame(slug), emotion, intensity: 1 })
      model.finish()
      model.tick(1 / 60)
      model.parts.face.eyes.forEach((eye, i) => assert.ok(drawn(eye.node) > 0, `${emotion}: eye ${i} draws nothing`))
    }
    model.dispose?.()
  })
}

const surfaces = (model) => {
  const out = []
  model.parts.object.traverse((o) => {
    if (o.isMesh && o.name.startsWith('skin-') && o.geometry.type === 'BufferGeometry') out.push(o.geometry)
  })
  return out
}

test('a second copy of a sculpt shares its surfaces and outlives the first', async () => {
  const spec = CHARACTERS.roozi
  const one = new ActorModel(spec, { blink: false })
  const two = new ActorModel(spec, { blink: false })
  await Promise.all([skinModel(one.parts, spec), skinModel(two.parts, spec)])
  const [a, b] = [surfaces(one), surfaces(two)]
  assert.ok(a.length > 5)
  assert.equal(b.length, a.length)
  one.dispose?.()
  const three = new ActorModel(spec, { blink: false })
  await skinModel(three.parts, spec)
  surfaces(three).forEach((g, i) => assert.equal(g, b[i]))
  assert.ok(b.every((g) => g.getAttribute('position').count > 0))
})

test('an abandoned sculpt stops building', async () => {
  // A copy of the meshes, so nothing is taken from the shared surfaces.
  const spec = structuredClone({ ...CHARACTERS.roozi, render: null })
  const model = new ActorModel({ ...spec, render: CHARACTERS.roozi.render }, { blink: false })
  let current = true
  const done = skinModel(model.parts, spec, {}, () => current)
  await new Promise((resolve) => setTimeout(resolve, 20))
  current = false
  await done
  const count = surfaces(model).length
  await new Promise((resolve) => setTimeout(resolve, 50))
  assert.equal(surfaces(model).length, count)
})
