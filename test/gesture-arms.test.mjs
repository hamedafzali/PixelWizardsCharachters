/** A character's own arm poses for a gesture, and arms that paint in front. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { setupDom } from './helpers/dom.mjs'
import { ActorRig, CHARACTERS, CHARACTER_SLUGS, GESTURES, renderActorSVG, defaultFrame } from '../dist/index.js'

const OWN = CHARACTER_SLUGS.filter((s) => CHARACTERS[s].gestureArms)

test('own arm poses replace the poses only, pose for pose', () => {
  assert.ok(OWN.length > 0)
  for (const slug of OWN) {
    for (const [g, arms] of Object.entries(CHARACTERS[slug].gestureArms)) {
      for (const [layer, poses] of Object.entries(arms)) {
        const shared = GESTURES[g].parts.find((p) => p.layer === layer)
        assert.ok(shared, `${slug} ${g}: the shared gesture does not move ${layer}`)
        assert.equal(poses.length, shared.action.poses.length, `${slug} ${g} ${layer}`)
      }
    }
  }
})

test('keyframes of own poses do not collide with the shared ones on one page', () => {
  const dom = setupDom()
  try {
    const name = (slug) => {
      const host = dom.host.appendChild(dom.host.ownerDocument.createElement('div'))
      const rig = new ActorRig(CHARACTERS[slug], { blink: false, micro: { amount: 0 } })
      rig.mount(host)
      rig.scrubGesture('clap', 0.4)
      return host.querySelector('.lyr-nearArm').style.animation.split(' ')[0]
    }
    const names = ['roozi', ...OWN].map(name)
    assert.equal(new Set(names).size, names.length, names.join(' '))
  } finally {
    dom.restore()
  }
})

test('stacked arms paint over the body, and only for characters that ask', () => {
  const order = (slug) => {
    const svg = renderActorSVG(CHARACTERS[slug], defaultFrame(slug))
    return ['lyr-farArm', 'lyr-torsoFront', 'lyr-nearArm', 'lyr-head'].map((c) => svg.indexOf(c))
  }
  for (const slug of OWN.filter((s) => CHARACTERS[s].stacking?.front?.includes('nearArm'))) {
    const [, front, near, head] = order(slug)
    assert.ok(near > head && near > front, `${slug}: the near arm is not in front`)
  }
  const [far, , near, head] = order('roozi')
  assert.ok(far < near && near < head, 'roozi keeps the shared order')
})
