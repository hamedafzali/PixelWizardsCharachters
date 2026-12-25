import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><body></body>')
globalThis.window = dom.window
globalThis.document = dom.window.document

// Order matters: ./core must be checked before anything registers the roster.
const { ActorRig, registerCharacters } = await import('../dist/core.js')
const { roozi, ava } = await import('../dist/characters/index.js')

test('the core entry knows no character until one is registered', () => {
  const issues = []
  const host = document.body.appendChild(document.createElement('div'))
  const rig = new ActorRig(roozi, { onInvalidFrame: (e) => issues.push(e) }).mount(host)
  rig.apply({ character: 'ava' })
  assert.equal(rig.spec.slug, 'roozi')
  assert.equal(issues[0].channel, 'character')
  registerCharacters(ava)
  rig.apply({ character: 'ava' })
  assert.equal(rig.spec.slug, 'ava')
  rig.destroy()
})

test('the root entry still switches to every built-in by name', async () => {
  const root = await import('../dist/index.js')
  const host = document.body.appendChild(document.createElement('div'))
  const rig = new root.ActorRig(root.CHARACTERS.roozi).mount(host)
  for (const slug of root.CHARACTER_SLUGS) {
    rig.apply({ character: slug })
    assert.equal(rig.spec.slug, slug)
  }
  rig.destroy()
})

test('a character added to CHARACTERS at run time can still be switched to by name', async () => {
  const { CHARACTERS, ActorRig: Rig } = await import('../dist/index.js')
  CHARACTERS.mine = { ...CHARACTERS.ava, slug: 'mine' }
  const host = document.body.appendChild(document.createElement('div'))
  const rig = new Rig(CHARACTERS.roozi).mount(host)
  rig.apply({ character: 'mine' })
  assert.equal(rig.spec.slug, 'mine')
  rig.destroy()
  delete CHARACTERS.mine
})
