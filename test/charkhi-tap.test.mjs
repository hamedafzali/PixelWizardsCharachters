import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { ActorModel } from '../dist/three/model.js'
import { CHARACTERS } from '../dist/index.js'

test('charkhi: the antennas tap above the sculpted roof, never inside it', () => {
  const m = new ActorModel(CHARACTERS.charkhi, { blink: false, micro: { amount: 0 } })
  m.tick(0.016)
  m.apply({ emotion: 'happy' })
  for (let i = 0; i < 120; i++) m.tick(1 / 60)
  m.playGesture('clap')
  const box = (name, pick) => {
    let layer
    m.built.object.traverse((o) => { if (o.name === name) layer = o })
    const boxes = []
    layer.traverse((o) => { if (o.isMesh) boxes.push(new THREE.Box3().setFromObject(o)) })
    return boxes.filter((b) => pick(b.max.x - b.min.x, b.max.y - b.min.y)).sort((a, b) => (a.max.x - a.min.x) - (b.max.x - b.min.x))
  }
  let low = Infinity, close = Infinity
  for (let f = 1; f <= 72; f++) {
    m.tick(1 / 60)
    m.built.object.updateMatrixWorld(true)
    const roof = Math.max(...box('torso', (w) => w > 80).map((b) => b.max.y))
    const [left] = box('earL', (w, h) => w < 25 && h < 25)
    const [right] = box('earR', (w, h) => w < 25 && h < 25)
    low = Math.min(low, left.min.y - roof, right.min.y - roof)
    close = Math.min(close, right.min.x - left.max.x)
  }
  m.dispose()
  assert.ok(low > -2, `a lamp sinks ${(-low).toFixed(1)} under the roof line`)
  assert.ok(close < 1, `the lamps stay ${close.toFixed(1)} apart`)
})
