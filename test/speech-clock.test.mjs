import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><body></body>')
globalThis.window = dom.window
globalThis.document = dom.window.document

const { ActorRig, CHARACTERS, cuesFromWords, cuesFromCharacters, cuesFromAzure, cuesFromPolly } = await import('../dist/index.js')
const { SpeechTrack } = await import('../dist/speech.js')
const { ActorModel } = await import('../dist/three/index.js')

const run = (input, opts = {}) => {
  const shown = []
  const track = new SpeechTrack(input, opts, (v) => shown.push(v))
  return { track, shown }
}

test('text: the old timing, and it reports done', async () => {
  const { track, shown } = run('ab', { perViseme: 100 })
  track.update(0); track.update(0.1); track.update(0.1)
  assert.deepEqual(shown, ['aa', 'mbp', 'rest'])
  assert.equal(await track.done, 'done')
})

test('a late tick shows the shape for now, not the next in line', () => {
  const { track, shown } = run('abab', { perViseme: 100 })
  track.update(0); track.update(0.35)
  assert.deepEqual(shown, ['aa', 'mbp'])
})

test('a media element is the clock: pause rests, seek follows, ended ends', async () => {
  const audio = { currentTime: 0, duration: 1, paused: false, ended: false }
  const { track, shown } = run([{ t: 0, viseme: 'aa' }, { t: 0.5, viseme: 'u' }], { audio })
  track.update(5); audio.currentTime = 0.6; track.update(0)
  audio.paused = true; track.update(0)
  audio.paused = false; audio.currentTime = 0.1; track.update(0)
  audio.ended = true; track.update(0)
  assert.deepEqual(shown, ['aa', 'u', 'rest', 'aa', 'rest'])
  assert.equal(await track.done, 'done')
})

test('text is stretched over the audio once its duration is known', () => {
  const audio = { currentTime: 0, duration: NaN, paused: false }
  const { track, shown } = run('ab', { audio })
  track.update(0); audio.duration = 2; audio.currentTime = 0.9; track.update(0)
  assert.deepEqual(shown, ['aa'])
  audio.currentTime = 1.1; track.update(0)
  assert.deepEqual(shown, ['aa', 'mbp'])
})

test('an AudioContext clock: silent before the start, latency taken off, ends at duration', async () => {
  const context = { currentTime: 10, state: 'running', outputLatency: 0.1 }
  const { track, shown } = run([{ t: 0, viseme: 'aa' }, { t: 0.5, viseme: 'u' }], { audio: { context, startTime: 10 }, duration: 1 })
  track.update(0); context.currentTime = 10.2; track.update(0); context.currentTime = 10.65; track.update(0); context.currentTime = 11.2; track.update(0)
  assert.deepEqual(shown, ['rest', 'aa', 'u', 'rest'])
  assert.equal(await track.done, 'done')
})

test('rig: stop, interrupt and destroy each settle done; the mouth closes', async () => {
  const rig = new ActorRig(CHARACTERS.roozi).mount(document.body.appendChild(document.createElement('div')))
  const a = rig.speak('hello')
  const b = rig.speak('salam', 50)
  assert.equal(await a.done, 'interrupted')
  b.stop()
  assert.equal(await b.done, 'stopped')
  assert.equal(rig.frame.viseme, 'rest')
  const c = rig.speak('hello')
  rig.destroy()
  assert.equal(await c.done, 'stopped')
})

test('rig: speech ends by itself without requestAnimationFrame', async () => {
  const rig = new ActorRig(CHARACTERS.roozi).mount(document.body.appendChild(document.createElement('div')))
  assert.equal(await rig.speak('سلام hi', 10).done, 'done')
  assert.equal(rig.frame.viseme, 'rest')
  rig.destroy()
})

test('3D model: ticked speech reaches done', async () => {
  const model = new ActorModel(CHARACTERS.roozi)
  const h = model.speak('ab', 50)
  assert.equal(model.current.viseme, 'aa')
  for (let i = 0; i < 10; i++) model.tick(0.02)
  assert.equal(await h.done, 'done')
  assert.equal(model.current.viseme, 'rest')
  model.dispose()
})

test('bad input throws a named error', () => {
  assert.throws(() => run(undefined), /speak\(\) takes/)
})

test('adapters', () => {
  assert.deepEqual(cuesFromWords([{ word: 'ab', start: 1, end: 2 }]),
    [{ t: 1, viseme: 'aa' }, { t: 1.5, viseme: 'mbp' }, { t: 2, viseme: 'rest' }])
  assert.deepEqual(cuesFromWords([{ word: 'سلام', start: 0, end: 0.4 }]).map((c) => c.viseme), ['l', 'l', 'aa', 'mbp', 'rest'])
  assert.deepEqual(cuesFromCharacters({ characters: ['m', ' '], character_start_times_seconds: [0, 0.1], character_end_times_seconds: [0.1, 0.2] }),
    [{ t: 0, viseme: 'mbp' }, { t: 0.1, viseme: 'rest' }, { t: 0.2, viseme: 'rest' }])
  assert.deepEqual(cuesFromAzure([{ audioOffset: 2_000_000, visemeId: 21 }]), [{ t: 0.2, viseme: 'mbp' }])
  assert.deepEqual(cuesFromPolly('{"time":0,"type":"word","value":"Mary"}\n{"time":6,"type":"viseme","value":"p"}\n'), [{ t: 0.006, viseme: 'mbp' }])
})

test('3D model: a long frame does not slow speech down', async () => {
  const model = new ActorModel(CHARACTERS.roozi)
  const speech = model.speak('ab', { perViseme: 100 })
  model.tick(0.5)
  assert.equal(await Promise.race([speech.done, Promise.resolve('running')]), 'done')
  model.dispose()
})

test('after speech the mouth returns to the emotion, in 2D and 3D', async () => {
  const rig = new ActorRig(CHARACTERS.roozi, { blink: false, reducedMotion: true })
  const host = document.body.appendChild(document.createElement('div'))
  rig.mount(host).apply({ emotion: 'happy', intensity: 1 })
  const drawn = () => host.querySelector('.mouthG').innerHTML
  const grin = drawn()
  await rig.speak('سلام', 5).done
  assert.equal(drawn(), grin)
  rig.destroy()

  const model = new ActorModel(CHARACTERS.roozi, { random: () => 0.5, blink: false, micro: { amount: 0 } })
  model.apply({ emotion: 'happy', intensity: 1 })
  model.finish()
  const mouth = () => {
    const out = []
    model.parts.object.traverse((o) => {
      if (o.name === 'fx-mouth') for (const c of o.children) out.push(Array.from(c.geometry.attributes.position.array).join())
    })
    return out.join('|')
  }
  const before = mouth()
  const speech = model.speak('ab', 50)
  for (let i = 0; i < 10; i++) model.tick(0.02)
  assert.equal(await speech.done, 'done')
  assert.equal(mouth(), before)
  model.dispose()
})
