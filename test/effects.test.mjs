import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ActorRig, CHARACTERS, Performer } from '../dist/index.js'
import { ActorModel, ThreeActor } from '../dist/three/index.js'
import { effect, sampleEffect, EFFECTS, EFFECT_NAMES } from '../dist/effects.js'
import { setupDom as setupShared } from './helpers/dom.mjs'

/**
 * The shared helper's cancelAnimationFrame empties the whole queue, so an actor
 * destroying itself would silence the effect's loop too. A browser cancels one.
 */
function setupDom() {
  const dom = setupShared()
  const request = globalThis.requestAnimationFrame
  const cancelled = new Set()
  let id = 0
  globalThis.requestAnimationFrame = (cb) => {
    const mine = ++id
    request((now) => { if (!cancelled.has(mine)) cb(now) })
    return mine
  }
  globalThis.cancelAnimationFrame = (mine) => { cancelled.add(mine) }
  return dom
}

const anchors = (over = {}) => ({
  host: null, box: { left: 0, top: 0, size: 200 },
  mouth: { x: 100, y: 100 }, eyes: [{ x: 84, y: 74 }, { x: 116, y: 74 }], crown: { x: 100, y: 34 },
  side: 1, away: false, hidden: false, reducedMotion: false, ...over,
})
const finite = (p) => [p.x, p.y, p.scale, p.rot, p.opacity].every(Number.isFinite)

/** Mounted 2D rig on a fake clock; each test gets its own document. */
async function stage(fn, opts = {}) {
  const dom = setupDom()
  try {
    const rig = new ActorRig(CHARACTERS.roozi, { blink: false, ...opts }).mount(dom.host)
    await fn({ ...dom, rig, layers: () => dom.host.querySelectorAll('svg.ca-fx') })
    rig.destroy()
  } finally {
    dom.restore()
  }
}

test('effects: every effect draws finite particles, and the same seed draws the same ones', () => {
  assert.deepEqual(EFFECT_NAMES, ['hearts', 'stars', 'confetti', 'zzz', 'tears', 'fire'])
  for (const name of EFFECT_NAMES) {
    let most = 0
    for (let t = 0; t < 4; t += 1 / 30) {
      const list = sampleEffect(name, t, anchors(), { seed: 3 })
      assert.ok(list.every(finite), `${name} at ${t}`)
      assert.ok(list.every((p) => p.opacity >= 0 && p.opacity <= 1 && p.scale >= 0), `${name} at ${t}`)
      assert.deepEqual(list, sampleEffect(name, t, anchors(), { seed: 3 }))
      most = Math.max(most, list.length)
    }
    assert.ok(most > 0 && most <= 40, `${name} drew at most ${most}`)
  }
  assert.notDeepEqual(sampleEffect('confetti', 1, anchors(), { seed: 1 }), sampleEffect('confetti', 1, anchors(), { seed: 2 }))
})

test('effects: fire travels sideways from the mouth, to whichever side it is given', () => {
  for (const side of [1, -1]) {
    for (let t = 0; t < 1.85; t += 0.05) {
      for (const p of sampleEffect('fire', t, anchors({ side }))) {
        assert.ok((p.x - 100) * side > 0, `side ${side} at ${t}: ${p.x}`)
        // never grows toward the viewer: nothing is scaled past the authored size
        assert.ok(p.scale <= 1.6, `scale ${p.scale}`)
      }
    }
  }
})

test('effects: the flame swells once and draws back; its flicker stays under three a second', () => {
  const size = []
  for (let t = 0; t < 1.85; t += 1 / 120) {
    const flame = sampleEffect('fire', t, anchors()).find((p) => p.d.startsWith('M0-2'))
    size.push(flame ? flame.scale : 0)
  }
  let turns = 0
  for (let i = 2; i < size.length; i++) {
    if ((size[i] - size[i - 1]) * (size[i - 1] - size[i - 2]) < 0) turns++
  }
  // a cycle is two turns
  assert.ok(turns / 2 / 1.6 < 3, `${turns} turns`)
  assert.equal(sampleEffect('fire', 1.849, anchors()).filter((p) => p.d.startsWith('M0-2') && p.scale > 0.1).length, 0)
})

test('effects: looping ones start nothing they cannot finish inside a set length', () => {
  for (const name of ['zzz', 'tears']) {
    for (const p of sampleEffect(name, 3.99, anchors(), { duration: 4 })) {
      assert.ok(p.opacity < 0.2, `${name} still at ${p.opacity} at the end`)
    }
  }
})

test('effects: a layer goes over the actor, runs its length and leaves no trace', async () => {
  await stage(async ({ rig, host, advance, layers }) => {
    const h = effect(rig, 'hearts')
    assert.equal(layers().length, 1)
    assert.equal(layers()[0].getAttribute('aria-hidden'), 'true')
    assert.equal(host.style.position, 'relative')
    advance(600)
    assert.ok(layers()[0].querySelectorAll('path').length > 0)
    advance(EFFECTS.hearts.duration * 1000)
    assert.equal(await h.done, 'done')
    assert.equal(layers().length, 0)
    assert.equal(host.style.position, '')
    assert.equal(host.style.isolation, '')
  })
})

test('effects: stop, replacing and two at once each end what they should', async () => {
  await stage(async ({ rig, host, advance, layers }) => {
    const first = effect(rig, 'zzz')
    const tears = effect(rig, 'tears')
    assert.equal(layers().length, 2)
    const second = effect(rig, 'zzz')
    assert.equal(await first.done, 'interrupted')
    assert.equal(layers().length, 2)
    second.stop()
    assert.equal(await second.done, 'stopped')
    assert.equal(host.style.position, 'relative', 'tears is still there')
    tears.stop()
    tears.stop()
    assert.equal(await tears.done, 'stopped')
    assert.equal(layers().length, 0)
    assert.equal(host.style.position, '')
    advance(200)
    assert.equal(layers().length, 0)
  })
})

test('effects: a paused actor holds the effect, and resume carries it on', async () => {
  await stage(async ({ rig, advance, layers }) => {
    const h = effect(rig, 'stars')
    let ended = null
    h.done.then((how) => { ended = how })
    advance(500)
    rig.pause()
    advance(100)
    const held = layers()[0].innerHTML
    advance(5000)
    await null
    assert.equal(ended, null)
    assert.equal(layers()[0].innerHTML, held)
    rig.resume()
    advance(1200)
    assert.equal(await h.done, 'done')
  })
})

test('effects: a full redraw keeps the layer, and destroy() ends it', async () => {
  await stage(async ({ rig, host, advance, layers }) => {
    const h = effect(rig, 'zzz')
    advance(100)
    rig.apply({ emotion: 'sad' })
    rig.finish()
    advance(50)
    assert.equal(layers().length, 1)
    rig.destroy()
    advance(50)
    assert.equal(await h.done, 'destroyed')
    assert.equal(host.children.length, 0)
  })
})

test('effects: before mount and after destroy there is nothing to draw on', async () => {
  await stage(async ({ rig }) => {
    assert.equal(await effect(new ActorRig(CHARACTERS.ava), 'hearts').done, 'skipped')
    assert.equal(await effect(rig, 'nonsense').done, 'skipped')
    rig.destroy()
    assert.equal(await effect(rig, 'hearts').done, 'skipped')
  })
})

test('effects: reduced motion gives a still picture, and leaves out fire and confetti', async () => {
  await stage(async ({ rig, advance, layers }) => {
    for (const name of ['fire', 'confetti']) assert.equal(await effect(rig, name).done, 'skipped')
    assert.equal(layers().length, 0)
    const h = effect(rig, 'hearts')
    const a = layers()[0].innerHTML
    assert.match(a, /<path/)
    advance(900)
    assert.equal(layers()[0].innerHTML, a)
    advance(1500)
    assert.equal(await h.done, 'done')
  }, { reducedMotion: true })
})

test('effects: the 3D actor’s SVG stand-in takes them on its own host', async () => {
  const dom = setupDom()
  try {
    const actor = new ThreeActor(CHARACTERS.roozi).mount(dom.host)
    assert.equal(actor.backend, 'svg')
    const h = effect(actor, 'tears')
    dom.advance(100)
    assert.equal(dom.host.querySelectorAll('svg.ca-fx').length, 1)
    actor.destroy()
    dom.advance(50)
    assert.equal(await h.done, 'destroyed')
    assert.equal(await effect(actor, 'tears').done, 'skipped')
  } finally {
    dom.restore()
  }
})

test('effects: every character gives the 3D face points, mouth below eyes below crown', () => {
  for (const [slug, spec] of Object.entries(CHARACTERS)) {
    const model = new ActorModel(spec)
    const [mouth, left, right, crown, ahead] = model.facePoints()
    assert.ok(left.y > mouth.y && right.y > mouth.y, slug)
    assert.ok(crown.y > left.y, slug)
    assert.ok(left.x < right.x, slug)
    assert.ok(ahead.z > mouth.z, `${slug} faces the viewer`)
    model.dispose()
  }
})

test('effects: the emotion’s own mark steps aside while the effect draws it, and returns', async () => {
  await stage(async ({ rig, host, advance }) => {
    const mark = () => host.querySelector('.faceFx')
    rig.apply({ emotion: 'sleepy', intensity: 1 })
    rig.finish()
    const h = effect(rig, 'zzz')
    assert.equal(mark().style.display, 'none')
    // a full redraw draws the mark again; the next frame hides it again
    rig.apply({ emotion: 'neutral' })
    rig.apply({ emotion: 'sleepy' })
    rig.finish()
    advance(50)
    assert.equal(mark().style.display, 'none')
    h.stop()
    assert.equal(mark().style.display, '')
    // another emotion's mark is left alone
    rig.apply({ emotion: 'sad' })
    rig.finish()
    const other = effect(rig, 'zzz')
    advance(50)
    assert.equal(mark().style.display, '')
    other.stop()
  })
})

const mouthOf = (host) => host.querySelector('.mouthG').innerHTML
const chestOf = (host) => host.querySelector('.rig-mood').style.scale || ''

/** What the mouth of a fresh rig holds for a frame: the thing fire must give back. */
async function fresh(slug, frame) {
  let markup
  await stage(async ({ rig, host, advance }) => {
    rig.apply({ character: slug, ...frame })
    advance(1500)
    markup = mouthOf(host)
  })
  return markup
}

test('effects: fire breathes in, opens the mouth, and gives the face back after done, stop and a replacement', async () => {
  for (const end of ['done', 'stopped', 'interrupted']) {
    await stage(async ({ rig, host, advance }) => {
      rig.apply({ emotion: 'happy' })
      advance(1500)
      const was = mouthOf(host)
      const h = effect(rig, 'fire')
      advance(200)
      assert.notEqual(chestOf(host), '', 'the chest fills')
      const small = mouthOf(host)
      assert.notEqual(small, was)
      advance(600)
      assert.notEqual(mouthOf(host), small, 'wide while it burns')
      assert.equal(rig.frame.viseme, 'rest', 'nothing written to the frame')
      assert.equal(rig.frame.mouthOpen, 0)
      if (end === 'done') advance(1300)
      if (end === 'stopped') h.stop()
      let second
      if (end === 'interrupted') {
        second = effect(rig, 'fire')
        assert.equal(await h.done, 'interrupted')
        second.stop()
      } else assert.equal(await h.done, end)
      assert.equal(mouthOf(host), was, end)
      assert.equal(chestOf(host), '', end)
    })
  }
})

test('effects: destroy() during fire ends it', async () => {
  await stage(async ({ rig, advance }) => {
    const h = effect(rig, 'fire')
    advance(800)
    rig.destroy()
    advance(100)
    assert.equal(await h.done, 'destroyed')
  })
})

test('effects: a rig mounted again after destroy() during fire has its own mouth', async () => {
  await stage(async ({ rig, host, advance }) => {
    advance(1500)
    const was = mouthOf(host)
    const h = effect(rig, 'fire')
    advance(800)
    rig.destroy()
    advance(100)
    assert.equal(await h.done, 'destroyed')
    rig.mount(host)
    advance(100)
    assert.equal(mouthOf(host), was)
    assert.equal(chestOf(host), '')
  })
})

test('effects: a character switched during fire shows its own mouth afterwards', async () => {
  const was = await fresh('ava', { emotion: 'happy' })
  await stage(async ({ rig, host, advance }) => {
    rig.apply({ emotion: 'happy' })
    const h = effect(rig, 'fire')
    advance(800)
    rig.apply({ character: 'ava' })
    advance(100)
    assert.notEqual(mouthOf(host), was, 'still open, on the new art')
    h.stop()
    assert.equal(mouthOf(host), was)
    assert.equal(chestOf(host), '')
  })
})

test('effects: setFace and a reaction started during fire show after it', async () => {
  for (const change of [(p) => p.setFace({ emotion: 'sad' }), (p) => p.react('tryAgain')]) {
    let want
    await stage(async ({ rig, host, advance }) => {
      const show = new Performer(rig, { idle: false, seed: 1 })
      advance(500)
      change(show)
      advance(600)
      want = mouthOf(host)
      show.destroy()
    })
    await stage(async ({ rig, host, advance }) => {
      const show = new Performer(rig, { idle: false, seed: 1 })
      const h = effect(rig, 'fire')
      advance(500)
      change(show)
      advance(600)
      assert.notEqual(mouthOf(host), want, 'the fire has the mouth')
      h.stop()
      assert.equal(mouthOf(host), want)
      show.destroy()
    })
  }
})

test('effects: speech keeps the mouth during fire', async () => {
  const run = async (fire) => {
    const seen = []
    await stage(async ({ rig, host, advance }) => {
      rig.speak('mama lolo')
      if (fire) effect(rig, 'fire')
      for (let i = 0; i < 4; i++) {
        advance(100)
        seen.push(mouthOf(host))
      }
    })
    return seen
  }
  assert.deepEqual(await run(true), await run(false))
})

test('effects: ending another effect leaves the fire’s pose; pause holds it', async () => {
  await stage(async ({ rig, host, advance }) => {
    const fire = effect(rig, 'fire')
    const hearts = effect(rig, 'hearts')
    advance(800)
    const open = mouthOf(host)
    hearts.stop()
    assert.equal(mouthOf(host), open)
    rig.pause()
    advance(3000)
    assert.equal(mouthOf(host), open)
    rig.resume()
    advance(1500)
    assert.equal(await fire.done, 'done')
  })
})

test('effects: under reduced motion fire takes neither mouth nor chest', async () => {
  await stage(async ({ rig, host, advance }) => {
    advance(500)
    const was = mouthOf(host)
    const h = effect(rig, 'fire')
    advance(500)
    assert.equal(await h.done, 'skipped')
    assert.equal(mouthOf(host), was)
    assert.equal(chestOf(host), '')
  }, { reducedMotion: true })
})

test('effects: a target with no act() still breathes fire', async () => {
  await stage(async ({ rig, host, advance, layers }) => {
    const bare = { get paused() { return false }, effectAnchors: () => ({ ...rig.effectAnchors(), act: undefined }) }
    const was = mouthOf(host)
    const h = effect(bare, 'fire')
    advance(800)
    assert.equal(layers().length, 1)
    assert.equal(mouthOf(host), was)
    h.stop()
  })
})

test('effects: every 3D character opens its mouth for act() and returns exactly', () => {
  // what is on screen: a hidden mesh may keep the size it last had
  const look = (model) => {
    const out = []
    model.object.traverseVisible((n) => out.push(`${n.name}|${n.scale.toArray().map((v) => v.toFixed(5))}|${n.geometry?.attributes.position.count ?? ''}`))
    return out.join('\n')
  }
  for (const [slug, spec] of Object.entries(CHARACTERS)) {
    const model = new ActorModel(spec, { blink: false, micro: false })
    model.tick(1 / 60)
    const was = look(model)
    model.act({ mouth: 0.9, inhale: 1 })
    assert.notEqual(look(model), was, `${slug} opens`)
    model.act(null)
    assert.equal(look(model), was, `${slug} returns`)
    model.act({ mouth: 0.9, inhale: 1 })
    const open = look(model)
    model.tick(1 / 60)
    const mood = model.object.getObjectByName('mood')
    assert.ok(mood.scale.y > 1.02 && open.length, `${slug}: the chest stays full through a tick`)
    model.act(null)
    model.tick(1 / 60)
    assert.ok(Math.abs(mood.scale.y - 1) < 0.01, `${slug}: and empties`)
    model.dispose()
  }
})
