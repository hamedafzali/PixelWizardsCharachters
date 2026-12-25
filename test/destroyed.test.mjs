import test from 'node:test'
import assert from 'node:assert/strict'
import { ActorRig, CHARACTERS, Performer } from '../dist/index.js'
import { ActorModel, ThreeActor } from '../dist/three/index.js'
import { setupDom } from './helpers/dom.mjs'

/**
 * "A destroyed rig calls nothing": after destroy(), and after a destroy() made
 * inside one of its own callbacks. Speech is the exception: it ends 'stopped',
 * so `done` resolves. The parts that need a real WebGL context are in
 * e2e/reliability.spec.mjs.
 */

const quiet = { blink: false, micro: false }
const later = () => new Promise((r) => setTimeout(r, 20))

function withDom(run) {
  return async () => {
    const t = setupDom()
    t.window.HTMLCanvasElement.prototype.getContext = () => null // no WebGL: ThreeActor uses the SVG rig
    const warn = console.warn
    console.warn = () => {}
    try { await run(t) } finally { console.warn = warn; t.restore() }
  }
}

const KINDS = {
  ActorRig: (t, opts) => { const r = new ActorRig(CHARACTERS.roozi, opts).mount(t.host); return [r, () => r.destroy()] },
  ActorModel: (t, opts) => { const m = new ActorModel(CHARACTERS.roozi, opts); return [m, () => m.dispose()] },
  ThreeActor: (t, opts) => { const a = new ThreeActor(CHARACTERS.roozi, opts).mount(t.host); return [a, () => a.destroy()] },
}

/** Each case destroys inside `killer`, the first time `act` leads to it. */
const CASES = [
  ['onFrame', 'no onSettled follows', (x) => x.apply({ intensity: 0.2 })],
  ['onGestureBlocked', 'no onEnd follows', (x, onEnd) => {
    x.apply({ locomotion: 'fly' })
    x.finish()
    x.playGesture('jump', { onEnd })
  }],
  ['onInvalidFrame', 'the other channels of that frame are not reported', (x) => x.apply({ emotion: 'nope', locomotion: 'nope' })],
  ['onInvalidFrame', 'an unknown gesture gets no onEnd', (x, onEnd) => x.playGesture('dab', { onEnd })],
]

for (const [name, make] of Object.entries(KINDS)) {
  test(`${name}: playGesture() after destroy() calls nothing`, withDom(async (t) => {
    const [target, destroy] = make(t, quiet)
    destroy()
    const ends = []
    target.playGesture('wave', { onEnd: (how) => ends.push(how) })
    assert.deepEqual(ends, [])
  }))

  for (const [killer, what, act] of CASES) {
    test(`${name}: destroyed inside ${killer}, ${what}`, withDom(async (t) => {
      let destroy, armed = false, dead = false
      const after = []
      const callback = (n) => () => {
        if (dead) after.push(n)
        else if (armed && n === killer) { dead = true; destroy() }
      }
      const [target, end] = make(t, {
        ...quiet, reducedMotion: killer !== 'onGestureBlocked',
        ...Object.fromEntries(['onFrame', 'onSettled', 'onGestureBlocked', 'onInvalidFrame'].map((n) => [n, callback(n)])),
      })
      destroy = end
      armed = true
      act(target, callback('onEnd'))
      assert.equal(dead, true, `${killer} was reached`)
      target.tick?.(0.05)
      await later()
      assert.deepEqual(after, [])
    }))
  }
}

test('ThreeActor: before mount playGesture() still reports skipped', withDom(async () => {
  const actor = new ThreeActor(CHARACTERS.roozi, quiet)
  const ends = []
  actor.playGesture('wave', { onEnd: (how) => ends.push(how) })
  assert.deepEqual(ends, ['skipped'])
}))

// A second mount() of an actor, or of a rig, with gestures still playing.
for (const name of ['ActorRig', 'ThreeActor']) {
  test(`${name}: destroy() inside an onEnd of a second mount stays destroyed, and the next gesture hears nothing`, withDom(async (t) => {
    const [target, destroy] = KINDS[name](t, quiet)
    const other = t.document.createElement('div')
    const ends = []
    target.playGesture('wave', { onEnd: (how) => { ends.push(['wave', how]); destroy() } })
    target.playGesture('nod', { onEnd: (how) => ends.push(['nod', how]) })
    target.mount(other)
    assert.deepEqual(ends, [['wave', 'interrupted']])
    assert.equal(other.childElementCount, 0)
    assert.equal(t.host.childElementCount, 0)
    if (name === 'ThreeActor') assert.equal(target.backend, null)
  }))
}

test('ActorModel: setCharacter() after dispose() calls nothing, even for a gesture its onEnd disposed it from', withDom(async () => {
  const model = new ActorModel(CHARACTERS.roozi, quiet)
  const ends = []
  model.playGesture('wave', { onEnd: (how) => { ends.push(['first', how]); model.dispose() } })
  model.playGesture('wave', { onEnd: (how) => ends.push(['second', how]) })
  model.setCharacter(CHARACTERS.ava)
  assert.deepEqual(ends, [['first', 'interrupted']])
}))

// ------------------------------------------------- speech, poses, performer ---

/** Run a renderer's clocks for two seconds. */
const run = (t, x) => {
  if (x.tick) for (let i = 0; i < 40; i++) x.tick(0.05)
  else t.advance(2000)
}

for (const [name, make] of Object.entries(KINDS)) {
  test(`${name}: destroyed by the frame that closes a finished line, the line ends stopped`, withDom(async (t) => {
    let destroy, armed = false
    const [target, end] = make(t, { ...quiet, onFrame: (f) => { if (armed && f.viseme === 'rest') { armed = false; destroy() } } })
    destroy = end
    const ends = []
    const line = target.speak('salam', { onEnd: (how) => ends.push(how) })
    armed = true
    run(t, target)
    assert.equal(armed, false, 'the closing frame was reached')
    assert.equal(await line.done, 'stopped')
    assert.deepEqual(ends, ['stopped'])
  }))
}

test('ThreeActor: a second mount() that ends destroyed stops the line it was carrying', withDom(async (t) => {
  const [actor, destroy] = KINDS.ThreeActor(t, quiet)
  const ends = []
  actor.playGesture('wave', { onEnd: () => destroy() })
  const line = actor.speak('salam salam', { onEnd: (how) => ends.push(how) })
  actor.mount(t.document.createElement('div'))
  assert.equal(await line.done, 'stopped')
  assert.deepEqual(ends, ['stopped'])
}))

test('ActorRig: a gesture whose last frame destroys the rig reports no end', withDom(async (t) => {
  let armed = false, dead = false
  const rig = new ActorRig(CHARACTERS.roozi, { ...quiet, onFrame: () => { if (armed) { armed = false; dead = true; rig.destroy() } } }).mount(t.host)
  const ends = []
  rig.apply({ gesture: 'wave' })
  rig.playGesture('wave', { onEnd: (how) => ends.push(how) })
  ends.length = 0
  armed = true
  await new Promise((r) => setTimeout(r, 2500))
  assert.equal(dead, true, 'the gesture finished')
  assert.deepEqual(ends, [])
}))

test('ActorRig: destroyed by a frame gesture while mounting, it starts no loop', withDom(async (t) => {
  const after = []
  let dead = false
  const rig = new ActorRig(CHARACTERS.roozi, {
    ...quiet,
    onGestureBlocked: () => { dead = true; rig.destroy() },
    onFrame: () => { if (dead) after.push('onFrame') },
  })
  rig.apply({ locomotion: 'fly', gesture: 'jump' })
  let frames = 0
  const raf = globalThis.requestAnimationFrame
  globalThis.requestAnimationFrame = (cb) => { frames++; return raf(cb) }
  rig.mount(t.host)
  assert.equal(dead, true)
  assert.equal(frames, 0)
  assert.deepEqual(after, [])
}))

for (const name of Object.keys(KINDS)) {
  test(`${name}: the pose source is not asked again after destroy`, withDom(async (t) => {
    let destroy, armed = false, dead = false, asked = 0
    const [target, end] = KINDS[name](t, { ...quiet, onFrame: () => { if (armed) { armed = false; dead = true; destroy() } } })
    destroy = end
    // Not reduced: the frame eases, and its callback comes from inside the loop.
    target.apply({ intensity: 0.1 })
    target.setPoseSource({ tick: () => { if (dead) asked++; return {} }, eyesShut: false, front: new Set() })
    armed = true
    run(t, target)
    assert.equal(dead, true)
    target.refreshPose()
    assert.equal(asked, 0)
  }))
}

/** A performer on a model, and what each of its callbacks heard. */
function performing(t) {
  const model = new ActorModel(CHARACTERS.roozi, quiet)
  const show = new Performer(model, { idle: false })
  const ends = []
  const gestures = []
  const play = model.playGesture.bind(model)
  model.playGesture = (g, o) => { gestures.push(g); play(g, o) }
  const destroying = (how) => { ends.push(how); show.destroy() }
  return { model, show, ends, gestures, destroying }
}

test('Performer: destroyed by the onEnd of an interrupted reaction, it reports once and starts nothing', withDom(async (t) => {
  const { show, ends, destroying } = performing(t)
  show.react('correct', { size: 'small', onEnd: destroying })
  show.react('correct', { size: 'big', onEnd: (how) => ends.push(`next ${how}`) })
  // The replacement was accepted before the callback ran, so it is reported too.
  assert.deepEqual(ends, ['interrupted', 'next interrupted'])
  assert.equal(show.playing, null)
}))

test('Performer: destroyed by the onEnd of a reaction a gesture cut off, it plays no gesture', withDom(async (t) => {
  const { show, ends, gestures, destroying, model } = performing(t)
  show.react('correct', { size: 'small', onEnd: destroying })
  show.playGesture('wave', { onEnd: (how) => ends.push(`gesture ${how}`) })
  run(t, model)
  assert.deepEqual(ends, ['interrupted', 'gesture interrupted'])
  assert.deepEqual(gestures, [])
}))

test('Performer: destroyed by the onEnd of a finished reaction, it reports once', withDom(async (t) => {
  const { show, ends, destroying, model } = performing(t)
  show.react('correct', { size: 'small', onEnd: destroying })
  for (let i = 0; i < 100; i++) model.tick(0.05)
  assert.deepEqual(ends, ['done'])
}))

test('ActorRig: a performer destroyed inside its own tick is simply detached', withDom(async (t) => {
  const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
  const show = new Performer(rig, { idle: false })
  const ends = []
  show.react('correct', { size: 'small', onEnd: (how) => { ends.push(how); show.destroy() } })
  t.advance(5000)
  assert.deepEqual(ends, ['done'])
  assert.equal(rig.svg.style.overflow, '')
}))

test('Performer: destroyed by the onEnd of a dropped reaction, it reports each once', withDom(async (t) => {
  const { show, ends, destroying } = performing(t)
  show.react('correct', { size: 'big' })
  show.react('correct', { size: 'small', onEnd: destroying })
  show.react('correct', { size: 'small', onEnd: (how) => ends.push(`next ${how}`) })
  assert.deepEqual(ends, ['dropped', 'next dropped'])
}))
