import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Director, SCENES, VERBS, COMMANDS, parseCommand, promptGuide } from '../dist/ai/index.js'
import { Performer, GESTURE_NAMES, HEADINGS } from '../dist/index.js'
import { fakeActor, fakeEffects, flush } from './helpers/ai.mjs'

function stage(opts = {}, ids = ['roozi', 'tala']) {
  const actors = {}
  const effects = {}
  const cast = {}
  for (const id of ids) {
    actors[id] = fakeActor()
    effects[id] = fakeEffects()
    cast[id] = { actor: actors[id], effects: effects[id] }
  }
  const results = []
  const director = new Director({ cast, onResult: (r) => results.push(r), ...opts })
  return { director, actors, effects, results, a: actors[ids[0]], b: actors[ids[1]] }
}

test('every verb in the table runs or is refused with a reason', async () => {
  const s = stage({ scenes: { hello: SCENES.greeting({ a: 'roozi' }) } })
  assert.deepEqual(VERBS, Object.keys(COMMANDS))
  assert.deepEqual(await s.director.run({ do: 'state', state: 'listening' }), { status: 'done', do: 'state', who: 'roozi' })
  assert.equal((await s.director.run({ do: 'emote', emotion: 'happy', who: 'tala' })).status, 'done')
  assert.equal(s.b.goal.emotion, 'happy')
  assert.equal((await s.director.run({ do: 'look', at: 'child' })).status, 'done')
})

test('say speaks once, in the speaking state, and goes back after', async () => {
  const s = stage()
  await s.director.run({ do: 'state', state: 'listening' })
  const done = s.director.run({ do: 'say', text: 'Hello [[wave]] friend.' })
  await flush()
  assert.deepEqual(s.a.said.map((x) => x.text), ['Hello'])
  assert.equal(s.director.describe().characters[0].state, 'speaking')
  assert.equal(s.director.describe().characters[0].speaking, true)
  s.a.said[0].end()
  await flush()
  assert.deepEqual(s.a.said.map((x) => x.text), ['Hello', 'friend.'])
  s.a.said[1].end()
  assert.deepEqual(await done, { status: 'done', do: 'say', who: 'roozi' })
  assert.equal(s.director.describe().characters[0].state, 'listening')
})

test('one voice at a time, in order; a full queue drops', async () => {
  const s = stage({ limits: { maxQueue: 1 } })
  const one = s.director.run({ do: 'say', text: 'One.' })
  const two = s.director.run({ do: 'say', text: 'Two.', who: 'tala' })
  const three = await s.director.run({ do: 'say', text: 'Three.' })
  assert.deepEqual([three.status, three.reason], ['dropped', 'too many lines are waiting'])
  await flush()
  assert.equal(s.b.said.length, 0)
  s.a.said[0].end()
  assert.equal((await one).status, 'done')
  await flush()
  s.b.said[0].end()
  assert.equal((await two).status, 'done')
})

test('a voice that stops or is taken over ends the line with a reason', async () => {
  const s = stage()
  const one = s.director.run({ do: 'say', text: 'One.' })
  await flush()
  s.a.said[0].end('interrupted')
  assert.equal((await one).status, 'interrupted')
  const two = s.director.run({ do: 'say', text: 'Two.' })
  await flush()
  s.a.said[1].end('stopped')
  assert.equal((await two).status, 'dropped')
})

test('stop cancels speech, the queue, waits, effects and scenes', async () => {
  const s = stage()
  const scene = s.director.play({ seq: [{ do: 'wait', seconds: 9 }, { do: 'say', text: 'Never.' }] })
  const say = s.director.run({ do: 'say', text: 'One.' })
  const next = s.director.run({ do: 'say', text: 'Two.' })
  const fx = s.director.run({ do: 'effect', effect: 'hearts' })
  await flush()
  assert.equal((await s.director.run({ do: 'stop' })).status, 'done')
  assert.equal((await say).status, 'interrupted')
  assert.equal((await next).status, 'interrupted')
  assert.equal((await fx).status, 'interrupted')
  assert.equal((await scene.done).status, 'interrupted')
  assert.equal(s.effects.roozi.played[0].stopped, true)
  assert.equal(s.a.said.length, 1)
  assert.equal(s.a.said[0].over, true)
  assert.equal(s.director.describe().linesWaiting, 0)
  assert.equal(s.director.describe().characters[0].state, 'idle')
})

test('gesture reports how it ended', async () => {
  const s = stage()
  for (const [how, status] of [['done', 'done'], ['interrupted', 'interrupted'], ['blocked', 'dropped'], ['skipped', 'dropped']]) {
    const done = s.director.run({ do: 'gesture', gesture: 'wave' })
    // the performer hands the gesture to the renderer on its next tick
    s.a.source.tick(1, ctx(s.a))
    s.a.gestures.at(-1).end(how)
    assert.equal((await done).status, status, how)
  }
})

const ctx = () => ({ spec: { slug: 'roozi' }, has: () => true, reduced: false, blink: false, frame: { locomotion: 'idle', gesture: null, viseme: 'rest', emotion: 'neutral' } })

test('a gesture this body cannot show is refused and listed', async () => {
  const actor = fakeActor({ planFor: (g) => (g === 'dance' ? null : {}) })
  const d = new Director({ cast: { roozi: { actor } } })
  const r = await d.run({ do: 'gesture', gesture: 'dance' })
  assert.equal(r.status, 'rejected')
  assert.deepEqual(d.describe().characters[0].cannot, ['dance'])
})

test('untrusted input is refused, never reaching the character', async () => {
  const s = stage()
  const bad = [
    null, 1, 'say', [], {}, { do: 'toString' }, { do: '__proto__' }, { do: 'constructor' },
    { do: 'state', state: 'toString' }, { do: 'state', state: '__proto__' }, { do: 'react', reaction: 'wrong' },
    { do: 'react', reaction: 'correct', size: 'huge' }, { do: 'gesture', gesture: 'hasOwnProperty' },
    { do: 'emote', emotion: 'valueOf' }, { do: 'emote', emotion: 'happy', intensity: NaN }, { do: 'look', at: 'constructor' },
    { do: 'say', text: 7 }, { do: 'say', text: 'x', who: 'toString' }, { do: 'say', text: 'x'.repeat(10000) },
    { do: 'effect', effect: '__proto__' }, { do: 'wait' }, { do: 'wait', seconds: '9' }, { do: 'scene', name: 'toString' },
    Object.create({ do: 'stop' }), JSON.parse('{"__proto__": {"do": "stop"}}'),
  ]
  for (const input of bad) {
    const d = new Director({ cast: { roozi: { actor: s.a } } })
    const r = await d.run(input)
    assert.equal(r.status, 'rejected', JSON.stringify(input))
    assert.ok(r.reason.length < 90, r.reason)
    d.destroy()
  }
  assert.equal(s.a.said.length, 0)
  assert.equal(s.a.gestures.length, 0)
  assert.equal(Object.prototype.polluted, undefined)
})

test('callTool: names, JSON strings, extra keys', async () => {
  const s = stage()
  assert.equal((await s.director.callTool('character_state', '{"state":"thinking","who":null,"do":"stop"}')).do, 'state')
  assert.equal((await s.director.callTool('character_stop', '')).status, 'done')
  for (const [name, args] of [['rm', {}], ['character_toString', {}], [7, {}], ['character_say', '{'], ['character_say', '[1]'], ['character_say', 'x'.repeat(20000)], ['character_say', 3]]) {
    assert.equal((await s.director.callTool(name, args)).status, 'rejected', String(name))
  }
})

test('app limits apply to commands, names, cues and tools', async () => {
  const s = stage({ limits: { commands: ['say', 'gesture', 'stop'], gestures: ['wave', 'toString'], maxSpeech: 10 } })
  assert.deepEqual(s.director.verbs, ['say', 'gesture', 'stop'])
  assert.deepEqual(s.director.vocabulary.gesture, ['wave'])
  assert.equal((await s.director.run({ do: 'gesture', gesture: 'clap' })).reason, 'the app does not allow gesture "clap"')
  assert.equal((await s.director.run({ do: 'state', state: 'idle' })).reason, 'the app does not allow "state"')
  assert.equal((await s.director.run({ do: 'say', text: 'This is far too long.' })).status, 'rejected')
  s.director.run({ do: 'say', text: 'Hi [[clap]] [[happy]]' })
  await flush()
  assert.deepEqual(s.results.slice(-2).map((r) => r.status), ['rejected', 'rejected'])
  const tools = s.director.tools()
  assert.deepEqual(tools.map((t) => t.name), ['character_say', 'character_gesture', 'character_stop'])
  assert.deepEqual(tools[1].schema.properties.gesture.enum, ['wave'])
  assert.ok(!promptGuide(s.director).includes('clap'))
})

test('rate limit: model commands and cues count, stop is free, scenes do not', async () => {
  let now = 0
  const s = stage({ limits: { rate: { max: 2, seconds: 1 } }, now: () => now })
  const go = () => s.director.run({ do: 'emote', emotion: 'happy' })
  await go(); await go()
  assert.equal((await go()).reason, 'too many commands; slow down')
  assert.equal((await s.director.run({ do: 'stop' })).status, 'done')
  assert.equal((await s.director.play({ do: 'emote', emotion: 'sad' }).done).status, 'done')
  now = 1000
  assert.equal((await go()).status, 'done')
})

test('tool shapes for each provider', () => {
  const { director } = stage({ scenes: { hi: SCENES.greeting({ a: 'roozi' }) } })
  const plain = director.tools()
  assert.equal(plain.length, VERBS.length)
  for (const t of plain) {
    assert.match(t.name, /^[a-zA-Z0-9_-]{1,64}$/)
    assert.equal(t.schema.type, 'object')
    assert.equal(t.schema.additionalProperties, false)
  }
  assert.ok(director.tools('anthropic').every((t) => t.input_schema && !('strict' in t)))
  assert.ok(director.tools('anthropic', { strict: true }).every((t) => t.strict === true))
  assert.ok(director.tools('openai').every((t) => t.type === 'function' && t.strict === false))
  for (const t of director.tools('openai', { strict: true })) {
    assert.deepEqual(t.parameters.required, Object.keys(t.parameters.properties), t.name)
    for (const p of Object.values(t.parameters.properties)) if (p.type.includes?.('null') && p.enum) assert.ok(p.enum.includes(null))
  }
  assert.ok(director.tools('openai-chat').every((t) => t.function.name))
  assert.ok(director.tools('gemini').every((t) => t.type === 'function' && !('strict' in t)))
  assert.equal(director.tools('gemini-generate')[0].functionDeclarations.length, plain.length)
  assert.ok(director.tools('gemini-generate')[0].functionDeclarations.every((t) => t.parametersJsonSchema))
  assert.throws(() => director.tools('toString'), TypeError)
  // one character: nothing to choose, so no `who`
  assert.ok(stage({}, ['roozi']).director.tools().every((t) => !('who' in t.schema.properties)))
})

test('parseCommand clamps numbers and copies only known fields', () => {
  const rules = { verbs: new Set(VERBS), vocabulary: stage().director.vocabulary, maxText: 100, maxWait: 5 }
  assert.deepEqual(parseCommand({ do: 'wait', seconds: 1e9, junk: 1 }, rules).command, { do: 'wait', seconds: 5 })
  assert.deepEqual(parseCommand({ do: 'emote', emotion: 'happy', intensity: -3, size: 'x' }, rules).command, { do: 'emote', emotion: 'happy', intensity: 0 })
})

test('character names that could not be told from a place are refused', () => {
  for (const id of ['child', 'left', '__x', '1a', 'a b']) assert.throws(() => new Director({ cast: { [id]: { actor: fakeActor() } } }), TypeError, id)
  assert.throws(() => new Director({ cast: {} }), TypeError)
})

test('looking at each other, in art space, whichever way a character faces', async () => {
  const s = stage()
  await s.director.run({ do: 'look', who: 'roozi', at: 'tala' })
  await s.director.run({ do: 'look', who: 'tala', at: 'roozi' })
  assert.ok(s.a.goal.gaze.x > 0 && s.a.goal.yaw > 0)
  assert.ok(s.b.goal.gaze.x < 0 && s.b.goal.yaw < 0)
  s.a.goal.facing = 'left'
  await s.director.run({ do: 'look', who: 'roozi', at: 'tala' })
  assert.ok(s.a.goal.gaze.x < 0 && s.a.goal.yaw < 0)
  await s.director.run({ do: 'look', who: 'roozi', at: 'child' })
  assert.equal(s.a.goal.yaw, 0)
})

test('emote and look survive the director’s own state changes', async () => {
  const s = stage()
  await s.director.run({ do: 'emote', emotion: 'sad' })
  const done = s.director.run({ do: 'say', text: 'Oh.' })
  await flush()
  assert.equal(s.a.goal.emotion, 'sad')
  s.a.said[0].end()
  await done
  assert.equal(s.a.goal.emotion, 'sad')
  await s.director.run({ do: 'state', state: 'thinking' })
  await s.director.run({ do: 'state', state: 'idle' })
  assert.equal(s.a.goal.emotion, 'sad')
})

test('live: clean text comes back, cues act between the words, speakers change', async () => {
  const s = stage()
  const live = s.director.live()
  let shown = ''
  for (const c of 'Hi th|ere. [[ha|ppy]] I am he|re. [[@tala]] Me t|oo! [[eff|ect:stars]]') {
    if (c !== '|') shown += live.push(c)
  }
  shown += live.end()
  assert.equal(shown, 'Hi there. I am here. Me too! ')
  assert.equal(live.text, shown)
  await flush()
  assert.deepEqual(s.a.said.map((x) => x.text), ['Hi there.'])
  assert.notEqual(s.a.goal.emotion, 'happy')
  s.a.said[0].end()
  await flush()
  assert.equal(s.a.goal.emotion, 'happy')
  s.a.said[1].end()
  await flush()
  assert.equal(s.director.describe().characters[0].state, 'idle')
  assert.deepEqual(s.b.said.map((x) => x.text), ['Me too!'])
  s.b.said[0].end()
  await flush()
  assert.equal(s.effects.tala.played[0].name, 'stars')
  assert.equal((await live.done).status, 'done')
})

test('live: speech starts before the stream ends; stop keeps the text coming', async () => {
  const s = stage()
  const live = s.director.live()
  live.push('One. Two')
  await flush()
  assert.deepEqual(s.a.said.map((x) => x.text), ['One.'])
  live.stop()
  assert.equal((await live.done).status, 'interrupted')
  assert.equal(live.push(' three.'), '')
  assert.equal(s.a.said[0].over, true)
})

test('live: a refused line still cleans the text', async () => {
  const s = stage({ limits: { commands: ['stop'] } })
  const live = s.director.live()
  assert.equal(live.push('Hello [[wave]] there') + live.end(), 'Hello there')
  assert.equal((await live.done).status, 'rejected')
  assert.equal(s.a.said.length, 0)
})

test('live: too much text and too many cues are cut off', async () => {
  const s = stage({ limits: { maxStream: 20 } })
  const live = s.director.live()
  live.push('Short one. ' + 'A much longer sentence. '.repeat(5) + '[[wave]]'.repeat(100))
  live.end()
  await flush()
  const reasons = s.results.map((r) => r.reason)
  assert.ok(reasons.some((r) => r?.startsWith('too much text')))
  assert.equal(reasons.filter((r) => r === 'too many cues in one line').length, 1)
})

test('a voice from the app gets each piece; a failing one falls back', async () => {
  for (const voice of [() => ({ duration: 5 }), async () => ({ duration: 5 }), () => { throw new Error('no') }, async () => { throw new Error('no') }]) {
    const actor = fakeActor()
    const d = new Director({ cast: { roozi: { actor, voice } } })
    const done = d.run({ do: 'say', text: 'Hello.' })
    await flush()
    actor.said[0].end()
    assert.equal((await done).status, 'done')
    d.destroy()
  }
})

test('scenes: order, parallel, problems, no nesting, size limit', async () => {
  const s = stage({ scenes: { loop: { do: 'scene', name: 'loop' } } })
  const h = s.director.play({ seq: [{ all: [{ do: 'emote', emotion: 'happy' }, { do: 'emote', emotion: 'sad', who: 'tala' }] }, { do: 'gesture', gesture: 'nope' }] })
  const r = await h.done
  assert.equal(r.status, 'done')
  assert.equal(r.problems.length, 1)
  assert.equal((await s.director.run({ do: 'scene', name: 'loop' })).status, 'done')
  assert.ok(s.results.some((x) => x.reason === 'a scene cannot start a scene'))
  let deep = { do: 'stop' }
  for (let i = 0; i < 20; i++) deep = { seq: [deep] }
  assert.equal((await s.director.play(deep).done).status, 'rejected')
  assert.equal((await s.director.play({ all: Array(500).fill({ do: 'stop' }) }).done).status, 'rejected')
  assert.equal((await s.director.play(null).done).status, 'rejected')
})

test('pause holds speech, waits and scene steps; resume goes on', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const s = stage()
  const h = s.director.play({ seq: [{ do: 'wait', seconds: 2 }, { do: 'say', text: 'After.' }] })
  t.mock.timers.tick(1000)
  s.director.pause()
  assert.equal(s.a.held, true)
  t.mock.timers.tick(60_000)
  await flush()
  assert.equal(s.a.said.length, 0)
  s.director.resume()
  t.mock.timers.tick(999)
  await flush()
  assert.equal(s.a.said.length, 0)
  t.mock.timers.tick(1)
  await flush()
  assert.equal(s.a.said.length, 1)
  s.a.said[0].end()
  assert.equal((await h.done).status, 'done')
})

test('nothing waits forever for a character that never reports back', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const actor = fakeActor()
  const effects = fakeEffects()
  const d = new Director({ cast: { roozi: { actor, effects } } })
  const all = [
    d.run({ do: 'gesture', gesture: 'wave' }),
    d.run({ do: 'react', reaction: 'correct' }),
    d.run({ do: 'effect', effect: 'hearts' }),
    d.run({ do: 'say', text: 'Hello.' }),
  ]
  await flush()
  t.mock.timers.tick(40_000)
  for (const r of await Promise.all(all)) assert.equal(r.status, 'dropped', r.do)
  assert.equal(effects.played[0].stopped, true)
  assert.equal(d.describe().linesWaiting, 0)
  d.destroy()
})

test('a voice that never loads, and a stream never ended, do not hold the queue', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const actor = fakeActor()
  let first = true
  const d = new Director({ cast: { roozi: { actor, voice: () => (first ? ((first = false), new Promise(() => {})) : undefined) } } })
  const stuck = d.run({ do: 'say', text: 'Stuck.' })
  t.mock.timers.tick(30_000)
  assert.equal((await stuck).status, 'dropped')
  const open = d.live()
  open.push('No end. ')
  await flush()
  actor.said[0].end()
  await flush()
  const after = d.run({ do: 'say', text: 'Next.' })
  t.mock.timers.tick(60_000)
  await flush()
  assert.equal((await open.done).status, 'done')
  actor.said[1].end()
  assert.equal((await after).status, 'done')
})

test('a throwing onResult is contained; one that calls back settles once', async (t) => {
  t.mock.method(console, 'error', () => {})
  const actor = fakeActor()
  let seen = 0
  let d
  d = new Director({
    cast: { roozi: { actor } },
    onResult: (r) => {
      seen++
      if (r.do === 'gesture') d.run({ do: 'emote', emotion: 'happy' })
      throw new Error('app bug')
    },
  })
  const done = d.run({ do: 'gesture', gesture: 'wave' })
  actor.source.tick(1, ctx())
  actor.gestures[0].end()
  actor.gestures[0].end()
  assert.equal((await done).status, 'done')
  await flush()
  assert.equal(seen, 2)
  assert.equal(actor.goal.emotion, 'happy')
})

test('destroy settles everything and leaves an app’s performer alone', async () => {
  const actor = fakeActor()
  const performer = new Performer(actor, { idle: false })
  const d = new Director({ cast: { roozi: { actor, performer } } })
  const say = d.run({ do: 'say', text: 'Hello.' })
  d.pause()
  d.destroy()
  assert.equal((await say).status, 'interrupted')
  assert.equal((await d.run({ do: 'stop' })).reason, 'the director is gone')
  assert.equal(performer.paused, false)
  performer.setState('listening')
  assert.equal(performer.state, 'listening')
})

test('the five scenes use only real names and play to the end, alone or together', async () => {
  for (const ids of [['roozi'], ['roozi', 'tala']]) {
    for (const [name, make] of Object.entries(SCENES)) {
      const actors = {}
      const cast = {}
      for (const id of ids) {
        actors[id] = fakeActor()
        // end at once: speech, gestures
        const speak = actors[id].speak
        actors[id].speak = (...a) => { const h = speak(...a); actors[id].said.at(-1).end(); return h }
        cast[id] = { actor: actors[id] }
      }
      const rejected = []
      const d = new Director({ cast, onResult: (r) => r.status === 'rejected' && rejected.push(r) })
      const scene = make({ a: ids[0], b: ids[1] }, { seconds: 0 })
      const h = d.play(scene)
      let over = false
      void h.done.then(() => { over = true })
      for (let i = 0; i < 200 && !over; i++) {
        await new Promise((r) => setTimeout(r, 1))
        for (const id of ids) {
          // drive the performer so reactions and gestures finish
          actors[id].source.tick(5, ctx())
          for (const g of actors[id].gestures.splice(0)) g.end()
        }
      }
      const r = await h.done
      assert.equal(r.status, 'done', name)
      assert.deepEqual(rejected, [], name)
      assert.deepEqual(r.problems.filter((p) => p.status !== 'interrupted' && p.status !== 'dropped'), [], name)
      const speakers = name === 'quiz' ? [ids[0]] : ids
      assert.ok(speakers.every((id) => actors[id].said.length), `${name}: everyone speaks`)
      d.destroy()
    }
  }
  assert.ok(GESTURE_NAMES.includes('highfive'))
})

// ------------------------------------------------------------ word timings ---

const nap = (ms) => new Promise((r) => setTimeout(r, ms))
const timed = (...words) => words.map((word, i) => ({ word, start: i + 1, end: i + 1.8 }))

function wholeStage(voiceFor) {
  const actor = fakeActor()
  const asked = []
  const audio = { currentTime: 0, paused: false }
  const d = new Director({
    cast: { roozi: { actor, wholeLine: true, voice: (text) => { asked.push(text); return voiceFor(text, audio) } } },
  })
  /** move the audio there and let the director look at it */
  const at = async (t) => { audio.currentTime = t; await nap(70); actor.source.tick(1, ctx()); await flush() }
  return { d, actor, asked, audio, at }
}

test('whole line: one clip, and each cue fires at its word', async () => {
  const words = timed('Hello', 'my', 'friend,', 'look', 'up.')
  const s = wholeStage((_, audio) => ({ audio, words }))
  const done = s.d.run({ do: 'say', text: 'Hello my [[happy]] friend, look [[surprised]] up.' })
  await flush()
  assert.deepEqual(s.asked, ['Hello my friend, look up.'])
  assert.equal(s.actor.said.length, 1)
  assert.ok(Array.isArray(s.actor.said[0].text), 'the mouth follows the word timings')
  assert.equal(s.actor.said[0].options.audio, s.audio)
  assert.ok(!('words' in s.actor.said[0].options))
  const face = () => s.actor.goal.emotion
  const before = face()
  await s.at(2.9)
  assert.equal(face(), before)
  await s.at(3.01)
  assert.equal(face(), 'happy')
  await s.at(4.9)
  assert.equal(face(), 'happy')
  await s.at(5.01)
  assert.equal(face(), 'surprised')
  s.actor.said[0].end()
  assert.equal((await done).status, 'done')
})

test('whole line: a service that splits words its own way still lines up', async () => {
  const s = wholeStage((_, audio) => ({ audio, words: timed('I', 'do', "n't", 'know', 'why') }))
  s.d.run({ do: 'say', text: "I don't know [[sad]] why" })
  await flush()
  await s.at(4.9)
  assert.notEqual(s.actor.goal.emotion, 'sad')
  await s.at(5.01)
  assert.equal(s.actor.goal.emotion, 'sad')
  s.d.destroy()
})

test('whole line: cut at a wait, and at sentence ends of a live line', async () => {
  const s = wholeStage(() => undefined)
  s.d.run({ do: 'say', text: 'One [[wait:0]] two.' })
  await flush()
  assert.deepEqual(s.asked, ['One'])
  s.actor.said[0].end()
  await nap(10)
  await flush()
  assert.deepEqual(s.asked, ['One', 'two.'])
  s.actor.said[1].end()
  await flush()
  const live = s.d.live()
  live.push('The sun [[happy]] is')
  await flush()
  assert.equal(s.asked.length, 2, 'waits for the end of the sentence')
  live.push(' up. Now')
  await flush()
  assert.equal(s.asked[2], 'The sun is up.')
  live.end()
  s.actor.said[2].end()
  await flush()
  assert.equal(s.asked[3], 'Now')
  s.actor.said[3].end()
  assert.equal((await live.done).status, 'done')
})

test('whole line: cues a short clip never reached still run; a stopped one drops them', async () => {
  const s = wholeStage((_, audio) => ({ audio, words: timed('Hello', 'there') }))
  const done = s.d.run({ do: 'say', text: 'Hello there [[happy]]' })
  await flush()
  s.actor.said[0].end()
  assert.equal((await done).status, 'done')
  assert.equal(s.actor.goal.emotion, 'happy')
  const cut = s.d.run({ do: 'say', text: 'Hello [[sad]] there' })
  await flush()
  s.actor.said[1].end('stopped')
  assert.equal((await cut).status, 'dropped')
  await s.at(10)
  assert.notEqual(s.actor.goal.emotion, 'sad')
})

test('whole line: with no audio the cues follow the director’s own clock', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const s = wholeStage(() => ({ words: timed('Hello', 'there') }))
  s.d.run({ do: 'say', text: 'Hello [[happy]] there' })
  t.mock.timers.tick(1000)
  s.d.pause()
  t.mock.timers.tick(10_000)
  assert.notEqual(s.actor.goal.emotion, 'happy')
  s.d.resume()
  t.mock.timers.tick(999)
  assert.notEqual(s.actor.goal.emotion, 'happy')
  t.mock.timers.tick(1)
  assert.equal(s.actor.goal.emotion, 'happy')
  s.d.destroy()
})

// -------------------------------------------- scenes give back, and are few ---

test('a scene gives back the face and gaze it changed, cues included', async () => {
  const s = stage()
  await s.director.run({ do: 'emote', emotion: 'sad' })
  const gaze = { ...s.a.goal.gaze }
  const h = s.director.play({ seq: [
    { do: 'emote', emotion: 'sleepy' }, { do: 'look', at: 'tala' },
    { do: 'say', who: 'tala', text: '[[happy]] [[look:roozi]]' },
  ] })
  assert.equal((await h.done).status, 'done')
  assert.equal(s.a.goal.emotion, 'sad')
  assert.deepEqual(s.a.goal.gaze, gaze)
  assert.equal(s.a.goal.yaw, 0)
  assert.equal(s.b.goal.emotion, 'neutral')
  assert.equal(s.b.goal.yaw, 0)
})

test('keep leaves a step’s face; a stopped scene gives the rest back at once', async () => {
  const s = stage()
  const h = s.director.play({ seq: [
    { do: 'emote', emotion: 'happy', keep: true }, { do: 'look', at: 'left' }, { do: 'wait', seconds: 9 },
  ] })
  await flush()
  assert.ok(s.a.goal.gaze.x < 0)
  h.stop()
  assert.equal(s.a.goal.gaze.x, 0)
  assert.equal(s.a.goal.emotion, 'happy')
})

test('a scene does not undo what was asked for after it', async () => {
  const s = stage()
  const h = s.director.play({ seq: [{ do: 'emote', emotion: 'sleepy' }, { do: 'wait', seconds: 0.05 }] })
  await flush()
  await s.director.run({ do: 'emote', emotion: 'happy' })
  await h.done
  assert.equal(s.a.goal.emotion, 'happy')
})

test('the scene command is counted, and only one runs at a time', async () => {
  let now = 0
  const s = stage({
    scenes: { nap: { do: 'wait', seconds: 0.02 } },
    limits: { rate: { max: 3, seconds: 1 } }, now: () => now,
  })
  const go = () => s.director.run({ do: 'scene', name: 'nap' })
  const first = go()
  assert.equal((await go()).reason, 'a scene is already playing')
  assert.equal((await first).status, 'done')
  assert.equal((await go()).status, 'done')
  assert.equal((await go()).reason, 'too many commands; slow down')
  // stop is free, but it does not buy another scene
  await s.director.run({ do: 'stop' })
  assert.equal((await go()).reason, 'too many commands; slow down')
  now = 1000
  const cut = go()
  await s.director.run({ do: 'stop' })
  assert.equal((await cut).status, 'interrupted')
  assert.equal((await go()).status, 'done')
})

// -------------------------------------------------------------------- stop ---

test('stop ends the gesture and returns every face and gaze to neutral', async () => {
  const s = stage()
  let halted = 0
  s.a.stopGesture = () => { halted++; s.a.gestures.at(-1)?.end('interrupted') }
  await s.director.run({ do: 'emote', emotion: 'happy' })
  await s.director.run({ do: 'look', at: 'tala' })
  await s.director.run({ do: 'emote', emotion: 'sad', who: 'tala' })
  const wave = s.director.run({ do: 'gesture', gesture: 'wave' })
  s.a.source.tick(1, ctx())
  await s.director.run({ do: 'stop' })
  assert.equal((await wave).status, 'interrupted')
  assert.equal(halted, 1)
  for (const a of [s.a, s.b]) {
    assert.equal(a.goal.emotion, 'neutral')
    assert.deepEqual(a.goal.gaze, { x: 0, y: 0 })
    assert.equal(a.goal.yaw, 0)
  }
})

test('stop: a scene cannot carry on or restart from a movement ending under it', async () => {
  const s = stage()
  const asked = []
  // ends synchronously, inside performer.stop()
  s.a.stopGesture = () => { for (const g of s.a.gestures.splice(0)) { asked.push(g.g); g.end('interrupted') } }
  const h = s.director.play({ seq: [{ do: 'gesture', gesture: 'wave' }, { do: 'gesture', gesture: 'nod' }] })
  s.a.source.tick(1, ctx())
  s.director.stop()
  assert.equal((await h.done).status, 'interrupted')
  await flush()
  s.a.source.tick(5, ctx())
  assert.deepEqual(asked, ['wave'])
  assert.equal(s.a.gestures.length, 0)
})

test('turnTo: the command, the tool and the cue turn the body; describe says so', async () => {
  const a = fakeActor()
  const director = new Director({ cast: { roozi: { actor: a } } })
  assert.deepEqual(director.vocabulary.heading, [...HEADINGS])
  assert.equal((await director.run({ do: 'turnTo', heading: 'left' })).status, 'done')
  assert.equal(director.describe().characters[0].heading, 'left')
  assert.equal((await director.callTool('character_turnTo', { heading: 'right' })).status, 'done')
  assert.equal(a.heading, 'right')
  const tool = director.tools('json-schema').find((t) => t.name === 'character_turnTo')
  assert.deepEqual(tool.schema.properties.heading.enum, [...HEADINGS])
  assert.match(promptGuide(director), /\[\[turn:left\]\]/)
  const say = director.run({ do: 'say', text: '[[turn:front]] Hi. [[turnTo:LEFT]]' })
  await flush()
  a.said[0].end()
  await say
  assert.deepEqual(a.turns.slice(-2), ['front', 'left'])
  director.destroy()
})

test('turnTo: unknown headings are refused and a cast that cannot turn is not offered it', async () => {
  const a = fakeActor()
  const director = new Director({ cast: { roozi: { actor: a } } })
  for (const heading of ['back', '__proto__', 'toString', 90, undefined]) {
    assert.equal((await director.run({ do: 'turnTo', heading })).status, 'rejected')
  }
  assert.deepEqual(a.turns, [])
  director.destroy()
  const still = new Director({ cast: { roozi: { actor: fakeActor({ turnTo: undefined }) } } })
  assert.ok(!still.tools('json-schema').some((t) => t.name === 'character_turnTo'))
  assert.doesNotMatch(promptGuide(still), /turn:/)
  assert.equal((await still.run({ do: 'turnTo', heading: 'left' })).status, 'rejected')
  still.destroy()
  const mixed = new Director({ cast: { roozi: { actor: fakeActor() }, tala: { actor: fakeActor({ turnTo: undefined }) } } })
  assert.match((await mixed.run({ do: 'turnTo', heading: 'left', who: 'tala' })).reason, /cannot turn/)
  mixed.destroy()
})

test('turnTo: stop faces it the way it did before the model turned it', async () => {
  const a = fakeActor()
  const b = fakeActor()
  a.heading = 'right' // the app's own layout
  b.heading = 'left'
  const director = new Director({ cast: { roozi: { actor: a }, tala: { actor: b } } })
  await director.run({ do: 'turnTo', heading: 'left' })
  await director.run({ do: 'turnTo', heading: 'front' })
  await director.run({ do: 'stop' })
  assert.equal(a.heading, 'right')
  assert.deepEqual(b.turns, []) // never turned by the model, so left alone
  director.destroy()
})

test('turnTo: a scene turns back what it turned, unless kept or changed again', async () => {
  const a = fakeActor()
  const director = new Director({ cast: { roozi: { actor: a } } })
  await director.play({ seq: [{ do: 'turnTo', heading: 'left' }, { do: 'turnTo', heading: 'right' }] }).done
  assert.equal(a.heading, 'front')
  await director.play({ do: 'turnTo', heading: 'left', keep: true }).done
  assert.equal(a.heading, 'left')
  const scene = director.play({ seq: [{ do: 'turnTo', heading: 'right' }, { do: 'wait', seconds: 5 }] })
  await flush()
  await director.run({ do: 'turnTo', heading: 'front' })
  scene.stop()
  await scene.done
  assert.equal(a.heading, 'front')
  director.destroy()
})
