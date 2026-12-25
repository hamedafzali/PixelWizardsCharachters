/** The eleven mouth shapes are opt-in: callers who do not ask get the five. */

import test from 'node:test'
import assert from 'node:assert/strict'
import { textToVisemes, cuesFromWords, cuesFromAzure, cuesFromPolly, VISEMES } from '../dist/index.js'

const five = new Set(['rest', 'aa', 'mbp', 'u', 'l'])
const azure = Array.from({ length: 22 }, (_, visemeId) => ({ audioOffset: visemeId, visemeId }))
const polly = ['p', 't', 'S', 'f', 'i', 's', 'u', 'e', 'o', 'sil'].map((value, time) => ({ time, type: 'viseme', value }))

test('by default every source gives one of the five', () => {
  const all = [
    ...textToVisemes('the quick brown fox jumps over a lazy dog'),
    ...textToVisemes('روباه کوچک شب‌ها فیلم می‌بیند'),
    ...[...cuesFromWords([{ word: 'voice', start: 0, end: 1 }]), ...cuesFromAzure(azure), ...cuesFromPolly(polly)].map((c) => c.viseme),
  ]
  assert.deepEqual(all.filter((v) => !five.has(v)), [])
})

test('full: true reaches every shape, one cue for each the default gives', () => {
  const text = 'the quick brown fox jumps over a lazy dog شب'
  const full = textToVisemes(text, { full: true })
  assert.equal(full.length, textToVisemes(text).length)
  const seen = new Set([...full, ...cuesFromAzure(azure, { full: true }).map((c) => c.viseme)])
  assert.deepEqual([...seen].sort(), Object.keys(VISEMES).sort())
})

test('text.map(textToVisemes) still works', () => {
  assert.deepEqual(['of'].map(textToVisemes), [textToVisemes('of')])
})
