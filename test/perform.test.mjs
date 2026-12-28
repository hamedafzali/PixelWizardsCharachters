import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ActorRig, Performer, CHARACTERS, STATES, FIDGETS, PERSONALITIES, reactionClip, sampleTrack,
} from '../dist/index.js'
import { ActorModel } from '../dist/three/index.js'
import { setupDom } from './helpers/dom.mjs'

const SLUGS = Object.keys(CHARACTERS)
const PROPS = ['x', 'y', 'rot', 'rotY', 'rotX', 'z', 'sx', 'sy']
const restOf = (p) => (p === 'sx' || p === 'sy' ? 1 : 0)

/** A performer on no renderer at all, ticked by hand. */
function bench(slug = 'roozi', opts = {}) {
  const spec = CHARACTERS[slug]
  const layers = spec.render({ emotion: { squint: 0, wide: 0, mouth: 'soft', brow: 'idle' }, intensity: 1 }).layers
  const applied = []
  const actor = {
    goal: { character: slug, emotion: 'proud', intensity: 0.4, gaze: { x: 0.1, y: 0.2 }, browRaise: 0.1 },
    setPoseSource() {},
    refreshPose() {},
    apply: (f) => applied.push(f),
    playGesture: (g, o) => actor.gestures.push([g, o]),
    gestures: [],
  }
  const show = new Performer(actor, { seed: 5, idle: false, ...opts })
  const ctx = { spec, has: (l) => !!layers[l], reduced: false, frame: { locomotion: 'idle', gesture: null, viseme: 'rest' } }
  const tick = (dt = 1 / 60) => show.tick(dt, ctx)
  const run = (seconds, each) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      const out = tick()
      each?.(out, t)
    }
    return tick(0)
  }
  return { show, ctx, tick, run, actor, applied }
}

const atRest = (poses, eps = 1e-6) =>
  Object.values(poses).every((p) => PROPS.every((k) => Math.abs((p[k] ?? restOf(k)) - restOf(k)) < eps))

/** The largest change of any property between two ticks. */
function jump(a, b) {
  let worst = 0
  for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) {
    for (const k of PROPS) {
      const d = Math.abs((b[t]?.[k] ?? restOf(k)) - (a[t]?.[k] ?? restOf(k)))
      // a scale step is worth far more than the same number of degrees
      worst = Math.max(worst, k === 'sx' || k === 'sy' ? d * 100 : d)
    }
  }
  return worst
}

/** Run, and report the worst single-frame step (about a 60Hz display). */
function smoothness(b, seconds, prev = b.tick(0)) {
  let worst = 0
  b.run(seconds, (out) => {
    worst = Math.max(worst, jump(prev, out))
    prev = out
  })
  return worst
}
// The fastest authored travel is a hop at roughly 6 units a frame.
const LIMIT = 12

const clips = () => [
  ...Object.values(STATES).flatMap((s) => [s.enter, s.exit]),
  ...SLUGS.flatMap((s) => ['small', 'medium', 'big'].map((z) => reactionClip('correct', z, PERSONALITIES[s]))),
  ...SLUGS.map((s) => reactionClip('tryAgain', 'medium', PERSONALITIES[s])),
  ...[...FIDGETS[1], ...FIDGETS[2]].map((f) => f.clip),
]

test('every loop meets itself: no jump between its end and its start', () => {
  for (const [name, s] of Object.entries(STATES)) {
    for (const [ch, keys] of Object.entries(s.loop.ch)) {
      const flat = keys.map((k) => ({ ...k, rot: k.rot ?? k.up ?? k.droop }))
      const gap = jump({ t: sampleTrack(flat, 1 - 1e-6, true) }, { t: sampleTrack(flat, 0, true) })
      assert.ok(gap < 0.01, `${name}.${ch} jumps ${gap}`)
    }
  }
})

test('every one-shot begins and ends at rest, with its keys in order', () => {
  for (const clip of clips()) {
    for (const [ch, keys] of Object.entries(clip.ch)) {
      keys.forEach((k, i) => assert.ok(k.at >= 0 && k.at <= 1 && (i === 0 || k.at > keys[i - 1].at), `${ch} key order`))
      const flat = keys.map((k) => ({ ...k, rot: k.rot ?? k.up ?? k.droop }))
      assert.ok(atRest({ t: sampleTrack(flat, 0, false) }), `${ch} starts off rest`)
      assert.ok(atRest({ t: sampleTrack(flat, 1, false) }), `${ch} ends off rest`)
    }
  }
})

test('a running loop never steps, over two periods, for all ten characters', () => {
  for (const slug of SLUGS) {
    for (const name of Object.keys(STATES)) {
      const b = bench(slug)
      b.show.setState(name)
      b.run(2)
      const worst = smoothness(b, STATES[name].loop.dur * PERSONALITIES[slug].tempo * 2)
      assert.ok(worst < LIMIT, `${slug} ${name}: ${worst}`)
    }
  }
})

test('entering and exiting a state is continuous and ends at rest', () => {
  for (const slug of SLUGS) {
    for (const name of Object.keys(STATES)) {
      const b = bench(slug)
      b.show.setState(name)
      let worst = smoothness(b, 2.6, {})
      b.show.setState('idle')
      worst = Math.max(worst, smoothness(b, 3))
      assert.ok(worst < LIMIT, `${slug} ${name}: ${worst}`)
      assert.ok(atRest(b.tick()), `${slug} ${name} does not return to rest`)
    }
  }
})

test('every character can play every reaction and come back to rest', () => {
  for (const slug of SLUGS) {
    for (const [name, size] of [['correct', 'small'], ['correct', 'medium'], ['correct', 'big'], ['tryAgain', 'medium']]) {
      const b = bench(slug)
      let how
      b.show.react(name, { size, onEnd: (h) => (how = h) })
      let moved = false
      let prev = {}
      b.run(3.5, (out) => {
        moved ||= !atRest(out, 0.5)
        assert.ok(jump(prev, out) < LIMIT, `${slug} ${name} ${size} steps`)
        for (const p of Object.values(out)) assert.ok(Object.values(p).every(Number.isFinite))
        prev = out
      })
      assert.ok(moved, `${slug} ${name} ${size} does nothing`)
      assert.equal(how, 'done')
      assert.ok(atRest(b.tick()))
    }
  }
})

test('different feedback interrupts, without a jump', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', { size: 'medium', onEnd: (h) => ends.push(['correct', h]) })
  let prev = b.run(0.45)
  b.show.react('tryAgain', { onEnd: (h) => ends.push(['tryAgain', h]) })
  assert.deepEqual(ends, [['correct', 'interrupted']])
  assert.equal(b.show.playing, 'tryAgain.medium')
  assert.ok(smoothness(b, 3, prev) < LIMIT)
  assert.deepEqual(ends.at(-1), ['tryAgain', 'done'])
})

test('a big celebration is left to finish; a smaller answer waits for it', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', { size: 'big' })
  b.run(0.3)
  b.show.react('tryAgain', { onEnd: (h) => ends.push(['first', h]) })
  b.show.react('correct', { size: 'small', onEnd: (h) => ends.push(['second', h]) })
  assert.equal(b.show.playing, 'correct.big')
  assert.deepEqual(ends, [['first', 'dropped']], 'the queue holds one, the newest')
  b.run(2)
  assert.equal(b.show.playing, 'correct.small')
  b.run(2)
  assert.deepEqual(ends.at(-1), ['second', 'done'])
})

test('hammering one reaction does not restart it', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', { onEnd: (h) => ends.push(h) })
  for (let i = 0; i < 5; i++) {
    b.run(0.08)
    b.show.react('correct', { onEnd: (h) => ends.push(h) })
  }
  assert.deepEqual(ends, Array(5).fill('dropped'))
})

test('a state plays on under a reaction and is back afterwards', () => {
  const b = bench()
  b.show.setState('listening')
  b.run(1.5)
  const before = b.tick(0)
  b.show.react('correct', { size: 'medium' })
  assert.ok(smoothness(b, 2.5, before) < LIMIT)
  assert.equal(b.show.state, 'listening')
  assert.ok(Math.abs(b.tick(0).head.rot) > 5, 'still cocking its head')
})

test('a library gesture gets the stage: the loop steps out, then back', () => {
  const b = bench()
  b.show.setState('speaking')
  b.run(1)
  let done
  b.show.playGesture('wave', { onEnd: (h) => (done = h) })
  b.run(0.3)
  assert.equal(b.actor.gestures.length, 1)
  assert.ok(atRest(b.tick(0)), 'the performance has let go of every layer')
  b.actor.gestures[0][1].onEnd('done')
  assert.equal(done, 'done')
  b.run(0.5)
  assert.ok(!atRest(b.tick(0)))
})

test('pause freezes every loop and reaction where it is', () => {
  const b = bench()
  b.show.setState('thinking')
  b.run(1)
  b.show.react('correct')
  b.run(0.4)
  b.show.pause()
  const held = b.tick()
  b.run(3)
  assert.deepEqual(b.tick(), held)
  assert.equal(b.show.playing, 'correct.medium')
  b.show.resume()
  b.run(2)
  assert.equal(b.show.playing, null)
})

test('the app face is borrowed and handed back', () => {
  const b = bench()
  b.show.setState('thinking')
  assert.equal(b.applied.at(-1).emotion, 'thinking')
  b.show.react('correct')
  assert.equal(b.applied.at(-1).emotion, 'happy')
  b.run(2)
  assert.equal(b.applied.at(-1).emotion, 'thinking')
  b.show.setState('idle')
  assert.deepEqual(b.applied.at(-1), { emotion: 'proud', intensity: 0.4, gaze: { x: 0.1, y: 0.2 }, browRaise: 0.1 })
})

test('face: false leaves the face alone', () => {
  const b = bench('roozi', { face: false })
  b.show.setState('thinking')
  b.show.react('correct')
  b.run(2)
  assert.equal(b.applied.length, 0)
})

const idleLog = (seed, seconds = 80, slug = 'roozi') => {
  const b = bench(slug, { seed, idle: {} })
  const log = []
  let last = null
  b.run(seconds, (_o, t) => {
    const now = b.show.playing
    if (now && now !== last) log.push([now, Math.round(t * 10) / 10])
    last = now
  })
  return { log, b }
}

test('idle variety: seeded, escalating, then dozing, and woken by anything', () => {
  const a = idleLog(9)
  assert.deepEqual(a.log, idleLog(9).log)
  assert.notDeepEqual(a.log, idleLog(10).log)
  const second = new Set(FIDGETS[2].map((f) => f.name))
  assert.ok(a.log.every(([n, t]) => t >= 15 || !second.has(n)), 'no big fidget early')
  assert.ok(a.log.some(([n]) => second.has(n)), 'big ones later')
  assert.ok(a.log.every(([n], i) => i === 0 || n !== a.log[i - 1][0]), 'never twice running')
  assert.ok(a.b.show.dozingOff)
  a.b.show.wake()
  assert.ok(!a.b.show.dozingOff)
  a.b.run(2)
  assert.ok(atRest(a.b.tick(0)))
})

test('idle stays quiet while a state, a walk or speech is going on', () => {
  const b = bench('roozi', { idle: {} })
  b.show.setState('waiting')
  b.run(30, () => assert.equal(b.show.playing, null))
  b.show.setState('idle')
  b.ctx.frame.viseme = 'A'
  b.run(30, () => assert.equal(b.show.playing, null))
  b.ctx.frame.viseme = 'rest'
  b.ctx.frame.locomotion = 'walk'
  b.run(30, () => assert.equal(b.show.playing, null))
})

test('a body without the part is not offered its fidget', () => {
  const names = new Set(idleLog(2, 44, 'charkhi').log.map(([n]) => n))
  assert.ok(!names.has('tailSwish'))
})

test('reduced motion: a held pose that never moves, and no idle fidgets', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const slug of SLUGS) {
    const b = bench(slug, { idle: {} })
    b.ctx.reduced = true
    b.run(30, (out) => assert.ok(atRest(out), 'idle must be still'))
    for (const name of Object.keys(STATES)) {
      b.show.setState(name)
      const first = b.tick(0)
      b.run(3, (out) => assert.deepEqual(out, first, `${slug} ${name} moved`))
      assert.ok(!atRest(first, 0.5), `${slug} ${name} says nothing when still`)
    }
    b.show.setState('idle')
    assert.ok(atRest(b.tick(0)))
    let how
    b.show.react('correct', { size: 'big', onEnd: (h) => (how = h) })
    const held = b.tick()
    b.run(1, (out) => assert.deepEqual(out, held))
    assert.ok((held.body?.y ?? 0) === 0, 'no hanging in mid-air')
    t.mock.timers.tick(5000)
    assert.equal(how, 'done')
    assert.ok(atRest(b.tick(0)))
  }
})

test('on the 2D rig: poses land on the layers and leave without a trace', () => {
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.roozi, { blink: false, micro: { amount: 0 }, reducedMotion: false }).mount(dom.host)
    dom.advance(200)
    const transforms = () => [...dom.host.querySelectorAll('svg [style]')].map((e) => e.style.transform)
    const head = () => dom.host.querySelector('.lyr-head').style.transform
    const show = new Performer(rig, { idle: false })
    const before = head()
    show.setState('listening')
    dom.advance(1500)
    assert.notEqual(head(), before)
    show.destroy()
    dom.advance(3000)
    assert.equal(dom.host.querySelector('svg').style.overflow, '')
    assert.ok(transforms().every((s) => !/NaN/.test(s)))
    rig.destroy()
  } finally {
    dom.restore()
  }
})

test('on the 2D rig under reduced motion the state shows at once', () => {
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.robo, { blink: false, reducedMotion: true }).mount(dom.host)
    const show = new Performer(rig)
    const head = () => dom.host.querySelector('.lyr-head').style.transform
    const before = head()
    show.setState('thinking')
    const held = head()
    assert.notEqual(held, before)
    dom.advance(2000)
    assert.equal(head(), held)
    show.destroy()
    rig.destroy()
  } finally {
    dom.restore()
  }
})

test('on the 3D model: every state and reaction, then back to where an untouched one stands', () => {
  for (const slug of SLUGS) {
    const make = () => new ActorModel(CHARACTERS[slug], { random: () => 0.5, blink: false, micro: { amount: 0 }, motion: { attention: { blinkThreshold: 9 } } })
    const [model, control] = [make(), make()]
    const show = new Performer(model, { idle: false })
    const run = (seconds) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        model.tick(1 / 60)
        control.tick(1 / 60)
      }
    }
    for (const name of Object.keys(STATES)) {
      show.setState(name)
      run(1.2)
    }
    show.react('correct', { size: 'big' })
    run(3)
    show.react('tryAgain')
    run(3)
    show.setState('idle')
    run(6)
    for (const [name, joint] of model.parts.joints) {
      const other = control.parts.joints.get(name)
      for (const axis of ['x', 'y', 'z']) {
        assert.ok(Math.abs(joint.node.position[axis] - other.node.position[axis]) < 0.2, `${slug} ${name} position ${axis}`)
        assert.ok(Math.abs(joint.node.rotation[axis] - other.node.rotation[axis]) < 0.02, `${slug} ${name} rotation ${axis}`)
      }
    }
    show.destroy()
    model.dispose?.()
    control.dispose?.()
  }
})

// ── pause and blink ─────────────────────────────────────────────────────────

const shut = (dom) => dom.host.querySelector('.blinkLid').classList.contains('shut')
/** Everything on the art a frozen character must hold still. */
const picture = (dom) => dom.host.querySelector('svg').outerHTML

/** The times, in ticks, at which `isShut` turns on over `seconds`. */
function blinkTimes(seconds, step, isShut) {
  const times = []
  let was = false
  for (let i = 0; i < seconds * 60; i++) {
    step()
    const now = isShut()
    if (now && !was) times.push(i)
    was = now
  }
  return times
}

test('pause on the 2D rig freezes idle, blinks, gestures and speech', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.roozi, { blink: true, reducedMotion: false }).mount(dom.host)
    const show = new Performer(rig, { seed: 4, idle: { first: 1 } })
    const pass = (ms) => {
      for (let t0 = 0; t0 < ms; t0 += 16) {
        dom.advance(16)
        t.mock.timers.tick(16)
      }
    }
    pass(500)
    show.setState('speaking')
    rig.speak('hello there, how are you today my friend')
    pass(400)
    let ended
    show.react('correct', { size: 'big', onEnd: (h) => (ended = h) })
    pass(500)
    show.pause()
    assert.ok(rig.paused)
    const held = picture(dom)
    pass(20000)
    assert.equal(picture(dom), held)
    assert.equal(ended, undefined)
    show.resume()
    assert.ok(!rig.paused)
    pass(4000)
    assert.notEqual(picture(dom), held)
    assert.equal(ended, 'done')
    show.destroy()
    rig.destroy()
  } finally {
    dom.restore()
  }
})

test('pause without a performer holds a library gesture and lets it finish later', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.roozi, { blink: true, reducedMotion: false }).mount(dom.host)
    dom.advance(100)
    let ended
    rig.playGesture('wave', { onEnd: (h) => (ended = h) })
    dom.advance(200)
    rig.pause()
    const held = picture(dom)
    dom.advance(10000)
    t.mock.timers.tick(10000)
    assert.equal(picture(dom), held)
    assert.equal(ended, undefined)
    rig.resume()
    dom.advance(100)
    assert.equal(ended, undefined, 'the gap is not counted against the gesture')
    dom.advance(8000)
    t.mock.timers.tick(8000)
    assert.equal(ended, 'done')
    rig.destroy()
  } finally {
    dom.restore()
  }
})

test('pause on the 3D model freezes loops, blinks and the clock', () => {
  const m = new ActorModel(CHARACTERS.roozi, { micro: { amount: 0 } })
  const show = new Performer(m, { seed: 3, idle: false })
  show.setState('waiting')
  const run = (s) => { for (let t = 0; t < s; t += 1 / 60) m.tick(1 / 60) }
  const snapshot = () => {
    const out = []
    m.object.traverse((n) => out.push(...n.position.toArray(), n.rotation.x, n.rotation.y, n.rotation.z, ...n.scale.toArray(), +n.visible))
    return out
  }
  run(1.3)
  show.pause()
  assert.ok(m.paused)
  const held = snapshot()
  run(8)
  assert.deepEqual(snapshot(), held)
  show.resume()
  run(0.5)
  assert.notDeepEqual(snapshot(), held)
  m.dispose()
})

test('the performer blinks 2D and 3D at the same moments', () => {
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.roozi, { blink: true, micro: { amount: 0 }, reducedMotion: false }).mount(dom.host)
    const flat = new Performer(rig, { seed: 11, idle: false })
    const two = blinkTimes(40, () => dom.advance(1000 / 60), () => shut(dom))
    const model = new ActorModel(CHARACTERS.roozi, { blink: true, micro: { amount: 0 }, reducedMotion: false })
    const solid = new Performer(model, { seed: 11, idle: false })
    const three = blinkTimes(40, () => model.tick(1 / 60), () => solid.eyesShut)
    assert.ok(two.length > 4, `only ${two.length} blinks`)
    assert.equal(two.length, three.length)
    two.forEach((at, i) => assert.ok(Math.abs(at - three[i]) <= 2, `blink ${i}: ${at} and ${three[i]}`))
    flat.destroy()
    solid.destroy()
    rig.destroy()
    model.dispose?.()
  } finally {
    dom.restore()
  }
})

test('sleeping closes the eyes and keeps them closed, with or without blinking', () => {
  for (const slug of SLUGS) {
    const b = bench(slug)
    b.show.setState('sleeping')
    b.run(2)
    b.run(3, () => assert.ok(b.show.eyesShut, slug))
    b.show.setState('idle')
    b.run(2)
    assert.ok(!b.show.eyesShut, `${slug} never wakes`)
  }
})

test('on the 2D rig sleeping shows closed eyes, and waking opens them', () => {
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.boomi, { blink: false, micro: { amount: 0 }, reducedMotion: false }).mount(dom.host)
    const show = new Performer(rig, { idle: false })
    show.setState('sleeping')
    dom.advance(3000)
    assert.ok(shut(dom))
    assert.equal(dom.host.querySelectorAll('.blinkLine.shut').length, 2)
    show.destroy()
    assert.ok(!shut(dom))
    rig.destroy()
  } finally {
    dom.restore()
  }
})

test('try-again never looks sad or startled', () => {
  for (const slug of SLUGS) {
    const b = bench(slug)
    b.show.react('tryAgain')
    b.run(3)
    const faces = b.applied.map((f) => f.emotion)
    assert.ok(faces.includes('encouraging'), `${slug}: ${faces}`)
    assert.ok(faces.every((e) => !['sad', 'worried', 'angry', 'surprised'].includes(e)), `${slug}: ${faces}`)
  }
})

test('a talking 3D face uses the drawn mouth the SVG rig draws, not the model primitive', () => {
  for (const slug of ['roozi', 'robo', 'boomi']) {
    const m = new ActorModel(CHARACTERS[slug], { random: () => 0.5, blink: false, micro: { amount: 0 } })
    const { mouth } = m.parts.face
    const primitives = () => mouth.beak ? mouth.beak.upper.visible || mouth.beak.lower.visible : mouth.open.visible || mouth.smile.visible || mouth.press.visible
    m.apply({ emotion: 'neutral' })
    // A character with full mouths (roozi) shows the drawn mouth at rest as well.
    // A solid beak needs the sculpted head, which only ThreeActor builds.
    assert.equal(primitives(), CHARACTERS[slug].mouths !== 'full', `${slug}: the mouth at rest`)
    m.speak('salam')
    assert.ok(!primitives(), `${slug}: speak()`)
    m.dispose()

    const posed = new ActorModel(CHARACTERS[slug], { random: () => 0.5, blink: false, micro: { amount: 0 } })
    const show = new Performer(posed, { seed: 1, idle: false })
    show.setState('speaking')
    posed.apply({ viseme: 'aa' })
    posed.tick(1 / 60)
    assert.ok(!posed.parts.face.mouth.open.visible, `${slug}: visemes under a performer`)
    show.destroy()
    posed.dispose()
  }
})

test('under a performer a change of emotion eases the posture in and leaves the mood animation off', async () => {
  const model = new ActorModel(CHARACTERS.robo, { random: () => 0.5, blink: false, micro: { amount: 0 } })
  const quiet = { tick: () => ({}), eyesShut: false }
  model.setPoseSource(quiet)
  model.tick(1 / 60)
  const arm = () => model.contrib.get('farArm')?.get('posture')?.rot ?? 0
  const before = arm()
  model.apply({ emotion: 'excited' })
  assert.deepEqual(model.contrib.get('mood')?.get('mood') ?? {}, {}, 'no mood cycle under a performer')
  assert.equal(arm(), before, 'nothing moves until the clock does')
  model.tick(1 / 60)
  const first = Math.abs(arm() - before)
  for (let i = 0; i < 60; i++) model.tick(1 / 60)
  const whole = Math.abs(arm() - before)
  assert.ok(whole > 8, `the posture still arrives: ${whole}`)
  assert.ok(first < whole / 4, `one frame moved ${first} of ${whole}`)
  model.setPoseSource(null)
  model.dispose()

  const env = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.robo, { blink: false, reducedMotion: false }).mount(env.host)
    const mood = () => env.host.querySelector('.rig-mood').style.animation ?? ''
    rig.apply({ emotion: 'excited' })
    rig.finish()
    assert.ok(mood(), 'a bare rig keeps its mood animation')
    rig.setPoseSource(quiet)
    assert.ok(!mood(), 'a performed one does not')
    rig.setPoseSource(null)
    assert.ok(mood(), 'and gets it back')
    rig.destroy()
  } finally {
    env.restore()
  }
})

// ── pause and the speech track ──────────────────────────────────────────────

const WORD = [{ t: 0, viseme: 'aa' }, { t: 0.4, viseme: 'mbp' }, { t: 0.8, viseme: 'u' }, { t: 1.2, viseme: 'l' }]

/** A speaking actor of either kind, its clock in our hands. */
function speaker(kind) {
  if (kind === '3d') {
    const m = new ActorModel(CHARACTERS.roozi, { blink: false, micro: { amount: 0 } })
    return {
      actor: m,
      pass: (s) => { for (let t = 0; t < s - 1e-9; t += 0.02) m.tick(0.02) },
      done: () => m.dispose(),
    }
  }
  const dom = setupDom({ frameMs: 20 })
  const rig = new ActorRig(CHARACTERS.roozi, { blink: false, reducedMotion: false }).mount(dom.host)
  return { actor: rig, pass: (s) => dom.advance(Math.round(s * 1000)), done: () => { rig.destroy(); dom.restore() } }
}

const settled = () => new Promise((r) => setImmediate(r))

for (const kind of ['2d', '3d']) {
  test(`${kind}: pause holds the speech and resume carries on from the same place`, async () => {
    const b = speaker(kind)
    try {
      const ends = []
      const handle = b.actor.speak(WORD, { duration: 1.6, onEnd: (h) => ends.push(h) })
      b.pass(0.5)
      assert.equal(b.actor.goal.viseme, 'mbp')
      b.actor.pause()
      b.pass(30)
      assert.equal(b.actor.goal.viseme, 'mbp')
      assert.deepEqual(ends, [])
      b.actor.resume()
      // 0.5 s were spoken, so the next shape is 0.3 s away
      b.pass(0.22)
      assert.equal(b.actor.goal.viseme, 'mbp')
      b.pass(0.16)
      assert.equal(b.actor.goal.viseme, 'u')
      b.pass(1)
      assert.equal(await handle.done, 'done')
      assert.deepEqual(ends, ['done'])
      assert.equal(b.actor.goal.viseme, 'rest')
    } finally {
      b.done()
    }
  })

  test(`${kind}: stop, a new speak and a second pause while paused`, async () => {
    const b = speaker(kind)
    try {
      const ends = []
      const first = b.actor.speak(WORD, { duration: 1.6, onEnd: (h) => ends.push(['first', h]) })
      b.pass(0.1)
      b.actor.pause()
      b.actor.pause()
      first.stop()
      await settled()
      assert.deepEqual(ends, [['first', 'stopped']])
      assert.equal(b.actor.goal.viseme, 'rest', 'stop shuts the mouth, paused or not')

      b.actor.speak(WORD, { duration: 1.6, onEnd: (h) => ends.push(['second', h]) })
      assert.equal(b.actor.goal.viseme, 'aa', 'the first shape shows')
      b.pass(10)
      assert.equal(b.actor.goal.viseme, 'aa', 'and waits')
      b.actor.speak([{ t: 0, viseme: 'u' }, { t: 0.3, viseme: 'l' }], { duration: 0.6, onEnd: (h) => ends.push(['third', h]) })
      assert.deepEqual(ends.at(-1), ['second', 'interrupted'])
      assert.equal(b.actor.goal.viseme, 'u')
      b.pass(5)
      assert.equal(ends.length, 2)
      b.actor.resume()
      b.pass(1)
      assert.deepEqual(ends.at(-1), ['third', 'done'])
      assert.equal(ends.length, 3)
    } finally {
      b.done()
    }
  })

  test(`${kind}: audio that ends during a pause is reported on resume`, () => {
    const b = speaker(kind)
    try {
      const heard = {}
      const audio = {
        currentTime: 0.1,
        addEventListener: (type, fn) => (heard[type] = fn),
        removeEventListener() {},
      }
      const ends = []
      b.actor.speak(WORD, { audio, onEnd: (h) => ends.push(h) })
      b.pass(0.1)
      b.actor.pause()
      audio.currentTime = 0.9
      heard.ended()
      b.pass(3)
      assert.equal(b.actor.goal.viseme, 'aa')
      assert.deepEqual(ends, [])
      b.actor.resume()
      assert.deepEqual(ends, ['done'])
      assert.equal(b.actor.goal.viseme, 'rest')
    } finally {
      b.done()
    }
  })
}

test('destroy during a pause ends the speech once, and a rig mounted again is running', () => {
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.roozi, { blink: false, reducedMotion: false }).mount(dom.host)
    const ends = []
    rig.speak('salam salam', { onEnd: (h) => ends.push(h) })
    rig.pause()
    rig.destroy()
    assert.deepEqual(ends, ['stopped'])
    rig.resume()
    rig.mount(dom.host)
    assert.ok(!rig.paused)
    assert.equal(rig.goal.viseme, 'rest')
    assert.deepEqual(ends, ['stopped'])
    rig.destroy()
  } finally {
    dom.restore()
  }
})

test('a gesture paused, redrawn or started while paused reports its end once', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.roozi, { blink: false, reducedMotion: false }).mount(dom.host)
    const pass = (ms) => { dom.advance(ms); t.mock.timers.tick(ms) }
    const ends = []
    pass(100)
    rig.playGesture('wave', { onEnd: (h) => ends.push(['wave', h]) })
    pass(200)
    rig.pause()
    rig.apply({ emotion: 'sad', facing: 'left' })
    pass(10000)
    const delay = () => [...dom.host.querySelectorAll('g')].find((g) => g.style.animation.includes('caG_wave'))?.style.animationDelay
    assert.equal(delay(), '-0.2s', 'redrawn where it stood, not where the clock is')
    assert.deepEqual(ends, [])
    rig.playGesture('nod', { onEnd: (h) => ends.push(['nod', h]) })
    pass(10000)
    assert.deepEqual(ends, [])
    rig.resume()
    pass(10000)
    assert.deepEqual(ends.map(([g]) => g).sort(), ['nod', 'wave'])
    rig.destroy()
  } finally {
    dom.restore()
  }
})

test('finish() under a paused performer still lands the posture', () => {
  const quiet = { tick: () => ({}), eyesShut: false }
  const a = new ActorModel(CHARACTERS.robo, { blink: false, micro: { amount: 0 } })
  const b = new ActorModel(CHARACTERS.robo, { blink: false, micro: { amount: 0 } })
  a.apply({ emotion: 'excited' })
  a.finish()
  b.setPoseSource(quiet)
  b.pause()
  b.apply({ emotion: 'excited' })
  b.finish()
  const arm = (m) => m.contrib.get('farArm').get('posture').rot
  assert.equal(arm(b), arm(a))
  a.dispose()
  b.dispose()
})

test('destroy() reports what it cut once, and a chain started from there ends', async () => {
  const { Performer } = await import('../dist/index.js')
  const calls = []
  const actor = { goal: null, setPoseSource() {}, refreshPose() {}, apply() {}, playGesture() {} }
  const show = new Performer(actor, { idle: false, face: false })
  const chain = (name) => (how) => {
    calls.push([name, how])
    show.react('correct', { onEnd: chain('again') })
    show.playGesture('wave', { onEnd: chain('again') })
  }
  show.react('correct', { size: 'big', onEnd: chain('playing') })
  show.react('correct', { size: 'small', onEnd: chain('queued') })
  show.destroy()
  show.destroy()
  assert.deepEqual(calls, [['playing', 'interrupted'], ['queued', 'dropped']])

  calls.length = 0
  const next = new Performer(actor, { idle: false, face: false })
  next.playGesture('wave', { onEnd: (how) => calls.push(['waiting', how]) })
  next.destroy()
  assert.deepEqual(calls, [['waiting', 'interrupted']])
})
