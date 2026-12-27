import test from 'node:test'
import assert from 'node:assert/strict'
import { ActorRig, CHARACTERS, Performer } from '../dist/index.js'
import { ActorModel, ThreeActor } from '../dist/three/index.js'
import { setupDom } from './helpers/dom.mjs'

/** stopGesture() on the three renderers; Performer.stop(), setFace() and face. */

const quiet = { blink: false, micro: false }

function withDom(run) {
  return async () => {
    const t = setupDom()
    t.window.HTMLCanvasElement.prototype.getContext = () => null // no WebGL: ThreeActor uses the SVG rig
    const warn = console.warn
    console.warn = () => {}
    try { await run(t) } finally { console.warn = warn; t.restore() }
  }
}

/** A renderer, its end, and a way to pass time. */
const KINDS = {
  ActorRig: (t, opts) => {
    const r = new ActorRig(CHARACTERS.roozi, opts).mount(t.host)
    return [r, () => r.destroy(), (ms) => t.advance(ms)]
  },
  ActorModel: (t, opts) => {
    const m = new ActorModel(CHARACTERS.roozi, opts)
    return [m, () => m.dispose(), (ms) => { for (let left = ms; left > 0; left -= 16) m.tick(Math.min(16, left) / 1000) }]
  },
  ThreeActor: (t, opts) => {
    const a = new ThreeActor(CHARACTERS.roozi, opts).mount(t.host)
    return [a, () => a.destroy(), (ms) => t.advance(ms)]
  },
}

const rot = (m, layer) => m.object.getObjectByName(layer)?.rotation

for (const [kind, make] of Object.entries(KINDS)) {
  test(`${kind}: stopGesture() ends each gesture once, and a second call does nothing`, withDom(async (t) => {
    const [a, , advance] = make(t, quiet)
    const ends = []
    a.playGesture('wave', { onEnd: (how) => ends.push(`wave ${how}`) })
    a.playGesture('nod', { onEnd: (how) => ends.push(`nod ${how}`) })
    advance(200)
    a.stopGesture()
    assert.deepEqual(ends.sort(), ['nod interrupted', 'wave interrupted'])
    assert.equal(a.goal.gesture, null)
    a.stopGesture()
    advance(3000)
    assert.equal(ends.length, 2)
  }))

  test(`${kind}: a gesture from frame.gesture stops, and the same one plays again`, withDom(async (t) => {
    const [a, , advance] = make(t, quiet)
    a.apply({ gesture: 'wave' })
    advance(100)
    a.stopGesture()
    assert.equal(a.goal.gesture, null)
    // As after any gesture: kept in every frame it does not repeat, after a null it does.
    a.apply({ gesture: 'wave' })
    assert.equal(a.goal.gesture, null)
    a.apply({ gesture: null })
    a.apply({ gesture: 'wave' })
    assert.equal(a.goal.gesture, 'wave')
  }))

  test(`${kind}: stopGesture() still tells the onEnd when onFrame throws`, withDom(async (t) => {
    let boom = false
    const [a] = make(t, { ...quiet, onFrame: () => { if (boom) throw new Error('app bug') } })
    const ends = []
    a.playGesture('wave', { onEnd: (how) => ends.push(how) })
    a.apply({ gesture: 'nod' })
    boom = true
    assert.throws(() => a.stopGesture(), /app bug/)
    boom = false
    assert.deepEqual(ends, ['interrupted'])
  }))

  test(`${kind}: a gesture asked for inside an onEnd of stopGesture() is playing afterwards`, withDom(async (t) => {
    const [a, , advance] = make(t, quiet)
    const ends = []
    a.playGesture('wave', { onEnd: () => a.playGesture('nod', { onEnd: (how) => ends.push(how) }) })
    advance(100)
    a.stopGesture()
    assert.deepEqual(ends, [])
    advance(100)
    assert.deepEqual(ends, [])
    a.stopGesture()
    assert.deepEqual(ends, ['interrupted'])
  }))

  test(`${kind}: stopGesture() again from an onEnd is safe`, withDom(async (t) => {
    const [a] = make(t, quiet)
    const ends = []
    for (const g of ['wave', 'nod']) a.playGesture(g, { onEnd: () => {
      ends.push(g)
      // Bounded, so that a stop which tells the same onEnd again fails here
      // instead of recursing for minutes.
      if (ends.length < 10) a.stopGesture()
    } })
    a.stopGesture()
    assert.deepEqual(ends.sort(), ['nod', 'wave'])
  }))

  test(`${kind}: destroyed inside an onEnd of stopGesture(), it calls nothing more`, withDom(async (t) => {
    const [a, destroy, advance] = make(t, quiet)
    const ends = []
    for (const g of ['wave', 'nod']) a.playGesture(g, { onEnd: () => { ends.push(g); destroy() } })
    a.stopGesture()
    a.stopGesture()
    advance(3000)
    assert.equal(ends.length, 1)
  }))

  test(`${kind}: stopGesture() with nothing playing, or destroyed, calls nothing`, withDom(async (t) => {
    let frames = 0
    const [a, destroy, advance] = make(t, { ...quiet, onFrame: () => frames++ })
    advance(1000)
    const before = frames
    a.stopGesture()
    assert.equal(frames, before)
    const ends = []
    a.playGesture('wave', { onEnd: (how) => ends.push(how) })
    destroy()
    a.stopGesture()
    assert.deepEqual(ends, [])
  }))
}

const armTransform = (t) => t.host.querySelector('.lyr-nearArm').style.transform
const degrees = (tf) => Math.abs(Number(/rotate\((-?[\d.]+)deg\)/.exec(tf)?.[1] ?? 0))

test('ActorRig: a stopped arm eases to rest over about 0.2 s', withDom(async (t) => {
  const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
  t.advance(300)
  rig.playGesture('wave')
  t.advance(600)
  rig.stopGesture()
  const at0 = degrees(armTransform(t))
  assert.ok(at0 > 20, `the arm is still up: ${at0}`)
  t.advance(96)
  const mid = degrees(armTransform(t))
  assert.ok(mid > 1 && mid < at0, `on its way down: ${mid} of ${at0}`)
  t.advance(200)
  assert.ok(degrees(armTransform(t)) < 0.6, armTransform(t))
}))

test('ActorRig: paused, a stopped arm is at rest at once, and stays so after resume()', withDom(async (t) => {
  const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
  t.advance(300)
  rig.playGesture('wave')
  t.advance(600)
  rig.pause()
  const ends = []
  rig.stopGesture()
  assert.ok(degrees(armTransform(t)) < 0.6, armTransform(t))
  rig.resume()
  t.advance(64)
  assert.ok(degrees(armTransform(t)) < 0.6, armTransform(t))
}))

test('ActorRig: pause() part-way through the ease, then stopGesture(), settles it', withDom(async (t) => {
  const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
  t.advance(300)
  rig.playGesture('wave')
  t.advance(600)
  rig.stopGesture()
  t.advance(48)
  rig.pause()
  rig.stopGesture()
  assert.ok(degrees(armTransform(t)) < 0.6, armTransform(t))
}))

test('ActorModel: a stopped arm eases to rest, and is at rest at once when paused', withDom(async () => {
  const run = (model, ms) => { for (let left = ms; left > 0; left -= 16) model.tick(0.016) }
  const size = (model) => { const r = rot(model, 'nearArm'); return Math.abs(r.x) + Math.abs(r.z) }
  const still = new ActorModel(CHARACTERS.roozi, quiet)
  run(still, 300)
  const rest = size(still)
  for (const paused of [false, true]) {
    const model = new ActorModel(CHARACTERS.roozi, quiet)
    run(model, 300)
    model.playGesture('wave')
    run(model, 600)
    const up = size(model)
    assert.ok(Math.abs(up - rest) > 0.3, `the arm is up: ${up} from ${rest}`)
    if (paused) model.pause()
    model.stopGesture()
    if (!paused) {
      run(model, 96)
      const mid = size(model)
      assert.ok(Math.abs(mid - rest) > 0.02 && Math.abs(mid - rest) < Math.abs(up - rest), `easing: ${mid}`)
      run(model, 200)
    }
    assert.ok(Math.abs(size(model) - rest) < 0.05, `at rest: ${size(model)} vs ${rest}`)
    model.dispose()
  }
}))

function show(t, opts = {}) {
  const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
  return [rig, new Performer(rig, { idle: false, ...opts })]
}

test('Performer.stop(): every waiting request is told once, the state goes idle, the face comes back', withDom(async (t) => {
  const [rig, p] = show(t)
  const ends = []
  const told = (n) => (how) => ends.push(`${n} ${how}`)
  rig.apply({ emotion: 'encouraging' })
  p.setState('thinking')
  p.react('correct', { size: 'big', onEnd: told('first') })
  p.react('tryAgain', { onEnd: told('queued') })
  p.stop()
  assert.deepEqual(ends.sort(), ['first interrupted', 'queued dropped'])
  assert.equal(p.state, 'idle')
  assert.equal(p.playing, null)
  assert.equal(rig.goal.emotion, 'encouraging')
  p.stop()
  t.advance(6000)
  assert.equal(ends.length, 2)
}))

for (const when of ['before its turn', 'while it runs']) {
  test(`Performer.stop(): a gesture stopped ${when} is told once`, withDom(async (t) => {
    const [rig, p] = show(t)
    const ends = []
    p.playGesture('wave', { onEnd: (how) => ends.push(how) })
    if (when === 'while it runs') t.advance(400)
    p.stop()
    p.stop()
    t.advance(4000)
    assert.deepEqual(ends, ['interrupted'])
    assert.equal(rig.goal.gesture, null)
  }))
}

test('Performer.stop(): ends a gesture played on the actor itself', withDom(async (t) => {
  const [rig, p] = show(t)
  const ends = []
  rig.playGesture('wave', { onEnd: (how) => ends.push(how) })
  p.stop()
  assert.deepEqual(ends, ['interrupted'])
}))

test('Performer.stop(): a gesture asked for from one of its callbacks plays', withDom(async (t) => {
  for (const first of ['reaction', 'gesture', 'direct']) {
    const [rig, p] = show(t)
    const ends = []
    const again = () => p.playGesture('nod', { onEnd: (how) => ends.push(how) })
    if (first === 'reaction') p.react('correct', { onEnd: again })
    else if (first === 'gesture') p.playGesture('wave', { onEnd: again })
    else rig.playGesture('wave', { onEnd: again })
    t.advance(300)
    p.stop()
    assert.deepEqual(ends, [], first)
    t.advance(300)
    assert.deepEqual(ends, [], first)
    // Still playing: it has an end of its own to give.
    rig.stopGesture()
    assert.deepEqual(ends, ['interrupted'], first)
    p.destroy()
    rig.destroy()
    t.host.innerHTML = ''
  }
}))

test('Performer.stop(): stop() or destroy() from inside an onEnd is safe', withDom(async (t) => {
  for (const what of ['stop', 'destroy']) {
    const [rig, p] = show(t)
    const ends = []
    const told = (n) => (how) => { ends.push(`${n} ${how}`); p[what]() }
    p.react('correct', { size: 'big', onEnd: told('first') })
    p.react('tryAgain', { onEnd: told('queued') })
    p.playGesture('wave', { onEnd: told('wave') })
    p.react('correct', { size: 'big', onEnd: told('second') })
    p.react('tryAgain', { onEnd: told('third') })
    p.stop()
    t.advance(5000)
    // What is asked of a destroyed performer is not accepted, so it is never told.
    const later = what === 'stop' ? ['second interrupted', 'third dropped'] : []
    assert.deepEqual(ends.sort(), ['first interrupted', 'queued dropped', ...later, 'wave interrupted'], what)
    p.destroy()
    rig.destroy()
    t.host.innerHTML = ''
  }
}))

test('Performer: stop() and setFace() after destroy() call nothing', withDom(async (t) => {
  let called = 0
  const actor = {
    goal: null, setPoseSource() {}, refreshPose() { called++ }, apply() { called++ },
    playGesture() { called++ }, stopGesture() { called++ },
  }
  const p = new Performer(actor, { idle: false })
  p.destroy()
  called = 0
  p.stop()
  p.setFace({ emotion: 'happy' })
  assert.equal(called, 0)
  assert.equal(p.face.emotion, 'neutral')
}))

test('Performer.stop(): an actor without stopGesture() still works, and the request is told once', withDom(async () => {
  const ends = []
  let finish
  const actor = {
    goal: null, setPoseSource() {}, refreshPose() {}, apply() {},
    playGesture(_g, o) { finish = o.onEnd },
  }
  const p = new Performer(actor, { idle: false })
  p.playGesture('wave', { onEnd: (how) => ends.push(how) })
  p.tick(0.2, { spec: CHARACTERS.roozi, frame: { locomotion: 'idle', gesture: null, emotion: 'neutral', viseme: 'rest' }, reduced: false, has: () => true })
  assert.ok(finish, 'the gesture reached the actor')
  p.stop()
  finish('done')
  assert.deepEqual(ends, ['interrupted'])
}))

test('Performer.stop(): paused, the character is at rest with its own face at once', withDom(async (t) => {
  const [rig, p] = show(t)
  t.advance(300)
  const rest = t.host.querySelector('.rig-body').style.transform
  p.react('correct', { size: 'big' })
  t.advance(600)
  p.pause()
  assert.equal(rig.goal.emotion, 'excited')
  p.stop()
  assert.equal(rig.goal.emotion, 'neutral')
  assert.equal(p.paused, true)
  p.resume()
  t.advance(32)
  assert.equal(p.playing, null)
  assert.ok(rest !== undefined)
}))

test('Performer.stop(): ends a doze without an exit accent', withDom(async (t) => {
  const [rig, p] = show(t, { idle: { sleep: 1 } })
  t.advance(1500)
  assert.equal(p.dozingOff, true)
  p.stop()
  assert.equal(p.dozingOff, false)
  assert.equal(rig.goal.emotion, 'neutral')
}))

test('Performer.setFace(): applies now and is what comes back after a reaction', withDom(async (t) => {
  const [rig, p] = show(t)
  p.setFace({ emotion: 'proud', gaze: { x: 0.5, y: 0 } })
  assert.equal(rig.goal.emotion, 'proud')
  p.react('correct', { size: 'big' })
  assert.equal(rig.goal.emotion, 'excited')
  assert.equal(p.face.emotion, 'proud')
  assert.deepEqual(p.face.gaze, { x: 0.5, y: 0 })
  p.setFace({ emotion: 'love', yaw: 0.2 })
  assert.equal(rig.goal.emotion, 'love')
  assert.equal(p.face.emotion, 'love')
  assert.equal(p.face.yaw, 0.2)
  t.advance(6000)
  assert.equal(rig.goal.emotion, 'love')
  assert.deepEqual(rig.goal.gaze, { x: 0.5, y: 0 })
}))

test('Performer.setFace(): a name the library lacks is not kept for later', withDom(async (t) => {
  const [rig, p] = show(t)
  p.setFace({ emotion: 'proud' })
  p.setState('thinking')
  p.setFace({ emotion: 'nope', intensity: 0.5 })
  assert.equal(p.face.emotion, 'proud')
  p.setState('idle')
  assert.equal(rig.goal.emotion, 'proud')
  assert.equal(rig.goal.intensity, 0.5)
}))

test('Performer.face: its gaze is a copy', withDom(async (t) => {
  const [rig, p] = show(t)
  p.face.gaze.x = 1
  assert.equal(rig.goal.gaze.x, 0)
  assert.equal(p.face.gaze.x, 0)
}))
