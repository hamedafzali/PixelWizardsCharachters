/**
 * English lip-sync is a letter map layered onto the Persian one, so two things
 * can go wrong: English leaves the mouth still, or adding it moves Persian.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { textToVisemes } from '../dist/index.js'

test('English text moves the mouth', () => {
  assert.deepEqual(textToVisemes('Hello'), ['l', 'aa', 'l', 'l', 'u'])
  assert.deepEqual(textToVisemes('my fvqj'), ['mbp', 'l', 'rest', 'rest', 'rest', 'l', 'l'])
})

test('case does not matter', () => {
  const text = 'The quick brown fox jumps over the lazy dog'
  assert.deepEqual(textToVisemes(text.toUpperCase()), textToVisemes(text.toLowerCase()))
})

test('Persian output is what it was before Latin letters were added', () => {
  // "salâm! man Roozi hastam", recorded from the Persian-only map
  assert.deepEqual(textToVisemes('\u0633\u0644\u0627\u0645! \u0645\u0646 \u0631\u0648\u0632\u06cc \u0647\u0633\u062a\u0645'),
    ['l', 'l', 'aa', 'mbp', 'rest', 'mbp', 'l', 'rest', 'l', 'u', 'l', 'l', 'rest', 'l', 'l', 'l', 'mbp'])
})
