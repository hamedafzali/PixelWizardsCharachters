// Regressions for the callback, lifecycle and input faults found in Performer.
import test from 'node:test'
import assert from 'node:assert/strict'
import { setupDom } from './helpers/dom.mjs'
import { ActorRig, CHARACTERS, Performer, seeded } from '../dist/index.js'

/** A renderer that draws nothing: enough to drive a Performer by hand. */
function bench(opts = {}, hooks = {}) {
  const spec = CHARACTERS.roozi
  const layers = spec.render({ emotion: { squint: 0, wide: 0, mouth: 'soft', brow: 'idle' }, intensity: 1 }).layers
  const running = new Map()
  const actor = {
    goal: { character: 'roozi', emotion: 'neutral', intensity: 0.5, gaze: { x: 0, y: 0 }, browRaise: 0 },
    source: null,
    played: [],
    resumed: 0,
    setPoseSource(s) { this.source = s },
    refreshPose() { this.source?.tick(0, ctx) },
    apply(f) { Object.assign(this.goal, f); hooks.apply?.() },
    playGesture(g, o = {}) {
      this.played.push(g)
      const before = running.get(g)
      running.set(g, o.onEnd)
      before?.('interrupted')
    },
    pause() {},
    resume() { this.resumed++ },
  }
  const ctx = {
    spec, has: (l) => !!layers[l], reduced: false, blink: true,
    frame: { emotion: 'neutral', intensity: 0.5, locomotion: 'idle', gesture: null, viseme: 'rest' },
  }
  const show = new Performer(actor, { seed: 5, idle: false, ...opts })
  const run = (seconds, on = show) => { for (let t = 0; t < seconds; t += 1 / 30) on.tick(1 / 30, ctx) }
  const finishGestures = () => {
    for (const [g, onEnd] of [...running]) {
      running.delete(g)
      onEnd?.('done')
    }
  }
  return { show, actor, ctx, run, finishGestures }
}

/** Collect what would have been an uncaught error. */
function catchReports(t) {
  const before = globalThis.reportError
  const seen = []
  globalThis.reportError = (e) => seen.push(e)
  t.after(() => { globalThis.reportError = before })
  return seen
}

/** setTimeout and performance.now on one hand-driven clock. */
function fakeClock(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let now = 0
  t.mock.method(performance, 'now', () => now)
  return (ms) => {
    for (let left = ms; left > 0; left -= 10) {
      now += Math.min(10, left)
      t.mock.timers.tick(Math.min(10, left))
    }
  }
}

const liveReactions = (show) => show.layers.filter((l) => l.kind === 'react' && !l.out).length

test('a callback that throws is reported, and the rest still run', (t) => {
  const errors = catchReports(t)
  const b = bench()
  const ends = []
  b.show.react('correct', { size: 'small', onEnd: () => { throw new Error('app bug') } })
  assert.doesNotThrow(() => b.run(4))
  b.show.react('correct', { size: 'small', onEnd: (h) => ends.push(h) })
  b.run(4)
  assert.deepEqual(errors.map((e) => e.message), ['app bug'])
  assert.deepEqual(ends, ['done'])
})

test('an onFrame-style callback that throws from apply() leaves the performer whole', (t) => {
  const errors = catchReports(t)
  let broken = true
  const b = bench({}, { apply: () => { if (broken) throw new Error('frame') } })
  const ends = []
  b.show.react('correct', { size: 'small', onEnd: (h) => ends.push(h) })
  broken = false
  b.run(4)
  assert.ok(errors.length >= 1)
  assert.deepEqual(ends, ['done'])
})

test('onEnd may start another gesture while one is replacing it', () => {
  const b = bench()
  const ends = []
  b.show.playGesture('shrug', {
    onEnd: (h) => { ends.push(`a:${h}`); b.show.playGesture('clap', { onEnd: (x) => ends.push(`inner:${x}`) }) },
  })
  b.run(0.5)
  b.show.playGesture('wave', { onEnd: (h) => ends.push(`b:${h}`) })
  b.run(0.5)
  b.finishGestures()
  assert.deepEqual(ends, ['a:interrupted', 'b:interrupted', 'inner:done'])
  assert.deepEqual(b.actor.played, ['shrug', 'clap'])
})

test('a queued reaction dropped from the queue may ask for another', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', { size: 'big', onEnd: (h) => ends.push(`big:${h}`) })
  b.run(0.2)
  b.show.react('tryAgain', {
    onEnd: (h) => {
      ends.push(`q1:${h}`)
      b.show.react('correct', { size: 'small', onEnd: (x) => ends.push(`inner:${x}`) })
    },
  })
  b.show.react('tryAgain', { onEnd: (h) => ends.push(`q2:${h}`) })
  b.run(20)
  assert.deepEqual(ends, ['q1:dropped', 'q2:dropped', 'big:done', 'inner:done'])
})

test('a callback that keeps asking again neither overflows nor hangs', (t) => {
  const advance = fakeClock(t)
  const b = bench()
  let calls = 0
  b.show.react('correct', { size: 'big' })
  const again = () => { if (++calls < 1000) b.show.react('tryAgain', { onEnd: again }) }
  b.show.react('tryAgain', { onEnd: again })
  b.show.react('tryAgain', { onEnd: again })
  assert.ok(calls <= 101, `${calls} calls before yielding`)
  advance(200)
  assert.ok(calls > 101)
})

test('a name the performer does not have changes nothing and is reported', () => {
  const issues = []
  const ends = []
  const b = bench({ onInvalidFrame: (i) => issues.push([i.channel, i.value, i.kept]) })
  b.show.setState('listening')
  for (const bad of ['happy', 'toString', 'constructor', undefined]) b.show.setState(bad)
  assert.equal(b.show.state, 'listening')
  b.run(1)
  b.show.react('wrong', { onEnd: (h) => ends.push(h) })
  assert.equal(b.show.playing, null)
  b.show.react('correct', { size: 'huge' })
  assert.equal(b.show.playing, 'correct.medium')
  b.run(10)
  b.show.setState('thinking')
  assert.equal(b.show.state, 'thinking')
  assert.deepEqual(ends, ['dropped'])
  assert.deepEqual(issues.map((i) => i[0]), ['state', 'state', 'state', 'state', 'reaction', 'size'])
  assert.deepEqual(issues[1], ['state', 'toString', 'listening'])
})

test('a gesture the library does not have does not cut a reaction short', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', { onEnd: (h) => ends.push(h) })
  b.show.playGesture('nope')
  b.run(10)
  assert.deepEqual(ends, ['done'])
})

test('playGesture drops a queued reaction and says so', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', { size: 'big', onEnd: (h) => ends.push(`a:${h}`) })
  b.run(0.2)
  b.show.react('correct', { size: 'small', onEnd: (h) => ends.push(`queued:${h}`) })
  b.show.playGesture('wave')
  b.run(10)
  assert.deepEqual(ends, ['a:interrupted', 'queued:dropped'])
})

test('a reaction that replaces another drops what waited behind the old one', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', { size: 'small', onEnd: (h) => ends.push(`a:${h}`) })
  b.run(0.75)
  b.show.react('correct', { size: 'small', onEnd: (h) => ends.push(`queued:${h}`) })
  b.show.react('correct', { size: 'big', onEnd: (h) => ends.push(`big:${h}`) })
  b.run(20)
  assert.deepEqual(ends, ['a:interrupted', 'queued:dropped', 'big:done'])
})

for (const when of ['on', 'on and off again']) {
  test(`reduced motion switched ${when} mid-reaction still ends it once`, (t) => {
    const advance = fakeClock(t)
    const b = bench()
    const ends = []
    b.show.react('correct', { size: 'big', onEnd: (h) => ends.push(h) })
    b.run(0.3)
    b.ctx.reduced = true
    b.run(1 / 30)
    if (when === 'on') advance(10000)
    else {
      advance(500)
      b.ctx.reduced = false
      b.run(10)
      advance(10000)
    }
    assert.deepEqual(ends, ['done'])
    assert.equal(b.actor.goal.emotion, 'neutral')
    assert.equal(b.show.playing, null)
  })
}

test('pause and resume under reduced motion keep the time already held', (t) => {
  const advance = fakeClock(t)
  const b = bench()
  b.ctx.reduced = true
  b.run(1 / 30)
  const ends = []
  b.show.react('correct', { size: 'small', onEnd: (h) => ends.push(h) })
  const held = b.show.layers.find((l) => l.kind === 'react').clip.dur * 1000
  for (let i = 0; i < 3; i++) {
    advance(held / 4)
    b.show.pause()
    advance(5000)
    b.show.resume()
  }
  assert.deepEqual(ends, [])
  advance(held / 4 + 20)
  assert.deepEqual(ends, ['done'])
})

test('destroy() inside onEnd("done") does not report the reaction twice', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', { size: 'small', onEnd: (h) => { ends.push(h); b.show.destroy() } })
  b.run(10)
  assert.deepEqual(ends, ['done'])
})

test('react() inside onEnd("interrupted") leaves one reaction running', () => {
  const b = bench()
  const ends = []
  b.show.react('correct', {
    size: 'small',
    onEnd: (h) => { ends.push(`a:${h}`); b.show.react('tryAgain', { onEnd: (x) => ends.push(`inner:${x}`) }) },
  })
  b.run(0.2)
  b.show.react('correct', { size: 'big', onEnd: (h) => ends.push(`big:${h}`) })
  assert.equal(liveReactions(b.show), 1)
  b.run(20)
  assert.deepEqual(ends, ['a:interrupted', 'big:done', 'inner:done'])
})

test('destroying an old performer leaves the new one attached, with the app face to restore', () => {
  const b = bench()
  b.actor.apply({ emotion: 'proud' })
  b.show.react('correct', { size: 'big' })
  const two = new Performer(b.actor, { seed: 1, idle: false })
  two.react('correct', { size: 'medium' })
  b.show.destroy()
  assert.equal(b.actor.source, two)
  assert.equal(b.actor.goal.emotion, 'happy')
  b.run(10, two)
  assert.equal(b.actor.goal.emotion, 'proud')
  two.destroy()
  assert.equal(b.actor.source, null)
})

for (const [what, act] of [
  ['speech', (b) => { b.ctx.frame.viseme = 'aa' }],
  ['a gesture on the actor', (b) => { b.ctx.busy = true }],
  ['walking', (b) => { b.ctx.frame.locomotion = 'walk' }],
  ['a new face from the app', (b) => b.actor.apply({ emotion: 'proud' })],
  ['performer.wake()', (b) => b.show.wake()],
]) {
  test(`a doze ends at ${what}`, () => {
    const b = bench({ idle: { second: 0.5, sleep: 1 } })
    b.run(4)
    assert.equal(b.show.dozingOff, true)
    assert.equal(b.actor.goal.emotion, 'sleepy')
    act(b)
    b.run(0.5)
    assert.equal(b.show.dozingOff, false)
    assert.equal(b.actor.goal.emotion, what === 'a new face from the app' ? 'proud' : 'neutral')
  })
}

// ------------------------------------------------------------- on a real rig ---

function mounted(t, opts = {}) {
  const dom = setupDom()
  const rig = new ActorRig(CHARACTERS.roozi, { size: 200, random: () => 0.5, ...opts }).mount(dom.host)
  t.after(() => { rig.destroy(); dom.restore() })
  return { ...dom, rig }
}

test('the rig loop survives callbacks that throw', (t) => {
  const errors = catchReports(t)
  let throwing = false
  const { rig, advance } = mounted(t, { onFrame: () => { if (throwing) throw new Error('onFrame') } })
  const show = new Performer(rig, { idle: false })
  show.react('correct', { size: 'small', onEnd: () => { throw new Error('onEnd') } })
  advance(4000)
  throwing = true
  assert.throws(() => rig.apply({ intensity: 0.1 }), /onFrame/)
  assert.throws(() => advance(16), /onFrame/) // out of the frame, as a browser would report it
  throwing = false
  const ends = []
  show.react('correct', { size: 'small', onEnd: (h) => ends.push(h) })
  advance(4000)
  assert.deepEqual(ends, ['done'])
  assert.deepEqual(errors.map((e) => e.message), ['onEnd'])
})

test('destroy() of performer and rig from onEnd inside a frame throws nothing', (t) => {
  const { rig, advance } = mounted(t)
  const show = new Performer(rig, { idle: false })
  const ends = []
  show.react('correct', { size: 'small', onEnd: (h) => { ends.push(h); show.destroy() } })
  assert.doesNotThrow(() => advance(4000))
  assert.deepEqual(ends, ['done'])
})

for (const [what, act] of [['speaking', (rig) => rig.speak('hello there my friend')], ['gesturing', (rig) => rig.playGesture('wave')]]) {
  test(`a ${what} rig wakes a dozing performer`, (t) => {
    const { rig, advance } = mounted(t)
    const show = new Performer(rig, { idle: { second: 0.5, sleep: 1 } })
    advance(4000)
    assert.equal(show.dozingOff, true)
    const speech = act(rig)
    advance(100)
    assert.equal(show.dozingOff, false)
    speech?.stop()
    show.destroy()
  })
}

// ------------------------------------------------------- anything, anywhere ---

test('any method, called from any callback, keeps every onEnd at exactly once', (t) => {
  const advance = fakeClock(t)
  const errors = catchReports(t)
  let made = 0
  let ran = 0
  for (let seed = 1; seed <= 400; seed++) {
    const rand = seeded(seed)
    const pick = (list) => list[Math.floor(rand() * list.length)]
    const counts = []
    const calls = []
    let budget = 60
    let depth = 0
    let b
    let dead = false
    const track = () => {
      const i = counts.push(0) - 1
      return () => {
        counts[i]++
        ran++
        assert.equal(depth, 0, `seed ${seed}: an onEnd inside an onEnd`)
        depth++
        try { if (budget > 0) anything() } finally { depth-- }
      }
    }
    const actions = {
      react: () => {
        const opts = { size: pick(['small', 'medium', 'big']), onEnd: dead ? undefined : track() }
        b.show.react(pick(['correct', 'tryAgain', 'correct', 'nope']), opts)
      },
      playGesture: () => b.show.playGesture(pick(['wave', 'clap', 'shrug', 'nod']), { onEnd: dead ? undefined : track() }),
      setState: () => b.show.setState(pick(['idle', 'listening', 'thinking', 'speaking', 'sleeping', 'toString'])),
      pause: () => b.show.pause(),
      resume: () => b.show.resume(),
      wake: () => b.show.wake(),
      tick: () => b.run(rand() * 2),
      time: () => { if (depth === 0) advance(Math.floor(rand() * 2000)) },
      gesturesEnd: () => b.finishGestures(),
      reduced: () => { b.ctx.reduced = !b.ctx.reduced; b.run(1 / 30) },
      destroy: () => { if (rand() < 0.25) { dead = true; b.show.destroy() } },
    }
    function anything() {
      budget--
      const name = pick(Object.keys(actions))
      calls.push(name)
      actions[name]()
    }
    let inApply = false
    b = bench({ idle: rand() < 0.5 ? false : { second: 0.3, sleep: 0.8 } }, {
      apply: () => {
        if (!b || inApply || budget <= 0 || rand() > 0.1) return
        inApply = true
        try { anything() } finally { inApply = false }
      },
    })
    try {
      for (let i = 0; i < 40; i++) {
        anything()
        budget = Math.max(budget, 5)
        assert.ok(liveReactions(b.show) <= 1, 'two reactions at once')
      }
      budget = 0
      b.show.resume()
      b.ctx.reduced = false
      b.show.destroy()
      b.finishGestures()
      advance(100)
      made += counts.length
      const wrong = counts.map((n, i) => [i, n]).filter(([, n]) => n !== 1)
      assert.deepEqual(wrong, [], `onEnds not called exactly once: ${JSON.stringify(wrong)}`)
      assert.deepEqual(errors, [])
    } catch (error) {
      console.log(`seed ${seed}: ${calls.slice(-12).join(' ')}`)
      throw error
    }
  }
  assert.ok(made > 1500 && ran === made, `${made} callbacks made, ${ran} run`)
})
