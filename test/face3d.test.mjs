import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CHARACTERS, CHARACTER_SLUGS, EMOTIONS } from '../dist/index.js'
import { BROW_POSES } from '../dist/draw.js'
import { ActorModel } from '../dist/three/index.js'

const fx = (m) => {
  const out = {}
  m.parts.object.traverse((o) => { if (o.name.startsWith('fx-')) out[o.name] = o.children })
  return out
}

test('every emotion on every character has its own 3D face', () => {
  for (const slug of CHARACTER_SLUGS) {
    const m = new ActorModel(CHARACTERS[slug], { random: () => 0.5, blink: false, micro: { amount: 0 } })
    const seen = new Map()
    for (const emotion of Object.keys(EMOTIONS)) {
      m.apply({ emotion, intensity: 1 })
      m.finish()
      const meshes = Object.entries(fx(m)).flatMap(([n, c]) => c.map((mesh) => [n, mesh]))
      for (const [n, mesh] of meshes) {
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite), `${slug} ${emotion} ${n}`)
      }
      if (emotion !== 'neutral') assert.ok(fx(m)['fx-mouth'].length > 0, `${slug} ${emotion}: no mouth`)
      const key = meshes.map(([n, mesh]) => `${n}:${mesh.material.color.getHexString()}:${mesh.geometry.attributes.position.count}`).join()
      assert.ok(!seen.has(key), `${slug}: ${emotion} looks like ${seen.get(key)}`)
      seen.set(key, emotion)
    }
    m.apply({ emotion: 'neutral' })
    m.finish()
    // A sculpted head has no model mouth of its own: it shows the drawn one at rest too.
    const own = Object.entries(fx(m)).filter(([n]) => !(CHARACTERS[slug].body3d.sculpt && n === 'fx-mouth'))
    assert.equal(own.flatMap(([, c]) => c).length, 0, `${slug}: neutral keeps the model's own face`)
    m.dispose()
  }
})

test('speech still moves the mouth under an emotion', () => {
  const m = new ActorModel(CHARACTERS.roozi, { random: () => 0.5, blink: false, micro: { amount: 0 } })
  m.apply({ emotion: 'happy', intensity: 1 })
  const shape = (viseme) => {
    m.apply({ viseme })
    m.finish()
    return fx(m)['fx-mouth'].map((c) => Array.from(c.geometry.attributes.position.array).join()).join('|')
  }
  assert.notEqual(shape('aa'), shape('mbp'))
  m.dispose()
})

test('no brow preset is lower at its inner end, which would read as anger', () => {
  for (const [name, pair] of Object.entries(BROW_POSES)) {
    for (const [inner, outer] of pair) assert.ok(inner >= outer, `${name} ${inner}/${outer}`)
  }
})
