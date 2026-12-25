import test from 'node:test'
import assert from 'node:assert/strict'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ActorRig, CHARACTERS, createCharacterPicker, defaultFrame, renderActorSVG } from '../dist/index.js'
import { ActorModel, ThreeActor } from '../dist/three/index.js'
import { CharacterActor, CharacterPicker } from '../dist/react.js'
import { setupDom } from './helpers/dom.mjs'

/** Reliability defects B1-B15 that jsdom can see; the browser-only ones are in e2e/. */

const quiet = { blink: false, micro: { amount: 0 } }
const CHANNELS = ['character', 'emotion', 'intensity', 'viseme', 'mouthOpen', 'gaze', 'browRaise',
  'locomotion', 'speed', 'facing', 'gesture', 'yaw']
const allOf = (v) => Object.fromEntries(CHANNELS.map((c) => [c, v]))

function withDom(fn) {
  const t = setupDom()
  try { return fn(t) } finally { t.restore() }
}

test('B1: undefined and null channels change nothing and break nothing', () => {
  withDom((t) => {
    const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
    rig.apply({ emotion: 'sad', facing: 'left' })
    rig.finish()
    for (const v of [undefined, null]) {
      for (const c of CHANNELS) rig.apply({ [c]: v })
      rig.apply(allOf(v))
      rig.finish()
      assert.equal(rig.goal.emotion, 'sad')
      assert.equal(rig.goal.facing, 'left')
      assert.equal(rig.goal.character, 'roozi')
    }
    rig.apply({ emotion: 'happy' })
    rig.finish()
    assert.equal(rig.frame.emotion, 'happy', 'the next valid apply works')
    rig.destroy()
  })
})

test('B1: the static renderer and the 3D model take them too', () => {
  for (const v of [undefined, null]) {
    const svg = renderActorSVG(CHARACTERS.roozi, allOf(v))
    assert.match(svg, /<svg width="120"/)
    assert.doesNotMatch(svg, /undefined|NaN/)
    const m = new ActorModel(CHARACTERS.roozi, quiet)
    m.apply(allOf(v))
    m.apply({ emotion: 'happy' })
    m.tick(1 / 60)
    assert.equal(m.goal.emotion, 'happy')
    m.dispose()
  }
})

test('B15: speak, apply and playGesture tolerate missing arguments', () => {
  withDom((t) => {
    const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
    const model = new ActorModel(CHARACTERS.roozi, quiet)
    const actor = new ThreeActor(CHARACTERS.roozi)
    for (const target of [rig, model, actor]) {
      target.speak()
      target.speak(5)
      target.speak(null)
      target.apply(null)
      target.apply()
      target.playGesture('wave', null)
    }
    rig.destroy()
    model.dispose()
    actor.destroy()
  })
})

test('a size that is not a positive number takes the default', () => {
  assert.match(renderActorSVG(CHARACTERS.roozi, defaultFrame('roozi'), NaN), /width="120"/)
  withDom((t) => {
    const rig = new ActorRig(CHARACTERS.roozi, { ...quiet, size: undefined }).mount(t.host)
    assert.equal(t.host.querySelector('svg').getAttribute('width'), '160')
    rig.destroy()
  })
})

// R2: plain JavaScript reading an attribute passes a string.
test('a numeric string is a size, and only a positive finite one', () => {
  const width = (size) => renderActorSVG(CHARACTERS.roozi, defaultFrame('roozi'), size).match(/width="([^"]*)"/)[1]
  assert.equal(width('200'), '200')
  assert.equal(width(' 72.5 '), '72.5')
  for (const bad of [NaN, -5, 0, Infinity, '-5', '0', 'Infinity', 'NaN', '100%', '', 'big', null]) {
    assert.equal(width(bad), '120', `size ${JSON.stringify(bad)} (${typeof bad})`)
  }
  withDom((t) => {
    const rig = new ActorRig(CHARACTERS.roozi, { ...quiet, size: '200' }).mount(t.host)
    assert.equal(t.host.querySelector('svg').getAttribute('width'), '200')
    rig.destroy()
  })
})

const ids = (markup) => [...markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
const unique = (list) => assert.equal(new Set(list).size, list.length, `duplicate ids: ${list}`)

test('B3: idSuffix gives each static copy its own ids, the same on every call', () => {
  const of = (idSuffix) => renderActorSVG(CHARACTERS.roozi, defaultFrame('roozi'), 120, undefined, { idSuffix })
  unique([...ids(of('a')), ...ids(of('b'))])
  assert.equal(of('a'), of('a'))
  for (const [, ref] of of('a').matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids(of('a')).includes(ref), ref)
})

test('B3: two server-rendered actors and two pickers share no id', () => {
  const two = (el) => renderToStaticMarkup(React.createElement('div', null, React.createElement(el[0], el[1]),
    React.createElement(el[0], el[1])))
  for (const el of [[CharacterActor, { character: 'roozi' }], [CharacterPicker, {}]]) {
    const html = two(el)
    unique(ids(html))
    assert.equal(two(el), html, 'deterministic')
  }
  withDom((t) => {
    createCharacterPicker(t.host)
    createCharacterPicker(t.host)
    unique(ids(t.host.innerHTML))
  })
})

const key = (t, el, k) => el.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: k, bubbles: true }))

test('B4: Home, End and arrows in the vanilla picker, with a configurable label', () => {
  withDom((t) => {
    const picker = createCharacterPicker(t.host, { label: 'who' })
    const box = t.host.querySelector('[role="radiogroup"]')
    assert.equal(box.getAttribute('aria-label'), 'who')
    const slugs = [...box.querySelectorAll('[data-slug]')].map((b) => b.dataset.slug)
    key(t, box, 'End')
    assert.equal(picker.value, slugs.at(-1))
    key(t, box, 'Home')
    assert.equal(picker.value, slugs[0])
    picker.destroy()
  })
})

test('B4: the React picker answers the keyboard', async () => {
  const t = setupDom()
  const prev = globalThis.IS_REACT_ACT_ENVIRONMENT
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(t.host)
  try {
    let value
    const Picker = () => {
      const [v, set] = React.useState()
      value = v
      return React.createElement(CharacterPicker, { value: v, onChange: set, label: 'who' })
    }
    React.act(() => root.render(React.createElement(Picker)))
    const box = t.host.querySelector('[role="radiogroup"]')
    assert.equal(box.getAttribute('aria-label'), 'who')
    const buttons = [...box.querySelectorAll('[data-slug]')]
    const press = (k) => React.act(() => { key(t, t.document.activeElement, k) })
    buttons[0].focus()
    for (const [k, i] of [['ArrowRight', 1], ['End', buttons.length - 1], ['Home', 0], ['ArrowLeft', buttons.length - 1]]) {
      press(k)
      assert.equal(value, buttons[i].dataset.slug, k)
      assert.equal(t.document.activeElement, buttons[i], `${k} moves focus`)
      assert.equal(buttons[i].tabIndex, 0)
    }
  } finally {
    React.act(() => root.unmount())
    globalThis.IS_REACT_ACT_ENVIRONMENT = prev
    t.restore()
  }
})

/** Both timer families, held until `run` is called. */
function fakeTimers(t) {
  const due = new Map()
  let seq = 0
  const prev = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout }
  const set = (cb, ms = 0) => { due.set(++seq, { cb, ms }); return seq }
  const clear = (id) => { due.delete(id) }
  t.window.setTimeout = globalThis.setTimeout = set
  t.window.clearTimeout = globalThis.clearTimeout = clear
  return {
    get pending() { return due.size },
    /** fire everything queued, once */
    run() { for (const [id, { cb }] of [...due]) { due.delete(id); cb() } },
    restore() { Object.assign(globalThis, prev) },
  }
}

function withTimers(fn) {
  withDom((t) => {
    const timers = fakeTimers(t)
    try { fn(t, timers) } finally { timers.restore() }
  })
}

test('B5: a browser that rewrites style.animation still gets done', () => {
  withTimers((t, timers) => {
    const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
    const ends = []
    rig.playGesture('jump', { onEnd: (how) => ends.push(how) })
    const body = t.host.querySelector('.rig-body')
    // What Chrome reads back: the same animation, spelled its own way.
    body.style.animation = `0.9s ease-in-out 0s 1 normal none running ${body.style.animation.split(' ')[0]}`
    timers.run()
    assert.deepEqual(ends, ['done'])
    assert.equal(body.style.animation, '')
    rig.destroy()
  })
})

test('B7: a gesture survives an emotion or facing change', () => {
  withTimers((t, timers) => {
    const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
    const ends = []
    rig.playGesture('wave', { onEnd: (how) => ends.push(how) })
    for (const frame of [{ emotion: 'sad' }, { facing: 'left' }]) {
      rig.apply(frame)
      rig.finish()
      const arm = t.host.querySelector('.lyr-nearArm')
      assert.match(arm.style.animation, /caG_wave/, JSON.stringify(frame))
      assert.match(arm.style.animationDelay, /^-?[\d.e-]+s$/, 'resumed, not restarted')
    }
    timers.run()
    assert.deepEqual(ends, ['done'])
    rig.destroy()
  })
})

test('B7: a character switch still interrupts', () => {
  withTimers((t, timers) => {
    const rig = new ActorRig(CHARACTERS.roozi, quiet).mount(t.host)
    const ends = []
    rig.playGesture('wave', { onEnd: (how) => ends.push(how) })
    rig.apply({ character: 'ava' })
    rig.finish()
    assert.doesNotMatch(t.host.innerHTML, /caG_wave/)
    timers.run()
    assert.deepEqual(ends, ['interrupted'])
    rig.destroy()
  })
})

test('B10: nothing runs after destroy', () => {
  withTimers((t, timers) => {
    let frames = 0
    const rig = new ActorRig(CHARACTERS.roozi, { onFrame: () => frames++ }).mount(t.host)
    rig.destroy()
    frames = 0
    rig.speak('hello there')
    rig.apply({ emotion: 'sad' })
    rig.blink()
    rig.finish()
    rig.playGesture('wave')
    assert.equal(frames, 0)
    assert.equal(timers.pending, 0)
    const m = new ActorModel(CHARACTERS.roozi, { ...quiet, onFrame: () => frames++ })
    m.dispose()
    frames = 0
    m.speak('hello')
    m.apply({ emotion: 'sad' })
    assert.equal(frames, 0)
  })
})

test('B10: a callback may destroy the rig in the middle of speech', () => {
  withTimers((t, timers) => {
    const rig = new ActorRig(CHARACTERS.roozi, {
      ...quiet, onFrame: (f) => { if (f.viseme !== 'rest') rig.destroy() },
    }).mount(t.host)
    rig.speak('سلام دوست')
    assert.equal(timers.pending, 0)
  })
})

test('B11: a second mount leaves nothing behind, and ends what it cut off', () => {
  withTimers((t, timers) => {
    const other = t.document.createElement('div')
    const rig = new ActorRig(CHARACTERS.roozi).mount(t.host)
    const ends = []
    rig.playGesture('wave', { onEnd: (how) => ends.push(how) })
    rig.mount(other)
    assert.deepEqual(ends, ['interrupted'])
    assert.equal(t.host.childNodes.length, 0)
    assert.equal(other.querySelectorAll('svg').length, 1)
    rig.destroy()
    assert.equal(timers.pending, 0)
  })
})
