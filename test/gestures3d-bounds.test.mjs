import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { CHARACTERS, EMOTIONS, GESTURE_NAMES, resolveEmotion } from '../dist/index.js'
import {
  ActorModel, ThreeActor, artToWorld, silhouette, solidGeometry, SKIN_CELL, SKIN_GRID,
} from '../dist/three/index.js'
import { ELEPHANT } from '../dist/characters/provisional.js'

/**
 * Nothing leaves the canvas: every gesture, on every character, seen from the
 * front and turned 40° either way, through `ThreeActor`'s own camera.
 *
 * What a browser draws is the 2D skin, which reaches well past the `body3d`
 * primitives (wings, tails), and node has no canvas to rasterise the art with.
 * So the masks are filled here from the art's own shapes and handed to the
 * skin's geometry builder, which gives the solids the browser would draw.
 */

/** Art units kept clear at each edge: the fill below is not an SVG renderer. */
const SPARE = 2

/** `rotate(a x y)`, the only transform the art uses. */
function turner(tag) {
  const m = /transform="rotate\(([^)]*)\)"/.exec(tag)
  if (!m) return (p) => p
  const [a, cx = 0, cy = 0] = m[1].trim().split(/[\s,]+/).map(Number)
  const c = Math.cos((a * Math.PI) / 180)
  const s = Math.sin((a * Math.PI) / 180)
  return ([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]
}

/** A path as polylines, one per subpath. Arcs are taken as their chords' midline. */
function pathLines(d) {
  const tokens = d.match(/[a-z]|-?(?:\d*\.\d+|\d+)/gi)
  const lines = []
  let line = null, x = 0, y = 0, cmd = '', last = null, i = 0
  const num = () => Number(tokens[i++])
  const to = (nx, ny) => { x = nx; y = ny; line.push([x, y]) }
  const curve = (points) => {
    for (let k = 1; k <= 10; k++) {
      let q = points
      while (q.length > 1) q = q.slice(1).map((p, j) => [q[j][0] + (p[0] - q[j][0]) * k / 10, q[j][1] + (p[1] - q[j][1]) * k / 10])
      line.push(q[0])
    }
    ;[x, y] = points.at(-1)
  }
  while (i < tokens.length) {
    if (/[a-z]/i.test(tokens[i])) cmd = tokens[i++]
    const rel = cmd === cmd.toLowerCase()
    const pt = () => { const px = num(), py = num(); return rel ? [x + px, y + py] : [px, py] }
    const reflected = () => (last ? [2 * x - last[0], 2 * y - last[1]] : [x, y])
    let control = null
    switch (cmd.toUpperCase()) {
      case 'M': { const p = pt(); line = [p]; lines.push(line); [x, y] = p; cmd = rel ? 'l' : 'L'; break }
      case 'L': to(...pt()); break
      case 'H': to(num() + (rel ? x : 0), y); break
      case 'V': to(x, num() + (rel ? y : 0)); break
      case 'Q': { const c = pt(), e = pt(); curve([[x, y], c, e]); control = c; break }
      case 'T': { const c = reflected(), e = pt(); curve([[x, y], c, e]); control = c; break }
      case 'C': { const c = pt(), c2 = pt(), e = pt(); curve([[x, y], c, c2, e]); control = c2; break }
      case 'S': { const c = reflected(), c2 = pt(), e = pt(); curve([[x, y], c, c2, e]); control = c2; break }
      case 'A': { i += 5; to(...pt()); break }
      case 'Z': to(...line[0]); break
      default: throw new Error(`path command ${cmd}`)
    }
    last = control
  }
  return lines
}

const ring = (cx, cy, rx, ry) =>
  [Array.from({ length: 48 }, (_, i) => [cx + rx * Math.cos((i * Math.PI) / 24), cy + ry * Math.sin((i * Math.PI) / 24)])]

/** The cells a layer's art covers, on the skin's own grid. */
function maskOf(art) {
  const N = SKIN_GRID
  const mask = new Uint8Array(N * N)
  const groups = []
  for (const tag of art.replace(/<clipPath.*?<\/clipPath>/gs, '').match(/<[^>]+>/g) ?? []) {
    if (tag.startsWith('<g')) { if (!tag.endsWith('/>')) groups.push(turner(tag)); continue }
    if (tag === '</g>') { groups.pop(); continue }
    const attr = (name, or = 0) => Number(new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1] ?? or)
    let lines
    if (tag.startsWith('<path')) lines = pathLines(/ d="([^"]*)"/.exec(tag)[1])
    else if (tag.startsWith('<circle')) lines = ring(attr('cx'), attr('cy'), attr('r'), attr('r'))
    else if (tag.startsWith('<ellipse')) lines = ring(attr('cx'), attr('cy'), attr('rx'), attr('ry'))
    else if (tag.startsWith('<rect')) {
      const x = attr('x'), y = attr('y'), w = attr('width'), h = attr('height')
      lines = [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]]
    } else continue
    // Washes fainter than the skin's alpha cut add nothing to its outline.
    if (attr('opacity', 1) * attr('fill-opacity', 1) < 0.5) continue
    const turns = [turner(tag), ...[...groups].reverse()]
    lines = lines.map((l) => l.map((p) => turns.reduce((q, t) => t(q), p).map((v) => v * SKIN_CELL)))
    const half = tag.includes(' stroke="') ? (attr('stroke-width', 1) * SKIN_CELL) / 2 : 0
    const edges = lines.flatMap((l) => l.map((p, i) => [p, l[(i + 1) % l.length]]))
    if (!tag.includes(' fill="none"')) {
      for (let y = 0; y < N; y++) {
        const xs = edges
          .filter(([a, b]) => (a[1] <= y + 0.5) !== (b[1] <= y + 0.5))
          .map(([a, b]) => a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
          .sort((a, b) => a - b)
        for (let k = 0; k + 1 < xs.length; k += 2)
          for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x < Math.min(N, xs[k + 1] - 0.5); x++) mask[y * N + x] = 1
      }
    }
    if (half) {
      for (const l of lines) for (let i = 1; i < l.length; i++) {
        const [a, b] = [l[i - 1], l[i]]
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1
        for (let k = 0; k <= n; k++) {
          const px = a[0] + ((b[0] - a[0]) * k) / n, py = a[1] + ((b[1] - a[1]) * k) / n
          for (let y = Math.floor(py - half); y <= py + half; y++)
            for (let x = Math.floor(px - half); x <= px + half; x++)
              if (x >= 0 && y >= 0 && x < N && y < N && Math.hypot(x + 0.5 - px, y + 0.5 - py) <= half) mask[y * N + x] = 1
        }
      }
    }
  }
  return mask
}

/** A posable model wearing the solids the skin would put on it. */
function dressed(spec) {
  const model = new ActorModel(spec, { random: () => 0.5, blink: false, micro: { amount: 0 } })
  const out = spec.render({ emotion: resolveEmotion('neutral'), intensity: 1 })
  for (const [name, layer] of Object.entries(spec.body3d.layers)) {
    const joint = model.parts.joints.get(name)
    const art = layer.art ?? out.layers[name]?.art
    if (!joint || !art) continue
    const sil = silhouette(maskOf(art), 0.85)
    if (!sil) continue
    if (layer.depth) sil.h = sil.h.map((v) => (v * layer.depth) / sil.H)
    const mesh = new THREE.Mesh(solidGeometry(sil))
    const pivot = artToWorld(layer.pivot)
    mesh.position.set(-pivot.x, -pivot.y, (layer.parts[0]?.at[2] ?? 0) - pivot.z)
    for (const c of joint.node.children) if (c.isMesh) c.visible = false
    joint.node.add(mesh)
  }
  return model
}

/**
 * Enough of a mesh to know its outline from any side: the vertex farthest along
 * each of many directions. Projecting every vertex of every frame takes minutes.
 */
const DIRS = Array.from({ length: 120 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 120
  const r = Math.sqrt(1 - y * y)
  return new THREE.Vector3(Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r)
})
const cache = new WeakMap()
function extremes(geometry) {
  let out = cache.get(geometry)
  if (out) return out
  const pos = geometry.attributes.position
  const points = Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i))
  out = [...new Set(DIRS.map((d) => points.reduce((a, b) => (b.dot(d) > a.dot(d) ? b : a))))]
  cache.set(geometry, out)
  return out
}

/** How far the model reaches past each side of the picture, in art units (≤ 0 is inside). */
function overshoot(model, camera, worst) {
  // The size of one art unit in the picture, at the character's own depth.
  const at = new THREE.Vector3(0, 88, 0).project(camera)
  const unit = new THREE.Vector3(100, 88, 0).project(camera).x / 100 - at.x / 100
  const v = new THREE.Vector3()
  model.object.updateMatrixWorld(true)
  model.object.traverseVisible((m) => {
    if (!m.isMesh) return
    for (const p of extremes(m.geometry)) {
      v.copy(p).applyMatrix4(m.matrixWorld).project(camera)
      worst.left = Math.max(worst.left, (-1 - v.x) / unit)
      worst.right = Math.max(worst.right, (v.x - 1) / unit)
      worst.top = Math.max(worst.top, (v.y - 1) / unit)
      worst.bottom = Math.max(worst.bottom, (-1 - v.y) / unit)
    }
  })
}

test('no gesture leaves the canvas, on any character, at yaw 0 or ±40', () => {
  const clipped = []
  for (const spec of Object.values(CHARACTERS)) {
    if (!spec.body3d) continue
    const { camera } = new ThreeActor(spec)
    camera.updateMatrixWorld(true)
    const model = dressed(spec)
    for (const gesture of GESTURE_NAMES) {
      model.finish()
      let playing = true
      model.playGesture(gesture, { onEnd: () => { playing = false } })
      const worst = { left: -Infinity, right: -Infinity, top: -Infinity, bottom: -Infinity }
      for (let step = 0; playing && step < 600; step++) {
        model.tick(1 / 60)
        if (step % 2) continue
        for (const yaw of [0, 40, -40]) {
          model.object.rotation.y = (yaw * Math.PI) / 180
          overshoot(model, camera, worst)
        }
        model.object.rotation.y = 0
      }
      for (let step = 0; step < 150; step++) model.tick(1 / 60)
      const over = Object.entries(worst).filter(([, d]) => d > -SPARE)
      if (over.length) clipped.push(`${spec.slug} ${gesture}: ${over.map(([side, d]) => `${side} ${Math.round(d + SPARE)}`).join(', ')}`)
    }
    model.dispose()
  }
  assert.deepEqual(clipped, [], 'art units past the edge, the spare included')
})

test('no emotion or walking lean takes the elephant\'s ears off the canvas', () => {
  const spec = CHARACTERS[ELEPHANT.slug]
  const { camera } = new ThreeActor(spec)
  camera.updateMatrixWorld(true)
  const model = dressed(spec)
  const clipped = []
  for (const emotion of Object.keys(EMOTIONS)) {
    for (const locomotion of ['idle', 'walk']) {
      model.apply({ emotion, intensity: 1, locomotion })
      const worst = { left: -Infinity, right: -Infinity, top: -Infinity, bottom: -Infinity }
      for (let step = 0; step < 240; step++) {
        model.tick(1 / 60)
        if (step % 4) continue
        for (const yaw of [0, 40, -40]) {
          model.object.rotation.y = (yaw * Math.PI) / 180
          overshoot(model, camera, worst)
        }
        model.object.rotation.y = 0
      }
      const over = Object.entries(worst).filter(([, d]) => d > -SPARE)
      if (over.length) clipped.push(`${emotion} ${locomotion}: ${over.map(([side, d]) => `${side} ${Math.round(d + SPARE)}`).join(', ')}`)
    }
  }
  model.dispose()
  assert.deepEqual(clipped, [], 'art units past the edge, the spare included')
})
