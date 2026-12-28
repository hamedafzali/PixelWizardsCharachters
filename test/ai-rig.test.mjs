/** The director on the real rig and Performer. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ActorRig, Performer, CHARACTERS, CHARACTER_SLUGS, EMOTIONS, GESTURE_NAMES, HEADINGS,
} from '../dist/index.js'
import { Director } from '../dist/ai/index.js'
import { EFFECT_NAMES } from '../dist/effects.js'
import { setupDom } from './helpers/dom.mjs'
import { flush } from './helpers/ai.mjs'

async function withRig(run, options = {}) {
  const dom = setupDom()
  const rig = new ActorRig(CHARACTERS.roozi, { reducedMotion: false }).mount(dom.host)
  const show = new Performer(rig, { seed: 3, ...options })
  const results = []
  const director = new Director({ cast: { roozi: { actor: rig, performer: show } }, onResult: (r) => results.push(r) })
  const run60 = async (ms) => {
    for (let t = 0; t < ms; t += 250) {
      dom.advance(250)
      await flush()
    }
  }
  try {
    await run({ rig, show, director, results, advance: run60, dom })
  } finally {
    // A performer that a test has broken must not leave the process running.
    for (const end of [() => director.destroy(), () => show.destroy(), () => rig.destroy(), () => dom.restore()]) {
      try { end() } catch { /* reported by the test itself */ }
    }
  }
}

test('real rig: react, gesture, say and state all report done', () => withRig(async ({ director, advance, show }) => {
  const react = director.run({ do: 'react', reaction: 'correct', size: 'big' })
  await advance(6000)
  assert.equal((await react).status, 'done')
  const gesture = director.run({ do: 'gesture', gesture: 'wave' })
  await advance(5000)
  assert.equal((await gesture).status, 'done')
  const say = director.run({ do: 'say', text: 'Hello [[happy]] my friend. [[nod]] Nice day.' })
  await advance(8000)
  assert.equal((await say).status, 'done')
  assert.equal(show.state, 'idle')
}))

test('real rig: a gesture during a reaction interrupts it', () => withRig(async ({ director, advance }) => {
  const react = director.run({ do: 'react', reaction: 'correct', size: 'big' })
  await advance(250)
  const gesture = director.run({ do: 'gesture', gesture: 'wave' })
  assert.equal((await react).status, 'interrupted')
  await advance(5000)
  assert.equal((await gesture).status, 'done')
}))

test('real rig: speech from a doze opens the eyes', () => withRig(async ({ director, advance, show }) => {
  await advance(4000)
  assert.equal(show.dozingOff, true)
  director.run({ do: 'say', text: 'I am awake now, and very glad to see you here today.' })
  await advance(1500)
  assert.equal(show.dozingOff, false)
}, { idle: { sleep: 2 } }))

test('unknown and prototype names never reach the performer', () => withRig(async ({ director, show }) => {
  await director.run({ do: 'state', state: 'toString' })
  await director.run({ do: 'react', reaction: 'wrong' })
  assert.equal(show.state, 'idle')
  assert.equal(show.playing, null)
  assert.equal((await director.run({ do: 'state', state: 'thinking' })).status, 'done')
}))

test('an app callback that throws does not stop the character', (t) => {
  t.mock.method(console, 'error', () => {})
  return withRig(async ({ show, rig, advance }) => {
    const d = new Director({ cast: { roozi: { actor: rig, performer: show } }, onResult: () => { throw new Error('app bug') } })
    const first = d.run({ do: 'react', reaction: 'correct' })
    await advance(5000)
    assert.equal((await first).status, 'done')
    const next = d.run({ do: 'gesture', gesture: 'wave' })
    await advance(5000)
    assert.equal((await next).status, 'done')
    d.destroy()
  })
})

test('Performer itself: an unknown state name is ignored', () => withRig(async ({ show }) => {
  show.setState('toString')
  show.setState('listening')
  assert.equal(show.state, 'listening')
}))

test('a queued reaction is answered after a gesture cuts the one before it', () => withRig(async ({ director, advance }) => {
  director.run({ do: 'react', reaction: 'correct', size: 'big' })
  const queued = director.run({ do: 'react', reaction: 'correct', size: 'small' })
  director.run({ do: 'gesture', gesture: 'wave' })
  await advance(8000)
  // played or given up, either is correct; still waiting is not
  const answer = await Promise.race([queued, flush().then(() => ({ status: 'still waiting' }))])
  assert.match(answer.status, /^(done|dropped)$/)
}))

test('Performer itself: react() with an unknown name does nothing', () => withRig(async ({ show }) => {
  show.react('wrong')
  assert.equal(show.playing, null)
}))

test('Performer itself: an onEnd that throws does not stop the character', (t) => withRig(async ({ show, advance }) => {
  // The exception is still the app's to see; it is only kept out of the loop.
  const before = globalThis.reportError
  globalThis.reportError = () => {}
  t.after(() => { globalThis.reportError = before })
  show.react('correct', { onEnd: () => { throw new Error('app bug') } })
  await advance(5000)
  let ended = ''
  show.react('correct', { onEnd: (how) => { ended = how } })
  await advance(5000)
  assert.equal(ended, 'done')
}))

test('Performer itself: an onEnd that calls back in fires once', () => withRig(async ({ show }) => {
  let calls = 0
  show.playGesture('wave', { onEnd: () => { if (++calls < 20) show.playGesture('nod') } })
  show.playGesture('clap')
  assert.equal(calls, 1)
}))

test('Performer itself: speech during a doze opens the eyes', () => withRig(async ({ rig, show, advance }) => {
  await advance(4000)
  assert.equal(show.dozingOff, true)
  rig.speak('I am talking to you now, can you hear me well from there?')
  await advance(1000)
  assert.equal(show.eyesShut, false)
}, { idle: { sleep: 2 } }))

test('real rig: stop ends a moving gesture and leaves a neutral face', () => withRig(async ({ director, advance, show, rig }) => {
  await director.run({ do: 'emote', emotion: 'happy' })
  await director.run({ do: 'look', at: 'left' })
  const gesture = director.run({ do: 'gesture', gesture: 'wave' })
  await advance(500)
  // still on its way when stop is pressed
  assert.equal(await Promise.race([gesture, flush().then(() => null)]), null)
  director.stop()
  assert.equal((await gesture).status, 'interrupted')
  await advance(1000)
  assert.equal(rig.goal.emotion, 'neutral')
  assert.deepEqual(rig.goal.gaze, { x: 0, y: 0 })
  assert.equal(show.state, 'idle')
  assert.equal(show.playing, null)
  assert.equal(show.face.emotion, 'neutral')
  // the same movement can be asked for again
  const again = director.run({ do: 'gesture', gesture: 'wave' })
  await advance(5000)
  assert.equal((await again).status, 'done')
}))

test('real rig: stop during a reaction and speech leaves nothing running', () => withRig(async ({ director, advance, show, rig }) => {
  const say = director.run({ do: 'say', text: 'This is a long and careful sentence that takes a while to say.' })
  const react = director.run({ do: 'react', reaction: 'correct', size: 'big' })
  await advance(500)
  director.stop()
  assert.match((await say).status, /^(interrupted|dropped)$/)
  assert.match((await react).status, /^(interrupted|dropped)$/)
  await advance(3000)
  assert.equal(show.state, 'idle')
  assert.equal(show.playing, null)
  assert.equal(rig.goal.emotion, 'neutral')
}))

test('real rig: an emote outlives a reaction, and a scene gives it back', () => withRig(async ({ director, advance, show }) => {
  await director.run({ do: 'emote', emotion: 'happy' })
  const react = director.run({ do: 'react', reaction: 'correct' })
  await advance(5000)
  assert.equal((await react).status, 'done')
  assert.equal(show.face.emotion, 'happy')
  const scene = director.play({ seq: [{ do: 'emote', emotion: 'sad' }, { do: 'look', at: 'up' }, { do: 'wait', seconds: 1 }] })
  await advance(250)
  assert.equal(show.face.emotion, 'sad')
  await advance(2000)
  assert.equal((await scene.done).status, 'done')
  assert.equal(show.face.emotion, 'happy')
  assert.deepEqual(show.face.gaze, { x: 0, y: 0 })
}))

test('real rig: stop ends the director’s own speech', () => withRig(async ({ director, advance, rig }) => {
  const handles = []
  const speak = rig.speak.bind(rig)
  rig.speak = (...args) => { const h = speak(...args); handles.push(h); return h }
  director.run({ do: 'say', text: 'This is a long and careful sentence that takes a while to say.' })
  await advance(500)
  assert.equal(handles.length, 1)
  director.stop()
  // the Performer's stop leaves speech alone, so the director has to end it
  assert.equal(await Promise.race([handles[0].done, flush().then(() => 'still speaking')]), 'stopped')
}))

test('real rig: stop() called from inside the app’s own onEnd', () => withRig(async ({ director, advance, show }) => {
  let calls = 0
  const scene = director.play({ seq: [
    { do: 'gesture', gesture: 'wave' }, { do: 'emote', emotion: 'sad' }, { do: 'say', text: 'This should not be said.' },
  ] })
  await advance(250)
  // our gesture takes the place of the scene's, then stops everything as it ends
  show.playGesture('nod', { onEnd: () => { calls++; director.stop() } })
  show.playGesture('clap')
  await advance(3000)
  assert.equal(calls, 1)
  assert.equal((await scene.done).status, 'interrupted')
  assert.equal(show.state, 'idle')
  assert.equal(show.face.emotion, 'neutral')
}))

test('real rig: an onEnd told of a stop may call stop() again', () => withRig(async ({ director, advance, show }) => {
  let ends = 0
  show.playGesture('wave', { onEnd: () => { ends++; director.stop() } })
  director.stop()
  await advance(1000)
  assert.equal(ends, 1)
  assert.equal(show.playing, null)
  const after = director.run({ do: 'gesture', gesture: 'nod' })
  await advance(5000)
  assert.equal((await after).status, 'done')
}))

test('real rig: stop() from an onEnd fired while a command is starting', () => withRig(async ({ director, advance, show }) => {
  show.playGesture('wave', { onEnd: () => director.stop() })
  const nod = director.run({ do: 'gesture', gesture: 'nod' })
  await advance(5000)
  assert.equal((await nod).status, 'interrupted')
  assert.equal(show.playing, null)
}))

const layer = (dom, name) => dom.host.querySelector(`.ca-fx-${name}`)

test('real rig: every effect is a command, and ends by itself', () => withRig(async ({ director, advance, dom }) => {
  assert.deepEqual([...director.vocabulary.effect].sort(), ['confetti', 'fire', 'hearts', 'stars', 'tears', 'zzz'])
  for (const effect of director.vocabulary.effect) {
    const run = director.run({ do: 'effect', effect })
    await advance(250)
    assert.ok(layer(dom, effect), effect)
    await advance(6000)
    assert.equal((await run).status, 'done', effect)
    assert.equal(layer(dom, effect), null, effect)
  }
}))

test('real rig: stop clears an effect; a repeat takes its place', () => withRig(async ({ director, advance, dom }) => {
  const first = director.run({ do: 'effect', effect: 'zzz' })
  await advance(250)
  const second = director.run({ do: 'effect', effect: 'zzz' })
  assert.equal((await first).status, 'interrupted')
  await advance(250)
  director.stop()
  assert.equal((await second).status, 'interrupted')
  assert.equal(layer(dom, 'zzz'), null)
}))

test('real rig: effects obey the app’s limits and can be turned off', () => withRig(async ({ rig, show, dom }) => {
  const some = new Director({ cast: { roozi: { actor: rig, performer: show } }, limits: { effects: ['hearts'] } })
  assert.deepEqual(some.vocabulary.effect, ['hearts'])
  assert.equal((await some.run({ do: 'effect', effect: 'fire' })).status, 'rejected')
  assert.equal(layer(dom, 'fire'), null)
  const none = new Director({ cast: { roozi: { actor: rig, performer: show, effects: false } } })
  assert.deepEqual(none.vocabulary.effect, [])
  assert.ok(!none.tools('json-schema').some((t) => t.name === 'character_effect'))
  some.destroy()
  none.destroy()
}))

test('real rig: turnTo is accepted and draws the same picture in 2D', () => withRig(async ({ director, rig, dom, advance }) => {
  const picture = () => dom.host.querySelector('svg').innerHTML
  await director.run({ do: 'state', state: 'idle' })
  const before = picture()
  assert.equal((await director.run({ do: 'turnTo', heading: 'left' })).status, 'done')
  assert.equal(rig.heading, 'left')
  assert.equal(picture(), before)
  await director.run({ do: 'stop' })
  assert.equal(rig.heading, 'front')
}))

test('every character in the library can be cast, and what a body cannot do is said', async () => {
  const dom = setupDom()
  try {
    assert.ok(CHARACTER_SLUGS.length >= 15)
    for (const slug of CHARACTER_SLUGS) {
      const host = dom.host.appendChild(dom.host.ownerDocument.createElement('div'))
      const rig = new ActorRig(CHARACTERS[slug], { reducedMotion: false }).mount(host)
      const director = new Director({ cast: { friend: { actor: rig } }, limits: { rate: { max: 1000, seconds: 1 } } })
      const { characters: [c], can } = director.describe()
      assert.deepEqual(can.gestures, [...GESTURE_NAMES], slug)
      assert.deepEqual(can.emotions, Object.keys(EMOTIONS), slug)
      assert.deepEqual(can.effects, [...EFFECT_NAMES], slug)
      assert.deepEqual(can.headings, [...HEADINGS], slug)
      for (const gesture of GESTURE_NAMES) {
        const done = director.run({ do: 'gesture', gesture })
        if (c.cannot?.includes(gesture)) assert.equal((await done).status, 'rejected', `${slug} ${gesture}`)
      }
      for (const emotion of can.emotions) {
        assert.equal((await director.run({ do: 'emote', emotion })).status, 'done', `${slug} ${emotion}`)
      }
      director.destroy()
      rig.destroy()
    }
  } finally {
    dom.restore()
  }
})
