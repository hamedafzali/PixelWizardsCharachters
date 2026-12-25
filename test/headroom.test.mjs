import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { CHARACTERS, Performer, RIG_CSS } from '../dist/index.js'
import { ActorModel } from '../dist/three/index.js'

/**
 * Nothing that rises may be cut off. In 3D the canvas reaches 44 art units past
 * the top of the 200×200 box (`OVER.top` in actor.ts); the 2D svg draws past it.
 */

test('the 2D rig draws outside its box', () => {
  assert.match(RIG_CSS, /\.ca-svg\{[^}]*overflow:visible/)
})

// ThreeActor's camera, over the art box.
const camera = new THREE.PerspectiveCamera(22, 1, 10, 4000)
camera.position.set(0, 96, 100 / Math.tan(11 * Math.PI / 180))
camera.lookAt(0, 88, 0)
camera.updateMatrixWorld()

/** The highest vertex, in art units from the top of the box. */
function top(object) {
  object.updateMatrixWorld(true)
  const v = new THREE.Vector3()
  let top = Infinity
  object.traverseVisible((n) => {
    if (!n.isMesh) return
    for (let i = 0; i < n.geometry.attributes.position.count; i++) {
      n.getVertexPosition(i, v).applyMatrix4(n.matrixWorld).project(camera)
      top = Math.min(top, (1 - v.y) * 100)
    }
  })
  return top
}

const CASES = [
  ['jump', (m) => m.playGesture('jump')],
  ['peek', (m) => m.playGesture('peek')],
  ['correct, big', (_m, p) => p.react('correct', { size: 'big' })],
  ['correct, medium', (_m, p) => p.react('correct', { size: 'medium' })],
]

test('3D: every character stays inside the canvas at its highest', () => {
  for (const [slug, spec] of Object.entries(CHARACTERS)) {
    for (const [name, run] of CASES) {
      const model = new ActorModel(spec, { blink: false, micro: false })
      const show = new Performer(model, { idle: false })
      run(model, show)
      let highest = Infinity
      for (let i = 0; i < 120; i++) {
        model.tick(1 / 60)
        if (i % 4 === 0) highest = Math.min(highest, top(model.object))
      }
      assert.ok(highest > -44, `${slug} ${name}: ${highest.toFixed(1)}`)
      show.destroy()
      model.dispose()
    }
  }
})
