/**
 * Design 3 folded six of the eleven original viseme names (`e`, `i`, `o`,
 * `f`, `sh`, `s`) into the five survivors (`rest`, `aa`, `mbp`, `u`, `l`).
 * `PMAP` in `visemes.ts` is the only place that routing lives, and it is
 * plain data — nothing type-checks that a letter landed on the *measured*
 * target rather than some other survivor. This asserts the routing directly,
 * one representative letter per dropped group, against the merges recorded
 * in the `VISEMES` doc comment.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { PMAP, VISEMES } from '../dist/index.js'

// The full set brought the other names back as opt-in shapes: each stands in for
// one of the five, and everything a caller gets by default is one of the five.
test('the basic set is still the five survivors, and each extra shape folds into one', () => {
  const five = ['rest', 'aa', 'mbp', 'u', 'l']
  const basic = Object.keys(VISEMES).filter((v) => !VISEMES[v].as)
  assert.deepEqual(new Set(basic), new Set(five))
  for (const v of Object.values(VISEMES)) if (v.as) assert.ok(five.includes(v.as), v.as)
  for (const v of Object.values(PMAP)) assert.ok(five.includes(v), v)
})

test('every dropped viseme group routes to its measured merge target', () => {
  const routing = {
    ه: 'l', // was e
    ی: 'l', // was i
    و: 'u', // stays u (unaffected, و was never its own group)
    ف: 'rest', // was f
    ش: 'u', // was sh
    س: 'l', // was s — the judgment call, resolved toward l over rest
  }
  for (const [letter, target] of Object.entries(routing)) {
    assert.equal(PMAP[letter], target, `"${letter}" should route to "${target}"`)
  }
})

test('the surviving groups keep their own letters', () => {
  assert.equal(PMAP['ا'], 'aa')
  assert.equal(PMAP['م'], 'mbp')
  assert.equal(PMAP['ل'], 'l')
})
