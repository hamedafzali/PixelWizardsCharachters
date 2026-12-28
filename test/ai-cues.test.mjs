import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CueParser, MAX_CUE, cueCommand, ALL } from '../dist/ai/index.js'

/** Parse chunks into clean text and a list of cue events at their positions. */
function parse(chunks) {
  const p = new CueParser()
  const tokens = chunks.flatMap((c) => p.push(c)).concat(p.end())
  let text = ''
  const cues = []
  for (const t of tokens) {
    if (t.type === 'text') text += t.text
    else cues.push([text.length, t.type, t.body, t.why])
  }
  return { text, cues }
}
const one = (s) => parse([s])
const bodies = (r) => r.cues.map((c) => c[2])

test('a cue is removed and leaves one space', () => {
  assert.deepEqual(one('Hello [[wave]] there'), { text: 'Hello there', cues: [[6, 'cue', 'wave', undefined]] })
  assert.equal(one('[[happy]] Hi').text, 'Hi')
  assert.equal(one('Bye[[wave]] now').text, 'Bye now')
  assert.equal(one('So [[happy]] [[wave]] good').text, 'So good')
  assert.deepEqual(bodies(one('[[ look:tala ]][[@tala]]')), ['look:tala', '@tala'])
})

test('ordinary text that looks like a cue is left alone', () => {
  for (const s of ['a [b] c', 'x [ [y] ]', 'grid [[1, 2]] here', '[[]] empty', '[[ 3 ]]', 'end [', 'end [[', 'a \\ b \\n', '[link](url)', 'arr[0][1]']) {
    const r = one(s)
    assert.equal(r.text, s, s)
    assert.deepEqual(r.cues, [], s)
  }
  assert.equal(one('type \\[[wave]] to wave').text, 'type [[wave]] to wave')
  assert.deepEqual(one('[[[wave]]'), { text: '[', cues: [[1, 'cue', 'wave', undefined]] })
})

test('broken cues never reach the clean text as brackets', () => {
  assert.deepEqual(one('Hi [[wav'), { text: 'Hi ', cues: [[3, 'broken', 'wav', 'unfinished cue']] })
  assert.deepEqual(one('[[wave] x'), { text: 'x', cues: [[0, 'broken', 'wave', 'unfinished cue']] })
  assert.equal(one('[[wave\nnext').text, '\nnext')
  assert.equal(one('[[wa[[clap]]').cues.length, 2)
  const long = 'word '.repeat(30)
  const r = one(`[[${long}]] after`)
  assert.equal(r.cues[0][3], 'cue too long')
  assert.ok(r.text.startsWith('word word'))
  assert.ok(!r.text.includes('[['))
  assert.equal(one(`[[${'a'.repeat(MAX_CUE)}]]`).cues[0][1], 'cue')
})

test('end() forgets: the parser can be used again', () => {
  const p = new CueParser()
  p.push('a [[wav')
  p.end()
  assert.deepEqual(p.push('e]] b'), [{ type: 'text', text: 'e]] b' }])
})

test('cue words', () => {
  const v = { who: ['roozi', 'tala'], at: ['child', 'tala'], effect: ['stars'], state: ALL.state, reaction: ALL.reaction, size: ALL.size, gesture: ALL.gesture, emotion: ALL.emotion, scene: [] }
  assert.deepEqual(cueCommand('WAVE', v), { do: 'gesture', gesture: 'wave' })
  assert.deepEqual(cueCommand('happy:0.5', v), { do: 'emote', emotion: 'happy', intensity: 0.5 })
  assert.deepEqual(cueCommand('react:tryAgain:big', v), { do: 'react', reaction: 'tryAgain', size: 'big' })
  assert.deepEqual(cueCommand('Look:Tala', v), { do: 'look', at: 'tala' })
  assert.deepEqual(cueCommand('stars', v), { do: 'effect', effect: 'stars' })
  assert.deepEqual(cueCommand('@TALA', v), { speaker: 'tala' })
  assert.deepEqual(cueCommand('wait:2', v), { do: 'wait', seconds: 2 })
  for (const bad of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'nonsense']) assert.equal(cueCommand(bad, v), null, bad)
})

// Fuzz: the same answer however the stream is cut.
const PIECES = ['hello', ' ', ' ', 'world.', '[', '[', ']', ']', '\\', '\n', '@', ':', '1', 'wave', 'happy', '[[', ']]', '[[wave]]', '\\[[', 'x'.repeat(30), '\u{1F600}', 'سلام']
function rng(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647
}
function cut(s, r) {
  const out = []
  for (let i = 0; i < s.length;) {
    const n = r() < 0.15 ? 0 : 1 + Math.floor(r() * (r() < 0.7 ? 3 : 20))
    out.push(s.slice(i, i + n))
    i += n
  }
  return out
}

test('fuzz: chunk boundaries never change the result (20000 strings)', () => {
  const r = rng(12345)
  for (let n = 0; n < 20000; n++) {
    let s = ''
    for (let i = Math.floor(r() * 25); i > 0; i--) s += PIECES[Math.floor(r() * PIECES.length)]
    const whole = one(s)
    assert.deepEqual(parse(cut(s, r)), whole, JSON.stringify(s))
    assert.ok(whole.text.length <= s.length)
    for (const [, , body] of whole.cues) assert.ok(body.length <= MAX_CUE && !/[[\]\n]/.test(body), JSON.stringify(s))
  }
})

test('fuzz: every split point of a few hard strings', () => {
  for (const s of ['a \\[[b]] [[wave]] [[[happy]] [[x] [[y\n]] end [[', `[[${'ab '.repeat(30)}]] tail`, '\\\\[[wave]]\\']) {
    for (let i = 0; i <= s.length; i++) {
      for (let j = i; j <= s.length; j++) assert.deepEqual(parse([s.slice(0, i), s.slice(i, j), s.slice(j)]), one(s), `${s} ${i} ${j}`)
    }
  }
})

test('a megabyte of brackets is handled in bounded time', () => {
  const t = Date.now()
  one('['.repeat(1e6))
  one('[[a'.repeat(3e5))
  assert.ok(Date.now() - t < 5000)
})
