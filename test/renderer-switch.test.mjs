import test from 'node:test'
import assert from 'node:assert/strict'
import { ActorRig, CHARACTERS } from '../dist/index.js'
import { ActorModel, ThreeActor } from '../dist/three/index.js'
import { setupDom } from './helpers/dom.mjs'

/**
 * Speech across a destroy() or a renderer switch. The context loss half needs a
 * real engine and is in e2e/reliability.spec.mjs; here are the parts that do
 * not: destroyed renderers, and a second mount() of an actor on its SVG stand-in.
 */

const quiet = { blink: false, micro: false }
const later = () => new Promise((r) => setTimeout(r, 20))

/** A chain that says the next line however the last one ended. */
function chain(target, limit = 50) {
  const ends = []
  const say = () => target.speak('hello', {
    perViseme: 1000,
    onEnd: (how) => { ends.push(how); if (ends.length < limit) say() },
  })
  say()
  return ends
}

function withDom(run) {
  return async () => {
    const t = setupDom()
    t.window.HTMLCanvasElement.prototype.getContext = () => null // no WebGL: ThreeActor uses the SVG rig
    try { await run(t) } finally { t.restore() }
  }
}

const KINDS = {
  ActorRig: (host) => { const r = new ActorRig(CHARACTERS.roozi, quiet).mount(host); return [r, () => r.destroy()] },
  ActorModel: () => { const m = new ActorModel(CHARACTERS.roozi, quiet); return [m, () => m.dispose()] },
  ThreeActor: (host) => { const a = new ThreeActor(CHARACTERS.roozi, quiet).mount(host); return [a, () => a.destroy()] },
}

for (const [name, make] of Object.entries(KINDS)) {
  test(`${name}: destroy() ends a chain that ignores the end reason`, withDom(async (t) => {
    const [target, destroy] = make(t.host)
    const ends = chain(target)
    destroy()
    await later()
    assert.deepEqual(ends, ['stopped'])
  }))

  test(`${name}: speak() after destroy() calls no onEnd, and done says stopped`, withDom(async (t) => {
    const [target, destroy] = make(t.host)
    destroy()
    const ends = []
    const handle = target.speak('hello', { onEnd: (how) => ends.push(how) })
    handle.stop()
    let resolved = false
    handle.done.then(() => { resolved = true })
    await null
    await null
    assert.equal(resolved, false, 'not in this task: a loop on done must not starve the page')
    assert.equal(await handle.done, 'stopped')
    assert.deepEqual(ends, [])
  }))

  test(`${name}: playGesture() after destroy() calls nothing`, withDom(async (t) => {
    const [target, destroy] = make(t.host)
    destroy()
    const ends = []
    target.playGesture('wave', { onEnd: (how) => ends.push(how) })
    assert.deepEqual(ends, [])
  }))
}

test('ThreeActor: before mount there is nothing to speak with', withDom(async () => {
  const actor = new ThreeActor(CHARACTERS.roozi, quiet)
  const ends = []
  actor.playGesture('wave', { onEnd: (how) => ends.push(how) })
  assert.deepEqual(ends, ['skipped'])
  assert.equal(await actor.speak('hello', { onEnd: () => ends.push('speech') }).done, 'stopped')
  assert.deepEqual(ends, ['skipped'])
}))

test('ThreeActor: a second mount interrupts speech once the new renderer is up, so a chain carries on', withDom(async (t) => {
  const other = t.document.createElement('div')
  const actor = new ThreeActor(CHARACTERS.roozi, quiet).mount(t.host)
  const ends = []
  let next
  actor.speak('hello', {
    perViseme: 1000,
    onEnd: (how) => { ends.push([how, actor.backend, other.querySelectorAll('svg').length]); next = actor.speak('again', 1000) },
  })
  actor.mount(other)
  assert.deepEqual(ends, [['interrupted', 'svg', 1]])
  assert.equal(await Promise.race([next.done, later().then(() => 'speaking')]), 'speaking')
  actor.destroy()
  assert.equal(await next.done, 'stopped')
}))
